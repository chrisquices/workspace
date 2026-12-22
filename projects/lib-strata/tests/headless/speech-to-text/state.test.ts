import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, result } from "./helpers.ts";

test(
    "gives getState and every callback independent nested result and session records",
    function (t) {
        const { engine, event } = createFixture(t);
        const received = [];

        engine.config.events.onChange = function (state) {
            if (state.session) {
                state.session.lang = "mutated";
            }

            if (state.results[0]) {
                state.results[0].alternatives[0].transcript = "mutated";
            }
        };

        engine.subscribe(function (state) {
            if (state.results[0]) {
                state.results[0].alternatives[0].confidence = 0;
                state.results.length = 0;
            }
        });
        engine.subscribe(function (state) { return (received.push(state)); });
        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("owned", true)],
        });

        const snapshot = engine.getState();

        snapshot.results[0].alternatives[0].transcript = "external mutation";
        snapshot.session.lang = "external mutation";

        assert.equal(received.at(-1).results[0].alternatives[0].transcript, "owned");
        assert.equal(received.at(-1).results[0].alternatives[0].confidence, 0.8);
        assert.equal(received.at(-1).session.lang, null);
        assert.equal(engine.getState().transcript, "owned");
        assert.equal(engine.getState().session.lang, null);
    },
);
test(
    "emits only meaningful changes including alternatives and confidence changes",
    function (t) {
        const { engine, event, changes } = createFixture(t);

        engine.start();

        const payload = {
            resultIndex: 0,
            results: [
                result("same", true, 0.8, [
                    {
                        transcript: "other",
                        confidence: 0.3,
                    },
                ]),
            ],
        };

        event("result", payload);

        const count = changes.length;

        event("result", payload);
        event("audioend");
        assert.equal(changes.length, count);
        event("result", {
            resultIndex: 0,
            results: [
                result("same", true, 0.8, [
                    {
                        transcript: "different",
                        confidence: 0.3,
                    },
                ]),
            ],
        });
        event("result", {
            resultIndex: 0,
            results: [
                result("same", true, 0.9, [
                    {
                        transcript: "different",
                        confidence: 0.3,
                    },
                ]),
            ],
        });
        assert.equal(changes.length, count + 2);
    },
);
test(
    "shares one idempotent unsubscribe per function and does not replay state on subscribe",
    function (t) {
        const { engine, event } = createFixture(t);
        const snapshots = [];

        const listener = function (state) { return (snapshots.push(state)); };

        const first = engine.subscribe(listener);
        const second = engine.subscribe(listener);

        assert.equal(first, second);
        assert.deepEqual(snapshots, []);
        engine.start();
        assert.equal(snapshots.length, 1);
        first();
        second();
        event("start");
        assert.equal(snapshots.length, 1);
        assert.throws(function () { return (engine.subscribe(null)); }, /listener.*function/);
    },
);
test(
    "contains throwing consumers and lets reentrant reset replace stale notifications",
    function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const { engine, event } = createFixture(t);
        const snapshots = [];

        engine.config.events.onChange = function (state) {
            if (state.transcript) {
                engine.reset();

                throw new Error("Consumer failed");
            }
        };

        engine.subscribe(function (state) { return (snapshots.push(state)); });
        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("reset me", true)],
        });
        assert.equal(logged.mock.callCount(), 1);
        assert.equal(engine.getState().transcript, "");
        assert.equal(snapshots.every(function (state) { return (state.transcript === ""); }), true);
    },
);
test(
    "supports reentrant stop then abort without stale starting or listening deliveries",
    function (t) {
        const { engine, hooks, calls } = createFixture(t);
        const states = [];

        engine.config.events.onChange = function (state) {
            if (state.status === "starting") {
                engine.stop();
            } else if (state.status === "stopping") {
                engine.abort();
            }
        };

        engine.subscribe(function (state) { return (states.push(state.status)); });

        hooks.stop = function (native) { return (native.emit("start")); };

        assert.equal(engine.start(), true);
        assert.deepEqual(states, ["aborting"]);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start", "stop", "abort"]);
    },
);
test(
    "allows a new explicit session from the terminal notification and ignores old captured handlers",
    function (t) {
        const { engine, event, recognizers } = createFixture(t);

        engine.start();

        const stale = [...recognizers[0].listeners.get("result")];

        engine.config.events.onChange = function (state) {
            if (state.status === "idle") {
                engine.start();
            }
        };

        event("end");
        assert.equal(recognizers.length, 2);

        for (const listener of stale)
            listener({
                resultIndex: 0,
                results: [result("stale", true)],
            });

        assert.equal(engine.getState().status, "starting");
        assert.equal(engine.getState().transcript, "");
    },
);

for (const code of ["not-allowed", "service-not-allowed", "no-speech", "network", "aborted", "future-code"]) {
    test(
        `settles native ${code} once and reports safe metadata without retaining raw errors`,
        function (t) {
            const { engine, event, recognizers, errors } = createFixture(t);

            engine.start();
            event("result", {
                resultIndex: 0,
                results: [result("final", true), result("interim")],
            });

            const errorHandler = [...recognizers[0].listeners.get("error")][0];
            const payload = {
                error: code,
                message: "Browser detail",
                privateNative: recognizers[0],
            };

            errorHandler(payload);
            errorHandler(payload);
            event("end");
            assert.equal(engine.getState().status, "idle");
            assert.equal(engine.getState().transcript, "final");
            assert.equal(errors.length, 1);
            assert.equal(errors[0].id, "recognition-failed");
            assert.deepEqual(errors[0].metadata, {
                nativeCode: code,
                nativeMessage: "Browser detail",
            });
            assert.equal(Object.hasOwn(engine.getState(), "error"), false);
        },
    );
}

test(
    "replaces callbacks immediately without replay and defers error callbacks until native control returns",
    function (t) {
        const { engine, hooks, event, errors, changes } = createFixture(t);
        const nextErrors = [];
        const nextChanges = [];
        const order = [];

        engine.config.events.onChange = function (state) { return (nextChanges.push(state)); };
        engine.config.events.onError = function (error) {
            order.push("error");
            nextErrors.push(error);
        };

        engine.start();

        hooks.stop = function (native) {
            native.emit("error", {
                error: "network",
            });
            order.push("native finished");
        };

        assert.equal(engine.stop(), true);
        assert.deepEqual(order, ["native finished", "error"]);
        assert.deepEqual(errors, []);
        assert.equal(changes.length, 1);
        assert.equal(nextChanges.at(-1).status, "idle");
        assert.equal(nextErrors.length, 1);

        engine.config.events.onChange = undefined;
        engine.config.events.onError = undefined;

        engine.start();
        event("error", {
            error: "network",
        });
        assert.equal(nextErrors.length, 1);
    },
);
test(
    "contains throwing errors and handles malformed native error getters without stranding ownership",
    function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const { engine, event } = createFixture(t);

        engine.config.events.onError = function () { throw new Error("Consumer failed"); };

        engine.start();
        event("error", {
            get error() { throw new Error("Native getter failed"); },
        });
        assert.equal(engine.getState().status, "idle");
        assert.equal(logged.mock.callCount(), 1);
    },
);
