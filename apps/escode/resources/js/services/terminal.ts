import { shallowReactive } from 'vue';
import type { TerminalBridge } from '@/types/terminal';

type TerminalPhase =
    | 'starting'
    | 'running'
    | 'exited'
    | 'error'
    | 'closing'
    | 'closed';

export interface TerminalHandle {
    state: { phase: TerminalPhase; message: string };
    attach(container: HTMLElement, preview: boolean): void;
    detach(container: HTMLElement): void;
    setPreview(preview: boolean): void;
    focus(): void;
    close(): Promise<void>;
}

// Keep both the shell and its scrollback when the page is unmounted.
const terminals: Map<number, Promise<TerminalHandle>> = import.meta.hot?.data
    .terminals ?? new Map();

if (import.meta.hot) {
    import.meta.hot.dispose((data) => {
        data.terminals = terminals;
    });
}

export function getTerminal(windowId: number): Promise<TerminalHandle> {
    const existing = terminals.get(windowId);

    if (existing) return existing;

    const bridge = window.escodeTerminal;

    if (!bridge) {
        return Promise.reject(
            new Error('Open Escode in the desktop app to use the terminal.'),
        );
    }

    const pending = createTerminal(bridge);
    terminals.set(windowId, pending);
    void pending.catch(() => {
        if (terminals.get(windowId) === pending) terminals.delete(windowId);
    });

    return pending;
}

export async function closeTerminal(windowId: number): Promise<void> {
    const pending = terminals.get(windowId);

    if (!pending) return;

    const handle = await pending.catch(() => null);

    if (handle) await handle.close();
    if (terminals.get(windowId) === pending) terminals.delete(windowId);
}

