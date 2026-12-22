import { createDroppable } from "workspace-packages/ui-engines/droppable";

export function createContainer() {
    const handlers = new Map();
    const captures = new Set();
    const registrations = [];
    const removals = [];
    const captureCalls = [];
    const releaseCalls = [];
    const container = {
        ownerDocument: {},

        getBoundingClientRect: function () {
            return (({
                left: 0,
                top: 0,
                right: 100,
                bottom: 100,
                width: 100,
                height: 100,
            }));
        },

        addEventListener(type, handler, options) {
            registrations.push({
                type: type,
                handler: handler,
                options: options,
            });
            handlers.set(type, handler);
        },

        removeEventListener(type, handler, options) {
            removals.push({
                type: type,
                handler: handler,
                options: options,
            });

            if (handlers.get(type) === handler) {
                handlers.delete(type);
            }
        },

        setPointerCapture(id) {
            captureCalls.push(id);
            captures.add(id);
        },

        hasPointerCapture: function (id) { return (captures.has(id)); },

        releasePointerCapture(id) {
            releaseCalls.push(id);
            captures.delete(id);
        },
    };

    function handlePointer(type, x = 0, y = 0, pointerId = 1) {
        const event = {
            type: type,
            clientX: x,
            clientY: y,
            pointerId: pointerId,
        };

        handlers.get(type)?.(event);

        return event;
    }

    return {
        container: container,
        handlers: handlers,
        captures: captures,
        registrations: registrations,
        removals: removals,
        captureCalls: captureCalls,
        releaseCalls: releaseCalls,
        handlePointer: handlePointer,
    };
}

export function createFixture(t, options = {}) {
    const host = createContainer();
    const events = [];
    const drops = [];
    const payload = {
        id: "item",
    };
    const engine = createDroppable({
        element: host.container,
        config: {
            getPayload: function () { return (payload); },

            ...options,
            events: {
                onChange: function (state) { return (events.push(state)); },

                onDrop: function (value, target) {
                    return (drops.push({
                        value: value,
                        target: target,
                        state: engine.getState(),
                    }));
                },

                ...options.events,
            },
        },
    });

    t.after(function () { return (engine.destroy()); });

    function createTarget(data, bounds = {
        left: 5,
        top: 5,
        right: 50,
        bottom: 50,
    }) {
        const rect = {
            ...bounds,
        };
        const element = {
            getBoundingClientRect: function () {
                return (({
                    ...rect,
                    width: rect.right - rect.left,
                    height: rect.bottom - rect.top,
                }));
            },
        };
        const remove = engine.registerTarget(element, data);

        return {
            element: element,
            rect: rect,
            remove: remove,
        };
    }

    return {
        ...host,
        engine: engine,
        events: events,
        drops: drops,
        payload: payload,
        createTarget: createTarget,
    };
}
