import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost, createReadItem } from "./helpers.ts";

test(
    "submits one rich item synchronously in caller MIME-key order with deferred values intact",
    async function (t) {
        const { engine, items, calls } = createFixture(t);
        const gate = Promise.withResolvers<string>();
        const png = new Blob(["png bytes"], {
            type: "image/png",
        });
        let plainReads = 0;
        const input = {
            'text/html': gate.promise,
            'image/png': png,

            get 'text/plain'() {
                plainReads++;
                return "plain";
            },
        };
        const observed = [];

        engine.subscribe(function (state) { if (state.pending) observed.push(calls.length); });

        const operation = engine.write(input);

        assert.equal(calls.length, 1);
        assert.equal(calls[0].method, "write");
        assert.deepEqual(items[0].types, ["text/html", "image/png", "text/plain"]);
        assert.equal(calls[0].value.length, 1);
        assert.equal(items[0].values["image/png"], png);
        assert.equal(plainReads, 1);
        assert.deepEqual(observed, [1]);

        input["text/html"] = Promise.resolve("replacement");
        input["image/png"] = new Blob(["different"], {
            type: "image/png",
        });

        gate.resolve("<p>original</p>");
        assert.equal(await operation, true);
        assert.equal(await items[0].values["text/html"], "<p>original</p>");
    },
);

test(
    "captures a then getter once and invokes the adopted thenable once after native dispatch",
    async function (t) {
        const { engine, calls, items } = createFixture(t);
        let inspections = 0;
        let invocations = 0;
        const deferred = {
            get then() {
                inspections++;
                return function (resolve) {
                    assert.equal(this, deferred);
                    assert.equal(calls.length, 1);

                    invocations++;

                    resolve("original");
                };
            },
        };

        const pending = engine.write({
            'text/plain': deferred,
        });

        assert.equal(inspections, 1);
        assert.equal(invocations, 0);
        assert.equal(await pending, true);
        assert.equal(inspections, 1);
        assert.equal(invocations, 1);
        assert.equal(await items[0].values["text/plain"], "original");
    },
);

test(
    "accepts genuine Blob internal slots without an instanceof dependency and rejects spoofed Blobs",
    async function (t) {
        const { engine, items } = createFixture(t);
        const blob = new Blob(["html"], {
            type: "text/html",
        });

        Object.setPrototypeOf(blob, Object.create(null));
        assert.equal(blob instanceof Blob, false);

        assert.equal(await engine.write({
            'text/html': blob,
            'text/plain': "",
        }), true);
        assert.equal(items[0].values["text/html"], blob);
        assert.throws(
            function () {
                return (engine.write({
                    'image/png': {
                        type: "image/png",
                        size: 5,
                        [Symbol.toStringTag]: "Blob",
                    },
                }));
            },
            /image\/png must be a nonempty Blob/,
        );
    },
);

for (const mutation of ["throwing", "nonsettling"] as const) {
    test(
        `completes a successful native write without inspecting a later ${mutation} Blob then property`,
        async function (t) {
            const host = createHost();
            const nativeWrite = host.clipboard.write;
            let nativeFulfilled = false;

            host.clipboard.write = function (items) {
                return Reflect
                    .apply(nativeWrite, this, [items])
                    .then(function () { nativeFulfilled = true; });
            };
            const { engine, items, errors } = createFixture(t, host);
            const blob = new Blob(["original"], {
                type: "text/plain",
            });
            const operation = engine.write({
                'text/plain': blob,
            });
            let lateInspections = 0;

            Object.defineProperty(blob, "then", {
                get() {
                    lateInspections++;

                    if (mutation === "throwing") {
                        throw new Error("Unexpected late Blob inspection");
                    }

                    return function () {};
                },
            });

            const result = await Promise.race([operation, new Promise(function (resolve) { return (setImmediate(function () { return (resolve("pending")); })); })]);

            assert.equal(nativeFulfilled, true);
            assert.equal(result, true);
            assert.equal(lateInspections, 0);
            assert.equal(items[0].values["text/plain"], blob);
            assert.equal(engine.getState().pending, null);
            assert.deepEqual(errors, []);
        },
    );
}

