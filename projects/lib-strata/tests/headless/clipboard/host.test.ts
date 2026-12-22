import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost } from "./helpers.ts";

for (const change of ["navigation", "inaccessible document", "anchor adoption"] as const) {
    test(
        `refuses all actions after ${change} without touching another realm`,
        async function (t) {
            const { engine, window, element, calls, errors } = createFixture(t);
            const capabilities = engine.getState().capabilities;

            if (change === "navigation") {
                window.document = {};
            }

            if (change === "inaccessible document") {
                Object.defineProperty(window, "document", {
                    get() { throw new Error("Cross-origin access"); },
                });
            }

            if (change === "anchor adoption") {
                element.ownerDocument = {};
            }

            Object.defineProperty(window, "navigator", {
                get() { throw new Error("The successor clipboard must never be accessed"); },
            });
            Object.defineProperty(window, "ClipboardItem", {
                get() { throw new Error("The successor constructor must never be accessed"); },
            });
            assert.equal(await engine.writeText("text"), false);
            assert.equal(await engine.readText(), null);
            assert.equal(await engine.write({
                'text/plain': "text",
            }), false);
            assert.equal(await engine.read(), null);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), Array(4).fill("clipboard-unavailable"));
            assert.deepEqual(calls, []);
            assert.deepEqual(engine.getState().capabilities, capabilities);
        },
    );
}

test(
    "captures false initial capabilities for a retargeted host without reading its clipboard",
    function (t) {
        const host = createHost();

        host.window.document = {};

        Object.defineProperty(host.window, "navigator", {
            get() { throw new Error("Wrong realm"); },
        });

        const { engine, errors } = createFixture(t, host);

        assert.deepEqual(engine.getState(), {
            config: {},
            capabilities: {
                secureContext: false,
                writeText: false,
                readText: false,
                write: false,
                read: false,
            },
            pending: null,
            destroyed: false,
        });
        assert.deepEqual(errors, []);
    },
);

for (const capture of ["value getter", "then getter", "own keys"] as const) {
    test(
        `rechecks the original host after a rich ${capture} navigates it`,
        async function (t) {
            const { engine, window, calls, items, errors } = createFixture(t);
            let input;

            if (capture === "value getter") {
                input = {
                    get 'text/plain'() {
                        window.document = {};
                        return "text";
                    },
                };
            }

            if (capture === "then getter") {
                input = {
                    'text/plain': {
                        get then() {
                            window.document = {};
                            return function (resolve) { return (resolve("text")); };
                        },
                    },
                };
            }

            if (capture === "own keys") {
                input = new Proxy({
                    'text/plain': "text",
                }, {
                    ownKeys() {
                        window.document = {};
                        return ["text/plain"];
                    },
                });
            }

            Object.defineProperty(window, "navigator", {
                get() { throw new Error("No host access is allowed after capture changes the document"); },
            });
            assert.equal(await engine.write(input), false);
            assert.deepEqual(calls, []);
            assert.deepEqual(items, []);
            assert.equal(errors.length, 1);
            assert.equal(errors[0].id, "clipboard-unavailable");
        },
    );
}

test(
    "refuses rich write dispatch when native construction navigates the host",
    async function (t) {
        const host = createHost();
        let constructions = 0;

        host.window.ClipboardItem = class {
            constructor() {
                constructions++;
                host.window.document = {};
            }
        };
        const { engine, calls, errors } = createFixture(t, host);

        assert.equal(await engine.write({
            'text/plain': "text",
        }), false);
        assert.equal(constructions, 1);
        assert.deepEqual(calls, []);
        assert.equal(engine.getState().pending, null);
        assert.equal(errors[0].id, "clipboard-unavailable");
    },
);
test(
    "refuses native dispatch when reading its method changes the host document",
    async function (t) {
        const { engine, clipboard, window, calls, errors } = createFixture(t);
        const method = clipboard.writeText;

        Object.defineProperty(clipboard, "writeText", {
            get() {
                window.document = {};
                return method;
            },
        });
        assert.equal(await engine.writeText("text"), false);
        assert.deepEqual(calls, []);
        assert.equal(errors[0].id, "clipboard-unavailable");
    },
);
test(
    "releases admission if the last document identity check fails",
    async function (t) {
        const { engine, window, document, calls, errors } = createFixture(t);

        Object.defineProperty(window, "document", {
            get() { return engine.getState().pending ? {} : document; },
        });
        assert.equal(await engine.writeText("text"), false);
        assert.deepEqual(calls, []);
        assert.equal(engine.getState().pending, null);
        assert.equal(errors.length, 1);
        assert.equal(errors[0].id, "clipboard-unavailable");
    },
);
test(
    "does not dispatch if a host identity getter destroys an admitted operation",
    async function (t) {
        const { engine, element, document, calls, errors } = createFixture(t);

        Object.defineProperty(element, "ownerDocument", {
            get() {
                if (engine.getState().pending) {
                    engine.destroy();
                }

                return document;
            },
        });
        assert.equal(await engine.writeText("text"), false);
        assert.deepEqual(calls, []);
        assert.deepEqual(errors, []);
        assert.equal(engine.getState().destroyed, true);
    },
);
test(
    "does not inspect native dependencies if a host identity getter destroys an idle engine",
    async function (t) {
        const { engine, element, document, window, calls, errors } = createFixture(t);

        Object.defineProperty(element, "ownerDocument", {
            get() {
                engine.destroy();

                return document;
            },
        });
        Object.defineProperty(window, "navigator", {
            get() { throw new Error("Read after destruction"); },
        });
        assert.equal(await engine.readText(), null);
        assert.deepEqual(calls, []);
        assert.deepEqual(errors, []);
    },
);
test(
    "reports inaccessible native dependency getters as unavailable without forwarding their errors",
    async function (t) {
        const { engine, window, errors } = createFixture(t);

        Object.defineProperty(window, "navigator", {
            get() { throw new Error("private context"); },
        });
        assert.equal(await engine.read(), null);
        assert.deepEqual(errors, [
            {
                id: "clipboard-unavailable",
                message: "This clipboard operation is unavailable.",
                metadata: {
                    operation: "read",
                },
            },
        ]);
    },
);
