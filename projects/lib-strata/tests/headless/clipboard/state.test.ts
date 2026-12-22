import assert from "node:assert/strict";
import { test } from "node:test";
import { createClipboard } from "workspace-packages/ui-engines/clipboard";
import { createFixture, createHost } from "./helpers.ts";

const supported = {
    secureContext: true,
    writeText: true,
    readText: true,
    write: true,
    read: true,
};

test(
    "captures capability presence without accessing the clipboard or changing a disconnected anchor",
    function (t) {
        const { engine, changes, calls, items } = createFixture(t);

        assert.deepEqual(changes, [
            {
                config: {},
                capabilities: supported,
                pending: null,
                destroyed: false,
            },
        ]);
        assert.deepEqual(engine.getState(), changes[0]);
        assert.deepEqual(calls, []);
        assert.deepEqual(items, []);
    },
);
test(
    "requires an element realm and valid callback configuration",
    function () {
        const { element } = createHost();

        for (const options of [
            null,
            [],
            1,
            {
                element: null,
                config: {},
            },
            {
                element: {},
                config: {},
            },
            {
                element: element,
                config: null,
            },
            {
                element: element,
                config: [],
            },
        ]) {
            assert.throws(function () { return (createClipboard(options)); }, TypeError);
        }

        assert.throws(
            function () {
                return (createClipboard({
                    element: element,
                    config: {
                        events: {
                            onChange: null,
                        },
                    },
                }));
            },
            /onChange must be a function/,
        );
        assert.throws(
            function () {
                return (createClipboard({
                    element: element,
                    config: {
                        events: {
                            onError: true,
                        },
                    },
                }));
            },
            /onError must be a function/,
        );
    },
);
test(
    "constructs unsupported realms and reports each unavailable action without state changes",
    async function (t) {
        const host = createHost();

        host.window.isSecureContext = false;
        host.window.navigator.clipboard = undefined;
        host.window.ClipboardItem = undefined;
        const { engine, changes, errors } = createFixture(t, host);

        assert.deepEqual(engine.getState().capabilities, {
            secureContext: false,
            writeText: false,
            readText: false,
            write: false,
            read: false,
        });
        assert.equal(await engine.writeText(""), false);
        assert.equal(await engine.readText(), null);
        assert.equal(await engine.write({
            'text/plain': "",
        }), false);
        assert.equal(await engine.read(), null);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), Array(4).fill("clipboard-unavailable"));
        assert.equal(changes.length, 1);
    },
);
test(
    "rechecks native dependencies while retaining the original presence snapshot",
    async function (t) {
        const { engine, clipboard, errors } = createFixture(t);

        clipboard.readText = undefined;

        assert.equal(await engine.readText(), null);
        assert.deepEqual(engine.getState().capabilities, supported);
        assert.equal(errors[0].id, "clipboard-unavailable");
    },
);
test(
    "isolates each consumer snapshot and contains consumer exceptions",
    async function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const { engine, changes } = createFixture(t);
        const received = [];

        engine.subscribe(function (state) {
            state.capabilities.read = false;
            state.pending = "write";
            throw new Error("Consumer failed");
        });
        engine.subscribe(function (state) { return (received.push(state)); });

        changes[0].capabilities.write = false;

        assert.equal(await engine.writeText("private text"), true);
        assert.deepEqual(received, [
            {
                config: {},
                capabilities: supported,
                pending: "write-text",
                destroyed: false,
            },
            {
                config: {},
                capabilities: supported,
                pending: null,
                destroyed: false,
            },
        ]);
        assert.equal(logged.mock.callCount(), 2);

        received[1].capabilities.writeText = false;

        assert.deepEqual(engine.getState(), {
            config: {},
            capabilities: supported,
            pending: null,
            destroyed: false,
        });
    },
);
test(
    "deduplicates change-only subscriptions and keeps unsubscribe handles idempotent",
    async function (t) {
        const { engine } = createFixture(t);
        let calls = 0;

        function listener() { calls++; }

        const first = engine.subscribe(listener);
        const duplicate = engine.subscribe(listener);

        assert.equal(first, duplicate);
        assert.equal(calls, 0);
        await engine.readText();
        assert.equal(calls, 2);
        first();
        await engine.readText();
        assert.equal(calls, 2);

        const later = engine.subscribe(listener);

        duplicate();
        await engine.readText();
        assert.equal(calls, 4);
        later();
        later();
        assert.throws(function () { return (engine.subscribe(null)); }, TypeError);
    },
);
test(
    "replaces callbacks without replay and uses current callbacks for an admitted completion",
    async function (t) {
        const gate = Promise.withResolvers<void>();
        const host = createHost();

        host.clipboard.writeText = function () { return (gate.promise); };
        const { engine, changes, errors } = createFixture(t, host);
        const operation = engine.writeText("text");
        const nextChanges = [];
        const nextErrors = [];

        engine.config.events.onChange = function (state) { return (nextChanges.push(state)); };
        engine.config.events.onError = function (error) { return (nextErrors.push(error)); };

        assert.deepEqual(nextChanges, []);
        assert.throws(function () { engine.config.events.onChange = false; }, /onChange must be a function/);
        assert.throws(function () { engine.config.events.onError = null; }, /onError must be a function/);
        gate.reject(new Error("private content"));
        assert.equal(await operation, false);
        assert.equal(changes.length, 2);
        assert.deepEqual(errors, []);
        assert.equal(nextChanges.length, 1);
        assert.deepEqual(nextErrors, [
            {
                id: "clipboard-write-failed",
                message: "The clipboard could not be written.",
                metadata: {
                    operation: "write-text",
                },
            },
        ]);

        engine.config.events.onChange = undefined;
        engine.config.events.onError = undefined;

        await engine.readText();
        assert.equal(nextChanges.length, 1);
    },
);
test(
    "destroy clears callbacks and makes later actions inert without inspecting inputs or the host",
    async function (t) {
        const { engine, window, changes, errors } = createFixture(t);
        let calls = 0;
        const unsubscribe = engine.subscribe(function () { return (calls++); });

        engine.destroy();
        engine.destroy();

        const input = new Proxy({}, {
            get() { throw new Error("Input inspected after teardown"); },

            ownKeys() { throw new Error("Input inspected after teardown"); },
        });

        Object.defineProperty(window, "navigator", {
            get() { throw new Error("Host inspected after teardown"); },
        });

        engine.config.events.onChange = function () { return (calls++); };
        engine.config.events.onError = function () { return (calls++); };

        assert.equal(engine.config.events.onChange, undefined);
        assert.equal(engine.config.events.onError, undefined);
        assert.equal(await engine.writeText(input), false);
        assert.equal(await engine.write(input), false);
        assert.equal(await engine.readText(), null);
        assert.equal(await engine.read(), null);
        engine.subscribe(null)();
        unsubscribe();
        assert.deepEqual(engine.getState(), {
            config: {},
            capabilities: supported,
            pending: null,
            destroyed: true,
        });
        assert.equal(changes.length, 1);
        assert.equal(calls, 0);
        assert.deepEqual(errors, []);
    },
);