for (const [name, value, message] of [
    ["null", null, /non-array object/],
    [
        "array",
        [],
        /non-array object/,
    ],
    [
        "empty item",
        {},
        /at least one supplied/,
    ],
    [
        "inherited representation",
        Object.create({
            'text/plain': "text",
        }),
        /at least one supplied/,
    ],
    [
        "unknown MIME key",
        {
            'text/rtf': "text",
        },
        /only text\/plain/,
    ],
    [
        "symbol key",
        {
            'text/plain': "text",
            [Symbol("extra")]: "text",
        },
        /only text\/plain/,
    ],
    [
        "undefined representation",
        {
            'text/plain': undefined,
        },
        /text\/plain must be a string or Blob/,
    ],
    [
        "numeric text",
        {
            'text/plain': 2,
        },
        /text\/plain must be a string or Blob/,
    ],
    [
        "data factory",
        {
            'text/plain': function () { return ("text"); },
        },
        /text\/plain must be a string or Blob/,
    ],
    [
        "mismatched Blob",
        {
            'text/html': new Blob(["html"], {
                type: "text/plain",
            }),
        },
        /exact text\/html type/,
    ],
    [
        "untyped Blob",
        {
            'text/plain': new Blob(["text"]),
        },
        /exact text\/plain type/,
    ],
    [
        "empty PNG",
        {
            'image/png': new Blob([], {
                type: "image/png",
            }),
        },
        /nonempty Blob/,
    ],
    [
        "PNG string",
        {
            'image/png': "png",
        },
        /nonempty Blob/,
    ],
] as const) {
    test(
        `rejects ${name} synchronously before rich native construction`,
        function (t) {
            const { engine, calls, items, errors } = createFixture(t);

            assert.throws(function () { return (engine.write(value)); }, message);
            assert.deepEqual(calls, []);
            assert.deepEqual(items, []);
            assert.deepEqual(errors, []);
            assert.equal(engine.getState().pending, null);
        },
    );
}

test(
    "captures non-enumerable own MIME keys in their supplied order",
    async function (t) {
        const { engine, items } = createFixture(t);
        const input = {};

        Object.defineProperty(input, "text/html", {
            value: "<p>text</p>",
        });
        Object.defineProperty(input, "text/plain", {
            value: "text",
            enumerable: true,
        });

        assert.equal(await engine.write(input), true);
        assert.deepEqual(items[0].types, ["text/html", "text/plain"]);
    },
);

for (const outcome of ["invalid", "rejected"]) {
    test(
        `reports ${outcome} deferred content once without exposing the payload`,
        async function (t) {
            const { engine, errors } = createFixture(t);
            const value = outcome === "invalid" ? Promise.resolve(undefined) : Promise.reject(new Error("private content"));

            assert.equal(await engine.write({
                'text/plain': value,
            }), false);
            assert.deepEqual(errors, [
                {
                    id: "clipboard-write-failed",
                    message: "The clipboard could not be written.",
                    metadata: {
                        operation: "write",
                    },
                },
            ]);
            assert.equal(engine.getState().pending, null);
        },
    );
}

test(
    "does not report rich success before both native fulfillment and deferred validation",
    async function (t) {
        const host = createHost();

        host.clipboard.write = function () { return (Promise.resolve()); };
        const gate = Promise.withResolvers<unknown>();
        const { engine, errors } = createFixture(t, host);
        const operation = engine.write({
            'text/plain': gate.promise,
        });
        let completed = false;

        operation.then(function () { completed = true; });
        await Promise.resolve();
        assert.equal(completed, false);

        gate.resolve(42);
        assert.equal(await operation, false);
        assert.equal(errors[0].id, "clipboard-write-failed");
    },
);

