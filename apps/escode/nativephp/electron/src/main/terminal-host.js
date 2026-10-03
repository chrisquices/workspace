import { statSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { isAbsolute } from 'node:path';
import killSync from 'kill-sync';
import pty from 'node-pty';

const sessions = new Map();
const highWatermark = 256 * 1024;
const lowWatermark = 64 * 1024;

function send(message) {
    process.parentPort.postMessage(message);
}

function dimension(value, fallback) {
    const result = value ?? fallback;

    if (!Number.isInteger(result) || result < 1 || result > 2000) {
        throw new Error('Terminal dimensions must be integers between 1 and 2000.');
    }

    return result;
}

function output(id, session, data) {
    session.pending += data.length;
    send({ type: 'data', id, data });

    if (session.pending >= highWatermark) {
        session.pty.pause();
    }
}

function create(id, options) {
    const cwd = options.cwd ?? homedir();

    if (typeof cwd !== 'string' || !isAbsolute(cwd) || !statSync(cwd).isDirectory()) {
        throw new Error('The terminal working directory must be an existing absolute directory.');
    }

    const shell = userInfo().shell || process.env.SHELL || '/bin/zsh';
    const cols = dimension(options.cols, 80);
    const rows = dimension(options.rows, 24);
    const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', TERM_PROGRAM: 'Escode' };

    // Shells should not inherit Electron's Node mode or a parent terminal's identity.
    for (const key of ['ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS', 'TMUX', 'TMUX_PANE', 'STY', 'WINDOW', 'WINDOWID', 'TERMCAP', 'COLUMNS', 'LINES']) {
        delete env[key];
    }

    const terminal = pty.spawn(shell, ['-l', '-i'], { cwd, env, cols, rows, name: 'xterm-256color' });
    terminal.pause();

    const session = { pty: terminal, started: false, pending: 0, buffered: [], exit: null, closing: false, killTimer: null };
    sessions.set(id, session);

    terminal.onData((data) => {
        if (session.closing) return;
        if (session.started) {
            output(id, session, data);
        } else {
            session.buffered.push(data);
        }
    });

    terminal.onExit(({ exitCode, signal }) => {
        clearTimeout(session.killTimer);
        session.exit = { type: 'exit', id, exitCode, signal };

        if (session.started) {
            send(session.exit);
        }
        if (session.closing) sessions.delete(id);
    });

    return { id, pid: terminal.pid, shell, cwd, cols, rows };
}

function terminate(session, signal) {
    try {
        killSync(session.pty.pid, signal, true);
    } catch {
        session.pty.kill(signal);
    }
}

function close(id) {
    const session = sessions.get(id);

    if (!session) return;

    if (session.exit) {
        sessions.delete(id);
    } else if (!session.closing) {
        session.closing = true;
        session.pty.resume();
        terminate(session, 'SIGHUP');
        session.killTimer = setTimeout(() => {
            if (!session.exit) terminate(session, 'SIGKILL');
        }, 1000);
    }
}

function shutdown() {
    for (const [id, session] of sessions) {
        clearTimeout(session.killTimer);

        if (!session.exit) terminate(session, 'SIGKILL');

        sessions.delete(id);
    }

    process.exit(0);
}

function handle({ action, id, payload = {} }) {
    if (action === 'shutdown') return shutdown();
    if (action === 'create') return create(id, payload);
    if (action === 'close') return close(id);

    const session = sessions.get(id);

    if (!session) throw new Error('Terminal session does not exist.');

    if (action === 'start') {
        if (session.started) return;

        session.started = true;

        for (const data of session.buffered) output(id, session, data);

        session.buffered = [];

        if (session.exit) send(session.exit);
        else if (session.pending < highWatermark) session.pty.resume();

        return;
    }

    if (action === 'acknowledge') {
        const length = payload.length;

        if (!Number.isInteger(length) || length < 1 || length > session.pending) {
            throw new Error('Invalid terminal output acknowledgement.');
        }

        session.pending -= length;

        if (session.started && !session.exit && session.pending < lowWatermark) session.pty.resume();

        return;
    }

    if (session.exit || session.closing) throw new Error('Terminal session has exited.');

    if (action === 'write') {
        if (typeof payload.data !== 'string' || payload.data.length > 65536) {
            throw new Error('Terminal input must be a string of at most 65536 characters.');
        }

        const encoding = payload.encoding ?? 'utf8';

        if (!['utf8', 'binary'].includes(encoding)) throw new Error('Invalid terminal input encoding.');

        session.pty.write(encoding === 'binary' ? Buffer.from(payload.data, 'binary') : payload.data);

        return;
    }

    if (action === 'resize') {
        session.pty.resize(dimension(payload.cols), dimension(payload.rows));

        return;
    }

    throw new Error('Unknown terminal operation.');
}

process.parentPort.on('message', ({ data }) => {
    try {
        const result = handle(data);
        send({ type: 'response', requestId: data.requestId, result });
    } catch (error) {
        send({ type: 'response', requestId: data.requestId, error: error.message });
    }
});

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
