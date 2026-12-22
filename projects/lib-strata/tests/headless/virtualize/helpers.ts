import { createVirtualizer } from "workspace-packages/ui-engines/virtualize";

class HostElement {
}

function createElement(ownerDocument, rect, options = {}) {
    const handlers = new Map();
    const registrations = [];
    const removals = [];
    const scrollWrites = [];
    let scrollTop = options.scrollTop ?? 0;
    const element = {
        ownerDocument: ownerDocument,
        handlers: handlers,
        registrations: registrations,
        removals: removals,
        scrollWrites: scrollWrites,
        clientHeight: options.clientHeight ?? 200,
        scrollLimit: options.scrollLimit ?? Infinity,
        firstElementChild: null,

        getBoundingClientRect: function () {
            return (({
                ...rect,
                right: rect.left + rect.width,
                bottom: rect.top + rect.height,
            }));
        },

        get scrollTop() { return scrollTop; },

        set scrollTop(value) {
            scrollWrites.push(value);

            scrollTop = Math.max(0, Math.min(this.scrollLimit, value));
        },

        addEventListener(type, handler, options) {
            registrations.push({
                type: type,
                handler: handler,
                options: options,
            });

            if (!handlers.has(type)) {
                handlers.set(type, new Set());
            }

            handlers
                .get(type)
                .add(handler);
        },

        removeEventListener(type, handler, options) {
            removals.push({
                type: type,
                handler: handler,
                options: options,
            });
            handlers
                .get(type)
                ?.delete(handler);
        },

        dispatch(type) {
            for (const handler of handlers.get(type) || [])
                handler({
                    type: type,
                });
        },
    };

    return Object.setPrototypeOf(element, HostElement.prototype);
}

export function createHost(options = {}) {
    const style = {
        gridTemplateColumns: "100px 100px",
        rowGap: "10px",
        columnGap: "20px",
        ...options.style,
    };
    const cellRect = {
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        ...options.cellRect,
    };
    const gridRect = {
        left: 20,
        top: 30,
        width: 220,
        height: 200,
        ...options.gridRect,
    };
    const scrollRect = {
        left: 20,
        top: 30,
        width: 220,
        height: 200,
        ...options.scrollRect,
    };
    const frames = new Map();
    const requestedFrames = [];
    const cancelledFrames = [];
    const observers = [];
    const styleReads = [];
    let nextFrame = 0;
    const defaultView = {
        getComputedStyle(element) {
            styleReads.push(element);

            return style;
        },

        requestAnimationFrame(callback) {
            const id = nextFrame++;

            frames.set(id, callback);
            requestedFrames.push({
                id: id,
                callback: callback,
            });

            return id;
        },

        cancelAnimationFrame(id) {
            cancelledFrames.push(id);
            frames.delete(id);
        },
    };

    if (options.resizeObserver !== false) {
        defaultView.ResizeObserver = function (callback) {
            const observer = {
                callback: callback,
                observed: [],
                disconnects: 0,

                observe(element) { observer.observed.push(element); },

                disconnect() { observer.disconnects++; },
            };

            observers.push(observer);

            return observer;
        };
    }

    const ownerDocument = {
        defaultView: defaultView,
    };
    const gridElement = createElement(ownerDocument, gridRect, options.separateScrollElement ? {} : options);
    const scrollElement = options.separateScrollElement ? createElement(ownerDocument, scrollRect, options) : gridElement;
    const firstCell = {
        getBoundingClientRect: function () {
            return (({
                ...cellRect,
            }));
        },
    };

    if (options.hasCell !== false) {
        gridElement.firstElementChild = firstCell;
    }

    function resize() {
        for (const observer of observers) {
            if (!observer.disconnects) {
                observer.callback([]);
            }
        }
    }

    function flushFrames() {

        // A frame requested by a callback belongs to the next flush.
        for (const [id, callback] of [...frames]) {
            if (!frames.delete(id)) {
                continue;
            }

            callback(0);
        }
    }

    function scrollTo(offset) {
        scrollElement.scrollTop = offset;

        scrollElement.dispatch("scroll");
    }

    return {
        gridElement: gridElement,
        scrollElement: scrollElement,
        style: style,
        cellRect: cellRect,
        firstCell: firstCell,
        gridRect: gridRect,
        scrollRect: scrollRect,
        ownerDocument: ownerDocument,
        defaultView: defaultView,
        frames: frames,
        requestedFrames: requestedFrames,
        cancelledFrames: cancelledFrames,
        observers: observers,
        styleReads: styleReads,
        resize: resize,
        flushFrames: flushFrames,
        scrollTo: scrollTo,
    };
}

export function createFixture(t, options = {}, host = createHost()) {
    const events = [];
    const { events: callbacks = {}, ...config } = options;
    const { onChange } = callbacks;
    const engine = createVirtualizer({
        element: host.gridElement,
        config: {
            ...config,
            viewport: {
                scrollElement: host.scrollElement,
                ...config.viewport,
            },
            events: {
                ...callbacks,

                onChange(state) {
                    events.push(state);
                    onChange?.(state);
                },
            },
        },
    });

    t.after(function () { return (engine.destroy()); });

    return {
        ...host,
        engine: engine,
        events: events,
    };
}

export function getIndices(state) {
    return state.items.map(function (item) { return (item.index); });
}
