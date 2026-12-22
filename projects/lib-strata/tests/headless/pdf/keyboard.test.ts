import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, collectState } from "./helpers.ts";

test(
    "PDF navigation shortcuts render the requested page and stay within document bounds",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();
        assert.equal(f.engine.getState().keyboardShortcuts, true);

        for (const [key, pageNumber] of [
            ["ArrowLeft", 1],
            ["ArrowRight", 2],
            ["PageDown", 3],
            ["ArrowRight", 3],
            ["PageUp", 2],
            ["ArrowLeft", 1],
            ["End", 3],
            ["Home", 1],
        ]) {
            const event = createKeyboardEvent(key);

            f.viewport.dispatchEvent(event);
            await collectState(f.engine, function (state) { return (!state.rendering); });
            assert.equal(event.defaultPrevented, true, key);
            assert.equal(f.engine.getState().pageNumber, pageNumber, key);
            assert.equal(f.engine.getState().renderedPageNumber, pageNumber, key);
        }

        assert.deepEqual(f.getPixel(), [255, 0, 0, 255]);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "PDF view shortcuts respect zoom limits, fit the viewport and distinguish rotation direction",
    async function (t) {
        const f = createFixture(t, {
            viewport: {
                zoom: {
                    step: 2,
                    min: 0.5,
                    max: 2,
                },
            },
        });

        await f.engine.load();

        for (const [key, zoom, fit, rotation, width, height] of [
            ["+", 2, "none", 0, 400, 600],
            ["=", 2, "none", 0, 400, 600],
            ["-", 1, "none", 0, 200, 300],
            ["-", 0.5, "none", 0, 100, 150],
            ["-", 0.5, "none", 0, 100, 150],
            ["=", 1, "none", 0, 200, 300],
            ["0", 1.5, "page", 0, 300, 450],
            ["r", 2, "page", 90, 600, 400],
            ["R", 1.5, "page", 0, 300, 450],
        ]) {
            const event = createKeyboardEvent(key, {
                shiftKey: key === "+" || key === "R",
            });

            f.viewport.dispatchEvent(event);
            await collectState(f.engine, function (state) { return (!state.rendering); });
            assert.equal(event.defaultPrevented, true, key);

            const state = f.engine.getState();

            assert.deepEqual({
                zoom: state.zoom,
                fit: state.fit,
                rotation: state.rotation,
            }, {
                zoom: zoom,
                fit: fit,
                rotation: rotation,
            }, key);
            assert.deepEqual([f.canvas.width, f.canvas.height], [width, height], key);
        }

        assert.deepEqual(f.errors, []);
    },
);
test(
    "PDF shortcuts can start disabled and runtime toggles publish only changed state",
    async function (t) {
        const f = createFixture(t, {
            shortcuts: {
                enabled: false,
            },
        });

        await f.engine.load();

        const before = f.events.length;
        const disabled = createKeyboardEvent("r");

        f.viewport.dispatchEvent(disabled);
        assert.equal(disabled.defaultPrevented, false);
        assert.equal(f.engine.getState().rotation, 0);
        assert.equal(f.engine.getState().keyboardShortcuts, false);

        f.engine.config.shortcuts.enabled = false;

        assert.equal(f.engine.config.shortcuts.enabled, false);
        assert.equal(f.events.length, before);
        assert.throws(function () { return ((f.engine.config.shortcuts.enabled = 1)); }, /keyboardShortcutsEnabled must be a boolean/);

        f.engine.config.shortcuts.enabled = true;

        assert.equal(f.engine.config.shortcuts.enabled, true);
        assert.equal(f.events.length, before + 1);
        assert.equal(f.events.at(-1).keyboardShortcuts, true);

        f.engine.config.shortcuts.enabled = true;

        assert.equal(f.engine.config.shortcuts.enabled, true);
        assert.equal(f.events.length, before + 1);

        const enabled = createKeyboardEvent("r");

        f.viewport.dispatchEvent(enabled);
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(enabled.defaultPrevented, true);
        assert.equal(f.engine.getState().rotation, 90);

        (f.engine.config.shortcuts.enabled = false);
        const stopped = createKeyboardEvent("r");

        f.viewport.dispatchEvent(stopped);
        assert.equal(stopped.defaultPrevented, false);
        assert.equal(f.engine.getState().rotation, 90);
    },
);
test(
    "PDF shortcuts leave composing, modified, handled and editable events alone",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const before = f.events.length;

        for (const details of [
            {
                altKey: true,
            },
            {
                ctrlKey: true,
            },
            {
                metaKey: true,
            },
            {
                isComposing: true,
            },
            {
                defaultPrevented: true,
            },
            {
                key: "Escape",
            },
            ...["INPUT", "TEXTAREA", "SELECT", "BUTTON"].map(function (tagName) {
                return (({
                    composedPath: function () {
                        return ([
                            {
                                tagName: "SPAN",
                            },
                            {
                                tagName: tagName,
                            },
                            f.viewport,
                        ]);
                    },
                }));
            }),
            {
                composedPath: function () {
                    return ([
                        {
                            isContentEditable: true,
                        },
                        f.viewport,
                    ]);
                },
            },
        ]) {
            const event = createKeyboardEvent("r", details);

            f.viewport.dispatchEvent(event);
            assert.equal(event.defaultPrevented, Boolean(details.defaultPrevented));
            assert.equal(f.engine.getState().rotation, 0);
        }

        f.viewport.isContentEditable = true;
        const editableViewport = createKeyboardEvent("r");

        f.viewport.dispatchEvent(editableViewport);
        assert.equal(editableViewport.defaultPrevented, false);
        assert.equal(f.events.length, before);
    },
);
test(
    "PDF shortcuts accept ordinary descendants without inspecting ancestors outside the viewer",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const event = createKeyboardEvent("r", {
            composedPath: function () {
                return ([
                    {
                        tagName: "SPAN",
                    },
                    f.viewport,
                    {
                        isContentEditable: true,
                    },
                ]);
            },
        });

        f.viewport.dispatchEvent(event);
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(event.defaultPrevented, true);
        assert.equal(f.engine.getState().rotation, 90);
    },
);
test(
    "PDF shortcuts ignore events before loading and after worker failure",
    async function (t) {
        const f = createFixture(t);
        const loading = createKeyboardEvent("r");

        f.viewport.dispatchEvent(loading);
        assert.equal(loading.defaultPrevented, false);
        assert.equal(f.engine.getState().rotation, 0);
        await f.engine.load();
        f.workers[0].dispatchEvent(new Event("error"));

        const failed = createKeyboardEvent("r");

        f.viewport.dispatchEvent(failed);
        assert.equal(f.engine.getState().status, "error");
        assert.equal(failed.defaultPrevented, false);
        assert.equal(f.engine.getState().rotation, 0);
    },
);
test(
    "PDF shortcut listeners stay on their viewer and stop responding after destruction",
    async function (t) {
        const first = createFixture(t);
        const second = createFixture(t);

        await Promise.all([first.engine.load(), second.engine.load()]);

        const listener = first.registrations.find(function (entry) { return (entry.type === "keydown"); });

        assert.equal(listener.target, first.viewport);

        const outside = createKeyboardEvent("r");

        first.window.dispatchEvent(outside);
        assert.equal(outside.defaultPrevented, false);
        assert.equal(first.engine.getState().rotation, 0);
        first.viewport.dispatchEvent(createKeyboardEvent("r"));
        await collectState(first.engine, function (state) { return (!state.rendering); });
        assert.equal(first.engine.getState().rotation, 90);
        assert.equal(second.engine.getState().rotation, 0);
        await first.engine.destroy();

        const state = first.engine.getState();
        const stale = createKeyboardEvent("r");

        first.viewport.dispatchEvent(stale);
        listener.listener(stale);
        assert.equal(listener.removed, true);
        assert.equal(stale.defaultPrevented, false);
        assert.deepEqual(first.engine.getState(), state);
    },
);
test(
    "PDF shortcuts fall back to the canvas when there is no viewport and omit fit page",
    async function (t) {
        const f = createFixture(t, {
            viewport: {
                element: null,
            },
        });

        await f.engine.load();

        const next = createKeyboardEvent("ArrowRight");

        f.canvas.dispatchEvent(next);
        await collectState(f.engine, function (state) { return (!state.rendering); });
        assert.equal(next.defaultPrevented, true);
        assert.equal(f.engine.getState().renderedPageNumber, 2);

        const fit = createKeyboardEvent("0");

        f.canvas.dispatchEvent(fit);
        assert.equal(fit.defaultPrevented, false);
        assert.equal(f.engine.getState().fit, "none");
        assert.equal(f.engine
            .listKeyboardShortcuts()
            .some(function (entry) { return (entry.id === "fit-page"); }), false);
        assert.deepEqual(f.errors, []);
    },
);
test(
    "PDF shortcut descriptions are independent snapshots and cannot rebind actions",
    async function (t) {
        const f = createFixture(t);

        await f.engine.load();

        const entries = f.engine.listKeyboardShortcuts();
        const next = entries.find(function (entry) { return (entry.id === "next-page"); });
        const expected = {
            id: next.id,
            keys: [...next.keys],
            message: next.message,
        };

        assert.ok(entries.some(function (entry) { return (entry.id === "fit-page" && entry.keys.includes("0")); }));
        next.keys.push("x");

        next.message = "changed";

        entries.splice(0);

        const event = createKeyboardEvent("x");

        f.viewport.dispatchEvent(event);
        assert.deepEqual(f.engine
            .listKeyboardShortcuts()
            .find(function (entry) { return (entry.id === "next-page"); }), expected);
        assert.equal(event.defaultPrevented, false);
        assert.equal(f.engine.getState().pageNumber, 1);
    },
);

function createKeyboardEvent(key, details = {}) {
    const { defaultPrevented, ...properties } = details;
    const event = Object.assign(new Event("keydown", {
        bubbles: true,
        cancelable: true,
        composed: true,
    }), {
        key: key,
        ...properties,
    });

    if (defaultPrevented) {
        event.preventDefault();
    }

    return event;
}