async function createTerminal(bridge: TerminalBridge): Promise<TerminalHandle> {
    const [{ Terminal }, { FitAddon }] = await Promise.all([
        import('@xterm/xterm'),
        import('@xterm/addon-fit'),
    ]);

    const state = shallowReactive<{ phase: TerminalPhase; message: string }>({
        phase: 'starting',
        message: '',
    });
    const terminal = new Terminal({
        allowTransparency: true,
        cursorBlink: true,
        fontSize: 13,
        lineHeight: 1.2,
        scrollback: 5000,
        disableStdin: true,
    });
    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);

    const element = document.createElement('div');
    element.style.width = '100%';
    element.style.height = '100%';

    let container: HTMLElement | null = null;
    let sessionId: string | null = null;
    let opened = false;
    let preview = false;
    let closed = false;
    let closing = false;
    let resizing = false;
    let frame: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let startPromise: Promise<void> | null = null;
    let closePromise: Promise<void> | null = null;
    let pendingSize: { cols: number; rows: number } | null = null;

    function updateInput(): void {
        const interactive =
            state.phase === 'running' && !preview && !!container;

        // Hidden terminals still need to answer shell queries such as cursor position.
        terminal.options.disableStdin =
            state.phase !== 'running' && state.phase !== 'starting';
        terminal.options.cursorBlink = interactive;
        element.inert = !interactive;

        if (terminal.textarea) {
            terminal.textarea.tabIndex = interactive ? 0 : -1;
        }
    }

    function fail(error: unknown): void {
        if (closed || closing || state.phase === 'exited') return;

        state.phase = 'error';
        state.message =
            error instanceof Error
                ? error.message
                : 'The terminal connection failed.';
        updateInput();
    }

    async function flushResize(): Promise<void> {
        if (resizing || !sessionId || state.phase !== 'running') return;

        resizing = true;

        try {
            while (pendingSize && state.phase === 'running' && !closing) {
                const size = pendingSize;
                pendingSize = null;
                await bridge.resize(sessionId, size.cols, size.rows);
            }
        } catch (error) {
            fail(error);
        } finally {
            resizing = false;
        }
    }

    function fit(): void {
        if (
            !opened ||
            closed ||
            !container?.isConnected ||
            !container.clientWidth ||
            !container.clientHeight
        ) {
            return;
        }

        const size = fitAddon.proposeDimensions();

        if (!size || !Number.isFinite(size.cols) || !Number.isFinite(size.rows)) {
            return;
        }

        terminal.resize(
            Math.min(2000, Math.max(2, size.cols)),
            Math.min(2000, Math.max(1, size.rows)),
        );
    }

    function scheduleFit(): void {
        if (closed || frame !== null) return;

        frame = requestAnimationFrame(() => {
            frame = null;

            try {
                fit();
            } catch (error) {
                fail(error);
            }
        });
    }

    function write(data: string, encoding: 'utf8' | 'binary' = 'utf8'): void {
        if (
            sessionId &&
            !closing &&
            (state.phase === 'running' || state.phase === 'starting')
        ) {
            void bridge.write(sessionId, data, encoding).catch(fail);
        }
    }

    const inputSubscription = terminal.onData((data) => write(data));
    const binarySubscription = terminal.onBinary((data) =>
        write(data, 'binary'),
    );

    const resizeSubscription = terminal.onResize((size) => {
        pendingSize = size;
        void flushResize();
    });

    const unsubscribeData = bridge.onData((event) => {
        if (closed || event.id !== sessionId) return;

        terminal.write(event.data, () => {
            if (!closed && event.data.length) {
                void bridge
                    .acknowledge(event.id, event.data.length)
                    .catch(fail);
            }
        });
    });

    const unsubscribeExit = bridge.onExit((event) => {
        if (closed || closing || event.id !== sessionId) return;

        state.phase = event.reason === 'host-exited' ? 'error' : 'exited';
        state.message =
            event.reason === 'host-exited'
                ? 'The terminal background process stopped. Open a new window to reconnect.'
                : event.signal
                    ? `Shell exited with signal ${event.signal}.`
                    : `Shell exited with code ${event.exitCode}.`;
        updateInput();
    });

    function start(): void {
        if (startPromise || closed || closing) return;

        startPromise = (async () => {
            try {
                const session = await bridge.create({
                    cols: terminal.cols,
                    rows: terminal.rows,
                });
                sessionId = session.id;

                if (closing) return;

                await bridge.start(session.id);

                if (closing || state.phase !== 'starting') return;

                state.phase = 'running';
                updateInput();
                pendingSize = { cols: terminal.cols, rows: terminal.rows };
                await flushResize();
            } catch (error) {
                fail(error);

                if (sessionId && !closing) {
                    try {
                        await bridge.close(sessionId);
                        sessionId = null;
                    } catch {

                        // Keep the ID so Close Window can retry cleanup.
                    }
                }
            }
        })();
    }

    function detach(owner: HTMLElement): void {
        if (container !== owner) return;

        resizeObserver?.disconnect();
        resizeObserver = null;

        if (frame !== null) cancelAnimationFrame(frame);

        frame = null;
        terminal.blur();
        element.remove();
        container = null;

        if (!closed) updateInput();
    }

    function setPreview(value: boolean): void {
        preview = value;
        terminal.options.fontSize = preview ? 9 : 13;

        if (preview) terminal.blur();

        updateInput();
        scheduleFit();
    }

    return {
        state,
        attach(owner, isPreview) {
            if (closed) return;
            if (container) detach(container);

            container = owner;
            container.appendChild(element);

            const style = getComputedStyle(owner);
            terminal.options.fontFamily =
                style.getPropertyValue('--font-mono').trim() ||
                'Menlo, Monaco, monospace';
            terminal.options.theme = {
                background: '#00000000',
                foreground: style.color,
                cursor: style.color,
                cursorAccent: style.backgroundColor,
            };

            if (!opened) {
                terminal.open(element);
                opened = true;
            }

            setPreview(isPreview);
            fit();
            resizeObserver = new ResizeObserver(scheduleFit);
            resizeObserver.observe(owner);
            void document.fonts.ready.then(scheduleFit);
            start();
        },
        detach,
        setPreview,
        focus() {
            if (!closed && !preview && container && state.phase === 'running') {
                terminal.focus();
            }
        },
        close() {
            if (closePromise) return closePromise;

            closing = true;
            state.phase = 'closing';
            state.message = '';
            updateInput();

            closePromise = (async () => {
                await startPromise;

                if (sessionId) await bridge.close(sessionId);

                closed = true;

                if (container) detach(container);

                unsubscribeData();
                unsubscribeExit();
                inputSubscription.dispose();
                binarySubscription.dispose();
                resizeSubscription.dispose();
                terminal.dispose();
                state.phase = 'closed';
            })().catch((error) => {
                closing = false;
                closePromise = null;
                fail(error);

                throw error;
            });

            return closePromise;
        },
    };
}
