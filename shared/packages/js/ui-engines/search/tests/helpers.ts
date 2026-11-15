import { createSearch } from 'workspace-packages/ui-engines/search';
export function createHost() {
    const timers = new Map();
    const listeners = new Map();
    const registrations = [];
    const removals = [];
    const controllers = [];
    let time = 0;
    let timerId = 0;
    class HostAbortController extends AbortController {
        constructor() {
            super();
            controllers.push(this);
        }
    }
    const defaultView = {
        AbortController: HostAbortController,
        performance: { now() { return time; } },
        setTimeout(callback, delay) {
            const id = ++timerId;
            timers.set(id, { at: time + delay, callback });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
    };
    const input = {
        value: '',
        ownerDocument: { defaultView },
        addEventListener(type, listener) {
            registrations.push({ type, listener });
            if (!listeners.has(type))
                listeners.set(type, new Set());
            listeners.get(type).add(listener);
        },
        removeEventListener(type, listener) {
            removals.push({ type, listener });
            listeners.get(type)?.delete(listener);
        },
    };
    function dispatch(type, extra = {}) {
        const event = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
        for (const listener of listeners.get(type) ?? [])
            listener(event);
        return event;
    }
    function advance(milliseconds) {
        time += milliseconds;
        for (const [id, timer] of [...timers]) {
            if (timer.at > time || !timers.delete(id))
                continue;
            timer.callback();
        }
    }
    return { input, defaultView, timers, listeners, registrations, removals, controllers, dispatch, advance };
}
export function createItem(id, title = id, attributes = {}, fields = {}) {
    return { id, fields: { title, ...fields }, attributes, data: { id } };
}
export function createBatch(items, nextCursor = null, totalCount = undefined, score = 0.8) {
    return { results: items.map(item => ({ item, score, matches: [] })), nextCursor, totalCount };
}
export function createFixture(t, config = {}, host = createHost()) {
    const events = [];
    const errors = [];
    const { events: callbacks = {}, ...rest } = config;
    const { onChange, onError } = callbacks;
    const engine = createSearch({
        element: host.input,
        config: {
            sources: [{ id: 'local', label: 'Local', type: 'static', items: [] }],
            fields: [{ name: 'title' }],
            ...rest,
            events: {
                ...callbacks,
                onChange(state) { events.push(state); onChange?.(state); },
                onError(error) { errors.push(error); onError?.(error); }
            }
        },
    });
    t.after(() => engine.destroy());
    return { ...host, engine, events, errors };
}
export function createDeferred() {
    let resolve;
    let reject;
    const promise = new Promise((success, failure) => { resolve = success; reject = failure; });
    return { promise, resolve, reject };
}
export async function settle() {
    await new Promise(resolve => setImmediate(resolve));
}
export async function settlePromptly(promise) {
    let timeout;
    try {
        return await Promise.race([promise, new Promise((_, reject) => {
                timeout = setTimeout(() => reject(new Error('The operation did not settle after cancellation.')), 500);
            })]);
    }
    finally {
        clearTimeout(timeout);
    }
}
export function getIds(state) {
    return state.results.map(result => result.item.id);
}