for (const failure of ["constructor", "dispatch", "later input", "busy", "unavailable"] as const) {
    test(
        `observes adopted deferred rejections after ${failure} prevents rich submission`,
        async function (t) {
            const host = createHost();
            const gate = Promise.withResolvers<string>();
            const nativeGate = Promise.withResolvers<void>();

            if (failure === "constructor") {
                host.window.ClipboardItem = class { constructor() { throw new Error("Unsupported format"); } };
            }

            if (failure === "dispatch") {
                host.clipboard.write = function () { throw new Error("Native write failed"); };
            }

            if (failure === "unavailable") {
                host.clipboard.write = undefined;
            }

            host.clipboard.writeText = function () { return (nativeGate.promise); };
            const { engine, errors, calls } = createFixture(t, host);
            const current = failure === "busy" ? engine.writeText("busy") : null;
            let operation;

            if (failure === "later input") {
                assert.throws(
                    function () {
                        return (engine.write({
                            'text/plain': gate.promise,
                            'text/html': 42,
                        }));
                    },
                    TypeError,
                );
            } else {
                operation = engine.write({
                    'text/plain': gate.promise,
                });

                assert.equal(await operation, false);
            }

            gate.reject(new Error("deferred private content"));
            nativeGate.resolve();

            if (current) assert.equal(await current, true);

            await new Promise<void>(function (resolve) { return (setImmediate(resolve)); });

            assert.equal(errors.length, failure === "later input" ? 0 : 1);
            assert.deepEqual(calls, []);
        },
    );
}

test(
    "rechecks admission after caller-controlled input getters start another operation",
    async function (t) {
        const gate = Promise.withResolvers<void>();
        const host = createHost();

        host.clipboard.writeText = function () { return (gate.promise); };
        const { engine, items, errors } = createFixture(t, host);
        let nested;

        const outer = engine.write({
            get 'text/plain'() {
                nested = engine.writeText("inner");
                return "outer";
            },
        });

        assert.equal(await outer, false);
        assert.equal(engine.getState().pending, "write-text");
        assert.equal(errors[0].id, "clipboard-busy");
        assert.deepEqual(items, []);
        gate.resolve();
        assert.equal(await nested, true);
    },
);

test(
    "stops inspecting an input after its value getter destroys the engine",
    async function (t) {
        const { engine, calls } = createFixture(t);
        let inspections = 0;
        const thenable = {
            get then() {
                inspections++;
                throw new Error("Should not inspect");
            },
        };

        assert.equal(await engine.write({
            get 'text/plain'() {
                engine.destroy();

                return thenable;
            },
        }), false);
        assert.equal(inspections, 0);
        assert.deepEqual(calls, []);
    },
);

test(
    "does not adopt a thenable whose inspection destroys the engine",
    async function (t) {
        const { engine, calls } = createFixture(t);
        let invocations = 0;
        const thenable = {
            get then() {
                engine.destroy();

                return function () { invocations++; };
            },
        };

        assert.equal(await engine.write({
            'text/plain': thenable,
        }), false);
        await Promise.resolve();
        assert.equal(invocations, 0);
        assert.deepEqual(calls, []);
    },
);

for (const outcome of ["fulfillment", "rejection"] as const) {
    test(
        `discards deferred rich-write ${outcome} after destruction without late callbacks`,
        async function (t) {
            const { engine, calls, changes, errors } = createFixture(t);
            const gate = Promise.withResolvers<string>();
            const operation = engine.write({
                'text/plain': gate.promise,
            });

            assert.equal(engine.getState().pending, "write");
            assert.equal(calls.length, 1);
            assert.equal(calls[0].method, "write");

            const changesBeforeDestroy = changes.length;

            engine.destroy();

            if (outcome === "fulfillment") {
                gate.resolve("late content");
            } else {
                gate.reject(new Error("late private payload"));
            }

            assert.equal(await operation, false);

            await new Promise<void>(function (resolve) { return (setImmediate(resolve)); });

            assert.equal(engine.getState().destroyed, true);
            assert.equal(engine.getState().pending, null);
            assert.equal(changes.length, changesBeforeDestroy);
            assert.deepEqual(errors, []);
        },
    );
}

