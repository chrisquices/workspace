import type { TestContext } from 'node:test';
import { createUpload } from 'workspace-packages/ui-engines/upload';
import type { UploadConfig, UploadError, UploadState, UploadSuccess } from 'workspace-packages/ui-engines/upload';
export function createClock() {
    let now = 0;
    let nextId = 0;
    let wall = 1800000000000;
    const timers = new Map<number, {
        callback: () => void;
        deadline: number;
    }>();
    const callbacks = new Map<number, () => void>();
    function setTimeout(callback: () => void, delay: number) {
        const id = ++nextId;
        timers.set(id, { callback, deadline: now + delay });
        callbacks.set(id, callback);
        return id;
    }
    function clearTimeout(id: number) { timers.delete(id); }
    function fire(id: number) {
        timers.delete(id);
        callbacks.get(id)!();
    }
    function advance(milliseconds: number) {
        const end = now + milliseconds;
        while (true) {
            const next = [...timers].sort((left, right) => left[1].deadline - right[1].deadline)[0];
            if (!next || next[1].deadline > end)
                break;
            now = Math.max(now, next[1].deadline);
            fire(next[0]);
        }
        now = end;
    }
    return {
        setTimeout, clearTimeout, fire, advance,
        now: () => now,
        wall: () => wall + now,
        jumpWall(milliseconds: number) { wall += milliseconds; },
        pending: () => [...timers].map(([id, timer]) => ({ id, deadline: timer.deadline })),
    };
}
export class FakeTarget {
    listeners = new Map<string, Set<(event: unknown) => void>>();
    history = new Map<string, Array<(event: unknown) => void>>();
    addEventListener(type: string, listener: (event: unknown) => void) {
        if (!this.listeners.has(type))
            this.listeners.set(type, new Set());
        this.listeners.get(type)!.add(listener);
        if (!this.history.has(type))
            this.history.set(type, []);
        this.history.get(type)!.push(listener);
    }
    removeEventListener(type: string, listener: (event: unknown) => void) { this.listeners.get(type)?.delete(listener); }
    emit(type: string, event: unknown = {}) { for (const listener of [...this.listeners.get(type) ?? []])
        listener(event); }
    emitStale(type: string, event: unknown = {}) { for (const listener of this.history.get(type) ?? [])
        listener(event); }
    count() { return [...this.listeners.values()].reduce((sum, group) => sum + group.size, 0); }
}
export function createHost() {
    const clock = createClock();
    const requests: FakeXHR[] = [];
    const hooks: {
        construct?: (xhr: FakeXHR) => void;
        open?: (xhr: FakeXHR) => void;
        send?: (xhr: FakeXHR) => void;
        abort?: (xhr: FakeXHR) => void;
    } = {};
    class FakeXHR extends FakeTarget {
        upload = new FakeTarget();
        status = 0;
        responseText = '';
        responseHeaders = '';
        readyState = 0;
        withCredentials = false;
        timeout = 0;
        responseType = '';
        method = '';
        url = '';
        async = false;
        headers: Record<string, string> = {};
        body: Blob | FormData | null = null;
        sends = 0;
        aborts = 0;
        deadline: number | null = null;
        constructor() {
            super();
            requests.push(this);
            hooks.construct?.(this);
        }
        open(method: string, url: string, async: boolean) {
            this.method = method;
            this.url = url;
            this.async = async;
            this.readyState = 1;
            hooks.open?.(this);
        }
        setRequestHeader(name: string, value: string) { this.headers[name] = value; }
        getAllResponseHeaders() { return this.responseHeaders; }
        send(body: Blob | FormData) {
            this.body = body;
            this.sends++;
            if (this.timeout)
                this.deadline = clock.setTimeout(() => { this.deadline = null; this.emit('timeout'); }, this.timeout);
            hooks.send?.(this);
        }
        abort() {
            this.aborts++;
            if (this.deadline !== null)
                clock.clearTimeout(this.deadline);
            this.deadline = null;
            this.emit('abort');
            hooks.abort?.(this);
        }
        progress(loaded: number, total = 0, lengthComputable = false) { this.upload.emit('progress', { loaded, total, lengthComputable }); }
        bodyComplete() { this.upload.emit('load'); }
        respond(status = 200, body = '', headers = '') {
            this.status = status;
            this.responseText = body;
            this.responseHeaders = headers;
            this.readyState = 4;
            if (this.deadline !== null)
                clock.clearTimeout(this.deadline);
            this.deadline = null;
            this.emit('load');
        }
    }
    const window = {
        document: null,
        Blob, File, FormData, AbortController, XMLHttpRequest: FakeXHR,
        performance: { now: clock.now }, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    };
    const document = { defaultView: window, baseURI: 'https://example.test/app/' };
    window.document = document;
    const element = {
        nodeType: 1, ownerDocument: document, isConnected: false,
        addEventListener() { throw new Error('The anchor must stay inert'); },
    };
    return { element, document, window, requests, hooks, clock };
}
export function createFixture(t: TestContext, config: Partial<UploadConfig> = {}, host = createHost()) {
    const changes: UploadState[] = [];
    const errors: UploadError[] = [];
    const successes: UploadSuccess[] = [];
    t.mock.method(Date, 'now', host.clock.wall);
    const engine = createUpload({
        element: host.element as unknown as HTMLElement,
        config: {
            request: { url: '/uploads' },
            ...config,
            events: {
                onChange: state => changes.push(state),
                onError: error => errors.push(error),
                onSuccess: result => successes.push(result),
                ...config.events
            }
        },
    });
    t.after(() => engine.destroy());
    return { ...host, engine, changes, errors, successes };
}
export function file(name = 'file.txt', size = 8) { return new File([new Uint8Array(size)], name, { type: 'text/plain' }); }
export async function flush() { for (let turn = 0; turn < 12; turn++)
    await Promise.resolve(); }
