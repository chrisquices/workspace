import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost } from "./helpers.ts";

test(
    "holds owned work while paused and releases native pause after active completion",
    async function (t) {
        const { engine, calls, event, utterances } = createFixture(t);

        assert.equal(engine.pause(), false);
        assert.equal(engine.resume(), false);

        const first = engine.speak("first");
        const second = engine.speak("second");

        assert.equal(engine.pause(), true);
        assert.equal(engine.pause(), false);
        event("start");
        assert.equal(engine.getState().speaking, true);
        assert.equal(engine.getState().paused, true);
        event("end");
        assert.equal(await first, true);
        assert.equal(engine.getState().paused, true);
        assert.equal(utterances.length, 1);
        assert.equal(engine.resume(), true);
        assert.equal(calls.at(-2).method, "resume");
        assert.equal(utterances.length, 2);
        event("end");
        assert.equal(await second, true);
    },
);

test(
    "keeps an owned pause after the final request ends until resume or stop",
    async function (t) {
        const { engine, event, calls } = createFixture(t);
        const first = engine.speak("first");

        engine.pause();
        event("end");
        assert.equal(await first, true);
        assert.equal(engine.getState().paused, true);
        assert.equal(engine.resume(), true);
        assert.equal(calls.at(-1).method, "resume");
        assert.equal(engine.stop(), false);
    },
);

test(
    "ignores delayed pause and resume events that contradict the latest intent",
    async function (t) {
        const { engine, event, changes } = createFixture(t);
        const pending = engine.speak("first");

        engine.pause();
        engine.resume();

        const before = changes.length;

        event("pause");
        assert.equal(engine.getState().paused, false);
        assert.equal(changes.length, before);
        engine.pause();
        event("resume");
        assert.equal(engine.getState().paused, true);
        engine.stop();
        assert.equal(await pending, false);
    },
);

test(
    "stop settles the entire owned batch before native cancellation and ignores late events",
    async function (t) {
        const { engine, hooks, utterances, calls, errors } = createFixture(t);
        const first = engine.speak("first");
        const second = engine.speak("second");
        const staleHandlers = [...utterances[0].listeners.get("end")];

        hooks.cancel = function (old) {
            assert.equal(engine.getState().active, null);
            assert.deepEqual(engine.getState().queued, []);
            assert.equal(old.listenerCount(), 0);
            old.emit("error", {
                error: "canceled",
            });
        };

        engine.pause();
        assert.equal(engine.stop(), true);
        staleHandlers.forEach(function (handler) { return (handler({})); });
        assert.deepEqual(await Promise.all([first, second]), [false, false]);
        assert.deepEqual(calls
            .slice(-2)
            .map(function (call) { return (call.method); }), ["cancel", "resume"]);
        assert.deepEqual(errors, []);
        assert.equal(engine.stop(), false);
    },
);

test(
    "interrupt installs the replacement before cancellation can reenter and preserves FIFO",
    async function (t) {
        const { engine, hooks, utterances, event } = createFixture(t);
        const old = engine.speak("old");
        const queued = engine.speak("queued");
        let reentrant;

        hooks.cancel = function () { reentrant = engine.speak("reentrant"); };
        const replacement = engine.speak("replacement", {
            interrupt: true,
        });

        assert.deepEqual(await Promise.all([old, queued]), [false, false]);
        assert.equal(utterances.at(-1).text, "replacement");
        assert.equal(engine.getState().queued[0].text, "reentrant");
        event("end");
        assert.equal(await replacement, true);
        assert.equal(utterances.at(-1).text, "reentrant");
        event("end");
        assert.equal(await reentrant, true);
    },
);

test(
    "does not revive a replacement stopped reentrantly during native cancellation",
    async function (t) {
        const { engine, hooks, utterances } = createFixture(t);
        const old = engine.speak("old");

        hooks.cancel = function () { return (engine.stop()); };
        const replacement = engine.speak("replacement", {
            interrupt: true,
        });

        assert.deepEqual(await Promise.all([old, replacement]), [false, false]);
        assert.equal(utterances.length, 1);
    },
);

test(
    "reports control exceptions and preserves pause intent when resume fails",
    async function (t) {
        const { engine, hooks, errors } = createFixture(t);
        const pending = engine.speak("text");

        hooks.pause = function () { throw new Error("pause failure"); };

        assert.equal(engine.pause(), false);
        assert.equal(engine.getState().paused, false);

        hooks.pause = undefined;

        assert.equal(engine.pause(), true);

        hooks.resume = function () { throw new Error("resume failure"); };

        assert.equal(engine.resume(), false);
        assert.equal(engine.getState().paused, true);

        hooks.resume = undefined;

        assert.equal(engine.resume(), true);
        engine.stop();
        assert.equal(await pending, false);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-control-failed", "speech-control-failed"]);
    },
);

