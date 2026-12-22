import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createCanvas } from "workspace-packages/ui-engines/canvas";

const require = createRequire(import.meta.url);
const { createCanvas: createRaster, Path2D } = require("@napi-rs/canvas");

globalThis.Path2D = Path2D;

export function createFixture(test, config = {}, options = {}) {
    const document = new EventTarget();
    const window = new EventTarget();
    const rect = {
        left: 10,
        top: 20,
        width: options.width ?? 800,
        height: options.height ?? 600,
    };
    const events = [], errors = [], canvases = [], editors = [];
    const frames = new Map();
    const registrations = [];
    let nextFrame = 0;
    let resizeCallback = null;
    let observerDisconnected = false;

    function registerTarget(target) {
        const eventTarget = target instanceof EventTarget ? target : new EventTarget();
        const add = eventTarget.addEventListener.bind(eventTarget), remove = eventTarget.removeEventListener.bind(eventTarget);

        target.addEventListener = function (type, listener, options) {
            registrations.push({
                target: target,
                type: type,
                listener: listener,
                options: options,
                removed: false,
            });
            add(type, listener, options);
        };
        target.removeEventListener = function (type, listener, options) {
            const registration = registrations.find(function (entry) { return (entry.target === target && entry.type === type && entry.listener === listener && entry.options === options && !entry.removed); });

            if (registration) registration.removed = true;

            remove(type, listener, options);
        };
        target.dispatchEvent = eventTarget.dispatchEvent.bind(eventTarget);
        return target;
    }

    function createElement(name) {
        const target = registerTarget(name === "canvas" ? createRaster(300, 150) : new EventTarget());
        const attributes = new Map();

        target.ownerDocument = document;
        target.style = {
            touchAction: "",
            cursor: "",
        };
        target.tagName = name.toUpperCase();
        target.getAttribute = function (name) { return (attributes.get(name) ?? null); };
        target.setAttribute = function (name, value) { return (attributes.set(name, value)); };
        target.removeAttribute = function (name) { return (attributes.delete(name)); };
        target.focus = function () {
            if (document.activeElement === target) return;

            const previous = document.activeElement;

            document.activeElement = target;
            if (previous) dispatch(previous, "blur");
        };
        target.remove = function () { target.removed = true; };

        if (name === "canvas") {
            target.getBoundingClientRect = function () {
                return (({
                    ...rect,
                }));
            };
            target.setPointerCapture = function (id) {};
            target.releasePointerCapture = function (id) {};
            target.toBlob = function (callback, type) {
                return (callback(new Blob([target.toBuffer(type)], {
                    type: type,
                })));
            };

            canvases.push(target);
        } else {
            target.value = "";
            target.setSelectionRange = function () {};
            target.select = function () {};

            editors.push(target);
        }

        return target;
    }

    registerTarget(document);
    registerTarget(window);

    document.defaultView = window;
    document.body = options.body === false
        ? null
        : {
                appendChild(element) { element.appended = true; },
            };
    document.createElement = createElement;
    window.devicePixelRatio = options.pixelRatio ?? 1;
    window.ResizeObserver = function (callback) {
        resizeCallback = callback;
        return {
            observe() {},

            disconnect() { observerDisconnected = true; },
        };
    };
    window.requestAnimationFrame = function (callback) {
        assert.equal(this, window);

        const id = ++nextFrame;

        frames.set(id, callback);

        return id;
    };
    window.cancelAnimationFrame = function (id) {
        assert.equal(this, window);
        frames.delete(id);
    };
    const canvas = createElement("canvas");
    const engine = createCanvas({
        element: canvas,
        config: {
            ...config,
            events: {
                onChange: function (state) { return (events.push(state)); },

                onError: function (error) { return (errors.push(error)); },

                ...config.events,
            },
        },
    });

    function dispatch(target, type, values = {}) {
        const event = new Event(type, {
            cancelable: true,
        });

        Object.assign(event, values);
        Object.defineProperty(event, "target", {
            value: target,
        });
        target.dispatchEvent(event);

        return event;
    }

    function pointer(type, x, y, values = {}) {
        const properties = {
            clientX: x + rect.left,
            clientY: y + rect.top,
            pointerId: 1,
            pointerType: "mouse",
            button: 0,
            pressure: 0.5,
            shiftKey: false,
            altKey: false,
            ctrlKey: false,
            metaKey: false,
            ...values,
        };

        return dispatch(type === "pointerdown" ? canvas : document, type, properties);
    }

    function key(type, key, values = {}) {
        return dispatch(type === "keydown" ? canvas : document, type, {
            key: key,
            shiftKey: false,
            altKey: false,
            ctrlKey: false,
            metaKey: false,
            ...values,
        });
    }

    function flushFrames() {
        for (const [id, callback] of Array.from(frames)) if (frames.delete(id)) callback();
    }

    function resize(width, height) {
        rect.width = width;
        rect.height = height;

        resizeCallback();
    }

    test.after(function () {
        engine.destroy();

        for (const canvas of canvases) {
            canvas.width = 0;
            canvas.height = 0;
        }
    });

    return {
        engine: engine,
        canvas: canvas,
        document: document,
        window: window,
        rect: rect,
        events: events,
        errors: errors,
        frames: frames,
        registrations: registrations,
        editors: editors,
        canvases: canvases,
        pointer: pointer,
        key: key,
        dispatch: dispatch,
        flushFrames: flushFrames,
        resize: resize,

        getObserverDisconnected: function () { return (observerDisconnected); },
    };
}

export function addRectangle(fixture, config = {}) {
    return fixture.engine.addShape({
        type: "rectangle",
        x: 100,
        y: 100,
        width: 100,
        height: 80,
        style: {
            fill: "#ef4444",
        },
        ...config,
    });
}

export function validatePoint(actual, expected, tolerance = 1e-6) {
    assert.ok(Math.abs(actual.x - expected.x) <= tolerance, `${actual.x} != ${expected.x}`);
    assert.ok(Math.abs(actual.y - expected.y) <= tolerance, `${actual.y} != ${expected.y}`);
}
