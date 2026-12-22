import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost } from "./helpers.ts";

test(
    "dispatches text writes and reads before pending delivery and preserves empty text",
    async function (t) {
        const { engine, calls } = createFixture(t);
        const observed = [];

        engine.subscribe(function (state) {
            observed.push({
                pending: state.pending,
                calls: calls.length,
            });
        });

        const write = engine.writeText("");

        assert.deepEqual(calls, [
            {
                method: "writeText",
                value: "",
            },
        ]);
        assert.deepEqual(observed, [
            {
                pending: "write-text",
                calls: 1,
            },
        ]);
        assert.equal(await write, true);

        const read = engine.readText();

        assert.equal(calls[1].method, "readText");
        assert.equal(await read, "");
        assert.deepEqual(observed.map(function (state) { return (state.pending); }), ["write-text", null, "read-text", null]);
    },
);
test(
    "throws for malformed immediate text even while busy and never coerces it",
    async function (t) {
        const gate = Promise.withResolvers<void>();
        const host = createHost();

        host.clipboard.writeText = function () { return (gate.promise); };
        const { engine, errors } = createFixture(t, host);
        const pending = engine.writeText("valid");

        for (const input of [
            undefined,
            null,
            1,
            {},
            new String("value"),
            function () { return ("value"); },
        ]) {
            assert.throws(function () { return (engine.writeText(input)); }, /Clipboard text must be a string/);
        }

        assert.deepEqual(errors, []);
        gate.resolve();
        assert.equal(await pending, true);
    },
);
test(
    "rejects all concurrent valid actions without queuing or replacing the admitted operation",
    async function (t) {
        const gate = Promise.withResolvers<string>();
        const host = createHost();
        let reads = 0;

        host.clipboard.readText = function () {
            reads++;
            return gate.promise;
        };
        const { engine, calls, errors, changes } = createFixture(t, host);
        const admitted = engine.readText();

        assert.equal(await engine.writeText("extra"), false);
        assert.equal(await engine.readText(), null);
        assert.equal(await engine.write({
            'text/plain': "extra",
        }), false);
        assert.equal(await engine.read(), null);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), Array(4).fill("clipboard-busy"));
        assert.equal(engine.getState().pending, "read-text");
        assert.equal(changes.length, 2);
        assert.equal(reads, 1);
        assert.deepEqual(calls, []);
        gate.resolve("copied");
        assert.equal(await admitted, "copied");
        assert.equal(engine.getState().pending, null);
    },
);

for (const method of ["writeText", "readText"] as const) {
    for (const mode of ["throw", "reject"] as const) {
        test(
            `contains ${method} native ${mode} failures without exposing content`,
            async function (t) {
                const host = createHost();
                const privateFailure = new Error("private clipboard data");

                Object.defineProperty(privateFailure, "name", {
                    get() { throw new Error("Failure should stay opaque"); },
                });

                host.clipboard[method] = function () {
                    if (mode === "throw") {
                        throw privateFailure;
                    }

                    return Promise.reject(privateFailure);
                };
                const { engine, errors } = createFixture(t, host);

                assert.equal(await engine[method]("text"), method === "writeText" ? false : null);
                assert.equal(engine.getState().pending, null);
                assert.deepEqual(errors, [
                    {
                        id: method === "writeText" ? "clipboard-write-failed" : "clipboard-read-failed",
                        message: method === "writeText" ? "The clipboard could not be written." : "The clipboard could not be read.",
                        metadata: {
                            operation: method === "writeText" ? "write-text" : "read-text",
                        },
                    },
                ]);
            },
        );
    }
}

test(
    "secures native rejection handling before a pending callback destroys the engine",
    async function (t) {
        const gate = Promise.withResolvers<string>();
        const host = createHost();

        host.clipboard.readText = function () { return (gate.promise); };
        const { engine, errors, changes } = createFixture(t, host);

        engine.subscribe(function (state) {
            if (state.pending) {
                engine.destroy();
            }
        });

        const pending = engine.readText();

        gate.reject(new Error("late failure"));
        assert.equal(await pending, null);
        assert.deepEqual(errors, []);
        assert.equal(changes.length, 2);
    },
);
test(
    "keeps a completed result when its idle notification destroys the engine",
    async function (t) {
        const { engine } = createFixture(t);

        engine.subscribe(function (state) {
            if (!state.pending) {
                engine.destroy();
            }
        });
        assert.equal(await engine.readText(), "");
        assert.equal(engine.getState().destroyed, true);
    },
);
test(
    "releases completion before reentrant admission and never clears the newer operation",
    async function (t) {
        const gate = Promise.withResolvers<string>();
        const host = createHost();

        host.clipboard.readText = function () { return (gate.promise); };
        const { engine } = createFixture(t, host);
        let nested;
        const seen = [];

        engine.subscribe(function (state) {
            if (!state.pending && !nested) {
                nested = engine.readText();
            }
        });
        engine.subscribe(function (state) { return (seen.push(state.pending)); });
        assert.equal(await engine.writeText("first"), true);
        assert.equal(engine.getState().pending, "read-text");
        assert.deepEqual(seen, ["write-text", "read-text"]);
        gate.resolve("second");
        assert.equal(await nested, "second");
        assert.equal(engine.getState().pending, null);
    },
);
test(
    "failure callbacks can admit a replacement without stale completion clearing it",
    async function (t) {
        const gate = Promise.withResolvers<string>();
        const host = createHost();

        host.clipboard.writeText = function () { return (Promise.reject(new Error("write failed"))); };
        host.clipboard.readText = function () { return (gate.promise); };
        const { engine } = createFixture(t, host);
        let nested;

        engine.config.events.onError = function () { nested = engine.readText(); };

        assert.equal(await engine.writeText("first"), false);
        assert.equal(engine.getState().pending, "read-text");
        gate.resolve("replacement");
        assert.equal(await nested, "replacement");
    },
);
test(
    "late native fulfillment after destruction returns the neutral result",
    async function (t) {
        const gate = Promise.withResolvers<void>();
        const host = createHost();

        host.clipboard.writeText = function () { return (gate.promise); };
        const { engine, changes, errors } = createFixture(t, host);
        const pending = engine.writeText("text");

        engine.destroy();
        gate.resolve();
        assert.equal(await pending, false);
        assert.equal(changes.length, 2);
        assert.deepEqual(errors, []);
    },
);