test(
    "retains owned pause cleanup after a failed stop release so a later resume can recover",
    async function (t) {
        const { engine, hooks, synthesis, calls } = createFixture(t);
        const pending = engine.speak("text");

        engine.pause();

        hooks.resume = function () {
            synthesis.paused = true;
            throw new Error("resume failed");
        };

        assert.equal(engine.stop(), true);
        assert.equal(await pending, false);
        assert.equal(engine.getState().paused, true);

        hooks.resume = undefined;

        assert.equal(engine.resume(), true);
        assert.equal(synthesis.paused, false);
        assert.equal(calls.at(-1).method, "resume");
    },
);

test(
    "retains failed owned cancellation for explicit stop retry without treating it as foreign speech",
    async function (t) {
        const { engine, hooks, synthesis, calls, errors } = createFixture(t);
        const pending = engine.speak("text");

        hooks.cancel = function () {
            synthesis.pending = true;
            throw new Error("cancel failed");
        };

        assert.equal(engine.stop(), true);
        assert.equal(await pending, false);
        assert.equal(await engine.speak("blocked"), false);
        assert.equal(errors.at(-1).id, "speech-control-failed");

        hooks.cancel = undefined;

        assert.equal(engine.stop(), true);
        assert.equal(calls.filter(function (call) { return (call.method === "cancel"); }).length, 2);

        const next = engine.speak("next");

        assert.equal(calls.at(-1).method, "speak");
        engine.stop();
        assert.equal(await next, false);
    },
);

for (const retry of ["stop", "resume"] as const) {
    test(
        `keeps canceled speech paused until ${retry} successfully retries native cancellation`,
        async function (t) {
            const host = createHost();
            const cancel = host.synthesis.cancel;
            let failCancellation = true;

            host.synthesis.cancel = function () {
                if (failCancellation) {
                    host.calls.push({
                        method: "cancel",
                    });

                    throw new Error("cancel failed before removing native work");
                }

                cancel.call(this);
            };
            const { engine, synthesis, calls, event, utterances, errors } = createFixture(t, host);
            const first = engine.speak("first");
            const queued = engine.speak("queued");

            event("start");
            engine.pause();

            assert.equal(engine.stop(), true);

            assert.deepEqual(await Promise.all([first, queued]), [false, false]);
            assert.equal(synthesis.speaking, true);
            assert.equal(synthesis.paused, true);
            assert.equal(engine.getState().paused, true);
            assert.equal(engine.getState().active, null);
            assert.deepEqual(engine.getState().queued, []);
            assert.equal(utterances[0].listenerCount(), 0);
            assert.equal(engine[retry](), retry === "stop");
            assert.equal(synthesis.paused, true);
            assert.equal(engine.getState().paused, true);
            assert.deepEqual(calls
                .filter(function (call) { return (call.method === "cancel" || call.method === "resume"); })
                .map(function (call) { return (call.method); }), ["cancel", "cancel"]);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-control-failed", "speech-control-failed"]);

            failCancellation = false;

            assert.equal(engine[retry](), true);
            assert.deepEqual(calls
                .filter(function (call) { return (call.method === "cancel" || call.method === "resume"); })
                .map(function (call) { return (call.method); }), ["cancel", "cancel", "cancel", "resume"]);
            assert.equal(synthesis.speaking, false);
            assert.equal(synthesis.paused, false);
            assert.equal(engine.getState().paused, false);

            const next = engine.speak("after recovery");

            assert.equal(calls.at(-1).method, "speak");
            engine.stop();
            assert.equal(await next, false);
        },
    );
}

test(
    "settles a replacement that cannot dispatch after cleanup fails while retaining retryable native ownership",
    async function (t) {
        const { engine, hooks, synthesis, utterances, errors } = createFixture(t);
        const old = engine.speak("old");

        hooks.cancel = function () {
            synthesis.pending = true;
            throw new Error("cancel failed");
        };
        const replacement = engine.speak("replacement", {
            interrupt: true,
        });

        assert.deepEqual(await Promise.all([old, replacement]), [false, false]);
        assert.equal(utterances.length, 1);
        assert.deepEqual(engine.getState().queued, []);
        assert.equal(errors[0].id, "speech-control-failed");

        hooks.cancel = undefined;

        assert.equal(engine.stop(), true);
    },
);

test(
    "rejects an interrupt replacement without resuming paused speech when cancellation fails",
    async function (t) {
        const host = createHost();

        host.synthesis.cancel = function () {
            host.calls.push({
                method: "cancel",
            });

            throw new Error("cancel failed before removing native work");
        };
        const { engine, synthesis, event, calls, utterances, errors } = createFixture(t, host);
        const old = engine.speak("old");

        event("start");
        engine.pause();

        const replacement = engine.speak("replacement", {
            interrupt: true,
        });

        assert.deepEqual(await Promise.all([old, replacement]), [false, false]);
        assert.equal(utterances.length, 1);
        assert.equal(utterances[0].listenerCount(), 0);
        assert.equal(engine.getState().active, null);
        assert.deepEqual(engine.getState().queued, []);
        assert.equal(engine.getState().paused, true);
        assert.equal(synthesis.speaking, true);
        assert.equal(synthesis.paused, true);
        assert.deepEqual(calls
            .slice(-2)
            .map(function (call) { return (call.method); }), ["pause", "cancel"]);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-control-failed"]);
    },
);
