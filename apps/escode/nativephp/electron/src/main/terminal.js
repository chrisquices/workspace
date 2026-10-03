import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { app, ipcMain, session, utilityProcess } from 'electron';
import hostPath from './terminal-host.js?modulePath';

const channel = 'escode:terminal';

export function registerTerminalBackend(getAppOrigin) {
    const owners = new Map();
    const observedWindows = new WeakSet();
    let host = null;
    let quitting = false;
    let stopping = false;

    function trusted(contents, frame) {
        if (contents.isDestroyed()) return false;

        const mainFrame = contents.mainFrame;

        if (frame === undefined) frame = mainFrame;
        if (frame !== mainFrame || !getAppOrigin()) return false;

        try {
            return new URL(frame.url).origin === getAppOrigin();
        } catch {
            return false;
        }
    }

    function getHost() {
        if (quitting) throw new Error('Escode is shutting down.');
        if (host) return host;

        const worker = { process: utilityProcess.fork(hostPath, [], { serviceName: 'Escode Terminal' }), pending: new Map() };
        host = worker;

        worker.process.on('message', (message) => {
            if (message.type === 'response') {
                const pending = worker.pending.get(message.requestId);

                if (!pending) return;

                worker.pending.delete(message.requestId);
                clearTimeout(pending.timer);

                if (message.error) pending.reject(new Error(message.error));
                else pending.resolve(message.result);

                return;
            }

            const owner = owners.get(message.id);

            if (owner && trusted(owner) && ['data', 'exit'].includes(message.type)) {
                owner.send(`${channel}:${message.type}`, message);
            }
        });

        worker.process.once('exit', (exitCode) => {
            if (host === worker) host = null;

            for (const pending of worker.pending.values()) {
                clearTimeout(pending.timer);
                pending.reject(new Error('The terminal background process stopped.'));
            }

            worker.pending.clear();

            for (const [id, owner] of owners) {
                if (trusted(owner)) {
                    owner.send(`${channel}:exit`, { id, exitCode, reason: 'host-exited' });
                }
            }

            owners.clear();
        });

        return worker;
    }

    function request(action, id, payload) {
        const worker = getHost();
        const requestId = randomUUID();

        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                worker.pending.delete(requestId);
                reject(new Error('The terminal background process did not respond.'));
                worker.process.kill();
            }, 15000);

            worker.pending.set(requestId, { resolve, reject, timer });

            try {
                worker.process.postMessage({ requestId, action, id, payload });
            } catch (error) {
                clearTimeout(timer);
                worker.pending.delete(requestId);
                reject(error);
            }
        });
    }

    function closeWindow(contents) {
        for (const [id, owner] of owners) {
            if (owner !== contents) continue;

            owners.delete(id);

            if (host && !quitting) request('close', id).catch(() => {});
        }
    }

    session.defaultSession.registerPreloadScript({
        id: 'escode-terminal',
        type: 'frame',
        filePath: join(import.meta.dirname, '../preload/terminal.cjs'),
    });

    ipcMain.handle(`${channel}:create`, async (event, options = {}) => {
        if (!trusted(event.sender, event.senderFrame)) throw new Error('Terminal access is restricted to Escode.');
        if (!options || typeof options !== 'object' || Array.isArray(options)) throw new Error('Invalid terminal options.');

        if (!observedWindows.has(event.sender)) {
            observedWindows.add(event.sender);
            const contents = event.sender;
            contents.once('destroyed', () => closeWindow(contents));
            contents.on('render-process-gone', () => closeWindow(contents));
            contents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
                if (isMainFrame && !isInPlace) closeWindow(contents);
            });
        }

        const id = randomUUID();
        owners.set(id, event.sender);

        try {
            return await request('create', id, { cwd: options.cwd, cols: options.cols, rows: options.rows });
        } catch (error) {
            owners.delete(id);

            throw error;
        }
    });

    for (const action of ['start', 'write', 'resize', 'acknowledge', 'close']) {
        ipcMain.handle(`${channel}:${action}`, async (event, id, payload = {}) => {
            if (!trusted(event.sender, event.senderFrame)) throw new Error('Terminal access is restricted to Escode.');
            if (['close', 'acknowledge'].includes(action) && !owners.has(id)) return;
            if (owners.get(id) !== event.sender) throw new Error('Terminal session does not belong to this window.');
            if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid terminal operation.');

            const result = await request(action, id, payload);

            if (action === 'close') owners.delete(id);

            return result;
        });
    }

    app.once('before-quit', () => {
        quitting = true;
    });

    // NativePHP finishes its own asynchronous before-quit cleanup first.
    app.on('will-quit', (event) => {
        if (!host) return;

        event.preventDefault();

        if (stopping) return;

        stopping = true;

        const worker = host;
        const timer = setTimeout(() => worker.process.kill(), 2000);
        worker.process.once('exit', () => {
            clearTimeout(timer);
            app.quit();
        });
        worker.process.postMessage({ action: 'shutdown' });
    });
}