test(
    "eagerly materializes all rich read items and preserves unfamiliar MIME types and order",
    async function (t) {
        const plain = new Blob(["plain"], {
            type: "text/plain",
        });
        const custom = new Blob(["custom"], {
            type: "application/custom",
        });
        const gate = Promise.withResolvers<Blob>();
        const first = createReadItem([
            ["application/custom", gate.promise],
            ["text/plain", plain],
        ]);
        const second = createReadItem([]);
        const host = createHost();

        host.clipboard.read = function () { return (Promise.resolve([first.item, second.item])); };
        const { engine } = createFixture(t, host);

        const operation = engine.read();

        await Promise.resolve();
        assert.deepEqual(first.calls, ["application/custom", "text/plain"]);
        assert.deepEqual(second.calls, []);
        assert.equal(engine.getState().pending, "read");
        first.item.types.reverse();
        gate.resolve(custom);

        const result = await operation;

        assert.deepEqual(result, [
            {
                representations: [
                    {
                        type: "application/custom",
                        data: custom,
                    },
                    {
                        type: "text/plain",
                        data: plain,
                    },
                ],
            },
            {
                representations: [],
            },
        ]);
        assert.equal(result[0].representations[0].data, custom);
        assert.notEqual(result[0], first.item);

        result[0].representations.length = 0;

        assert.equal(engine.getState().pending, null);
    },
);

test(
    "returns an empty rich read as a successful result",
    async function (t) {
        const { engine, errors } = createFixture(t);

        assert.deepEqual(await engine.read(), []);
        assert.deepEqual(errors, []);
    },
);

test(
    "fails the entire rich read if one representation fails and consumes other late failures",
    async function (t) {
        const gate = Promise.withResolvers<Blob>();
        const first = createReadItem([
            ["text/plain", Promise.reject(new Error("private content"))],
        ]);
        const second = createReadItem([
            ["text/html", gate.promise],
        ]);
        const host = createHost();

        host.clipboard.read = function () { return (Promise.resolve([first.item, second.item])); };
        const { engine, errors } = createFixture(t, host);

        assert.equal(await engine.read(), null);
        assert.deepEqual(first.calls, ["text/plain"]);
        assert.deepEqual(second.calls, ["text/html"]);
        gate.reject(new Error("another private value"));

        await new Promise<void>(function (resolve) { return (setImmediate(resolve)); });

        assert.deepEqual(errors, [
            {
                id: "clipboard-read-failed",
                message: "The clipboard could not be read.",
                metadata: {
                    operation: "read",
                },
            },
        ]);
    },
);

test(
    "contains synchronous getType failures as a complete read failure",
    async function (t) {
        const host = createHost();

        host.clipboard.read = function () {
            return (Promise.resolve([
                {
                    types: ["text/plain"],

                    getType() { throw new Error("Unavailable data"); },
                },
            ]));
        };
        const { engine, errors } = createFixture(t, host);

        assert.equal(await engine.read(), null);
        assert.equal(errors[0].id, "clipboard-read-failed");
    },
);

test(
    "discards rich read data after destruction and never fetches late native items",
    async function (t) {
        const gate = Promise.withResolvers<ClipboardItem[]>();
        const first = createReadItem([
            [
                "text/plain",
                new Blob(["text"], {
                    type: "text/plain",
                }),
            ],
        ]);
        const host = createHost();

        host.clipboard.read = function () { return (gate.promise); };
        const { engine, errors, changes } = createFixture(t, host);
        const pending = engine.read();

        engine.destroy();

        gate.resolve([first.item]);
        assert.equal(await pending, null);
        assert.deepEqual(first.calls, []);
        assert.deepEqual(errors, []);
        assert.equal(changes.length, 2);
    },
);

test(
    "consumes getType rejection after destruction without a failure callback",
    async function (t) {
        const gate = Promise.withResolvers<Blob>();
        const first = createReadItem([
            ["text/plain", gate.promise],
        ]);
        const host = createHost();

        host.clipboard.read = function () { return (Promise.resolve([first.item])); };
        const { engine, errors } = createFixture(t, host);
        const pending = engine.read();

        await Promise.resolve();
        assert.deepEqual(first.calls, ["text/plain"]);
        engine.destroy();

        gate.reject(new Error("late private payload"));
        assert.equal(await pending, null);
        assert.deepEqual(errors, []);
    },
);
