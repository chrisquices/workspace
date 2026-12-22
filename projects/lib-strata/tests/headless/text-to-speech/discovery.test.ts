import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost, voice } from "./helpers.ts";

test(
    "reads voices immediately and constructs without speaking or arming a timer when ready",
    function (t) {
        const { engine, calls, timers, changes, synthesis, window } = createFixture(t);

        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["getVoices"]);
        assert.equal(timers.size, 0);
        assert.equal(changes.length, 1);
        assert.equal(engine.getState().voicesStatus, "ready");
        assert.equal(synthesis.listenerCount(), 1);
        assert.equal(window.listenerCount(), 1);

        const voices = engine.getVoices();

        voices[0].name = "mutated";
        voices.length = 0;

        assert.equal(engine.getVoices()[0].name, "English");
    },
);
test(
    "shares one bounded discovery pass while returning independent fixed completion results",
    async function (t) {
        const { engine, synthesis, timers, advance, calls } = createFixture(t, createHost([]));
        const first = engine.loadVoices();
        const second = engine.loadVoices();

        assert.equal(calls.length, 1);
        assert.equal(timers.size, 1);
        advance(250);
        assert.equal(calls.length, 2);
        assert.equal(timers.size, 1);

        synthesis.voices = [voice()];

        synthesis.emit("voiceschanged");

        synthesis.voices = [
            voice({
                name: "Later",
            }),
        ];

        synthesis.emit("voiceschanged");

        const values = await Promise.all([first, second]);

        assert.equal(values[0][0].name, "English");
        assert.equal(values[1][0].name, "English");

        values[0][0].name = "caller mutation";

        assert.equal(values[1][0].name, "English");
        assert.equal(engine.getVoices()[0].name, "Later");
        assert.equal(timers.size, 0);
    },
);
test(
    "captures the deadline per pass, times out once, and permits explicit retry",
    async function (t) {
        const { engine, advance, timers, errors, calls, synthesis } = createFixture(t, createHost([]), {
            voice: {
                loadTimeoutMs: 600,
            },
        });
        const first = engine.loadVoices();

        engine.config.voice.loadTimeoutMs = 2000;

        advance(250);
        advance(250);
        assert.equal([...timers.values()][0].due, 600);
        advance(100);
        assert.deepEqual(await first, []);
        assert.equal(engine.getState().supported, true);
        assert.equal(engine.getState().voicesStatus, "empty");
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["voices-timeout"]);
        assert.equal(timers.size, 0);

        const readCount = calls.length;

        advance(10000);
        assert.equal(calls.length, readCount);

        const retry = engine.loadVoices();

        synthesis.voices = [voice()];

        advance(250);
        assert.equal((await retry).length, 1);
    },
);

for (const trigger of ["voiceschanged", "delayed timer"]) {
    test(
        `expires a discovery pass before accepting voices from a late ${trigger}`,
        async function (t) {
            const { engine, synthesis, advance, errors, timers } = createFixture(t, createHost([]), {
                voice: {
                    loadTimeoutMs: 300,
                },
            });
            const pending = engine.loadVoices();

            advance(400, false);

            synthesis.voices = [voice()];

            if (trigger === "voiceschanged") {
                synthesis.emit("voiceschanged");
            } else {
                advance(0);
            }

            assert.deepEqual(await pending, []);
            assert.equal(engine.getVoices().length, 1);
            assert.equal(engine.getState().voicesStatus, "ready");
            assert.deepEqual(errors.map(function (error) { return (error.id); }), ["voices-timeout"]);
            assert.equal(timers.size, 0);
        },
    );
}

test(
    "updates an empty catalog after completion without restarting automatic polling",
    function (t) {
        const { engine, synthesis, timers, changes } = createFixture(t);

        synthesis.emit("voiceschanged");
        assert.equal(changes.length, 1);

        synthesis.voices = [];

        synthesis.emit("voiceschanged");
        assert.equal(engine.getState().voicesStatus, "empty");
        assert.equal(timers.size, 0);
        assert.equal(changes.length, 2);
    },
);
test(
    "ends a pass on native read failure and reports it once without exposing the thrown value",
    async function (t) {
        const { engine, hooks, advance, errors, timers } = createFixture(t, createHost([]));
        const pending = engine.loadVoices();

        hooks.getVoices = function () { throw new Error("private native value"); };

        advance(250);
        assert.deepEqual(await pending, []);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["voices-load-failed"]);
        assert.equal(errors[0].metadata, null);
        assert.equal(timers.size, 0);
        advance(10000);
        assert.equal(errors.length, 1);
    },
);
test(
    "default voice speech stays synchronous while voice discovery is empty",
    async function (t) {
        const { engine, calls, utterances, event } = createFixture(t, createHost([]));
        const pending = engine.speak("hello");

        assert.equal(calls.at(-1).method, "speak");
        assert.equal(utterances[0].voice, null);
        assert.equal(utterances[0].lang, "");
        event("end");
        assert.equal(await pending, true);
    },
);
test(
    "destroy settles every discovery waiter and makes already scheduled callbacks inert",
    async function (t) {
        const { engine, timers, calls, changes, synthesis, window } = createFixture(t, createHost([]));
        const first = engine.loadVoices();
        const second = engine.loadVoices();
        const late = [...timers.values()][0].callback;

        engine.destroy();
        late();
        assert.deepEqual(await Promise.all([first, second]), [
            [],
            [],
        ]);
        assert.equal(timers.size, 0);
        assert.equal(calls.length, 1);
        assert.equal(changes.length, 1);
        assert.equal(synthesis.listenerCount(), 0);
        assert.equal(window.listenerCount(), 0);
    },
);
test(
    "ends shared discovery if explicit voice resolution encounters a native read failure",
    async function (t) {
        const { engine, hooks, timers, advance, errors } = createFixture(t, createHost([]));
        const discovery = engine.loadVoices();

        hooks.getVoices = function () { throw new Error("native read failed"); };

        assert.equal(await engine.speak("text", {
            voiceURI: "voice:en",
        }), false);
        assert.deepEqual(await discovery, []);
        assert.equal(timers.size, 0);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["voices-load-failed"]);
        advance(5000);
        assert.equal(errors.length, 1);
    },
);
