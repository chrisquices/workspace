export interface TerminalOptions {
    cwd?: string;
    cols?: number;
    rows?: number;
}

export interface TerminalSession {
    id: string;
    pid: number;
    shell: string;
    cwd: string;
    cols: number;
    rows: number;
}

export interface TerminalData {
    id: string;
    data: string;
}

export interface TerminalExit {
    id: string;
    exitCode: number;
    signal?: number;
    reason?: 'host-exited';
}

export interface TerminalBridge {

    /** Creates a shell with output paused until start() is called. */
    create(options?: TerminalOptions): Promise<TerminalSession>;
    start(id: string): Promise<void>;
    write(
        id: string,
        data: string,
        encoding?: 'utf8' | 'binary',
    ): Promise<void>;
    resize(id: string, cols: number, rows: number): Promise<void>;

    /** Acknowledge data.length after xterm's write callback to release backpressure. */
    acknowledge(id: string, length: number): Promise<void>;
    close(id: string): Promise<void>;
    onData(listener: (event: TerminalData) => void): () => void;
    onExit(listener: (event: TerminalExit) => void): () => void;
}

declare global {
    interface Window {
        escodeTerminal?: TerminalBridge;
    }
}
