import { contextBridge, ipcRenderer } from 'electron';

const channel = 'escode:terminal';
const writes = new Map();

function subscribe(event, listener) {
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on(`${channel}:${event}`, handler);

    return () => ipcRenderer.removeListener(`${channel}:${event}`, handler);
}

if (process.isMainFrame && window.location.protocol === 'http:' && window.location.hostname === '127.0.0.1') {
    contextBridge.exposeInMainWorld('escodeTerminal', {
        create: (options = {}) => ipcRenderer.invoke(`${channel}:create`, options),
        start: (id) => ipcRenderer.invoke(`${channel}:start`, id),
        write: (id, data, encoding = 'utf8') => {
            if (typeof data !== 'string') throw new Error('Terminal input must be a string.');
            if (!['utf8', 'binary'].includes(encoding)) throw new Error('Invalid terminal input encoding.');

            const previous = writes.get(id) ?? Promise.resolve();
            const next = previous.catch(() => {}).then(async () => {
                let offset = 0;

                while (offset < data.length) {
                    let end = Math.min(offset + 65536, data.length);
                    const last = data.charCodeAt(end - 1);


                    // Preserve surrogate pairs when splitting large pastes.
                    if (end < data.length && last >= 0xD800 && last <= 0xDBFF) end--;

                    await ipcRenderer.invoke(`${channel}:write`, id, { data: data.slice(offset, end), encoding });
                    offset = end;
                }
            });
            writes.set(id, next);
            const cleanup = () => {
                if (writes.get(id) === next) writes.delete(id);
            };
            next.then(cleanup, cleanup);

            return next;
        },
        resize: (id, cols, rows) => ipcRenderer.invoke(`${channel}:resize`, id, { cols, rows }),
        acknowledge: (id, length) => ipcRenderer.invoke(`${channel}:acknowledge`, id, { length }),
        close: (id) => ipcRenderer.invoke(`${channel}:close`, id),
        onData: (listener) => subscribe('data', listener),
        onExit: (listener) => subscribe('exit', listener),
    });
}
