import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost, voice } from "./helpers.ts";

test(
    "submits immediately before change callbacks and owns only one native utterance at a time",
    async function (t) {
        const host = createHost();
        const observations = [];
        const { engine } = createFixture(t, host, {
            events: {
                onChange: function (state) {
                    return (observations.push({
                        state: state,
                        submitted: host.calls.filter(function (call) { return (call.method === "speak"); }).length,
                    }));
                },
            },
        });
        const first = engine.speak(" first ");
        const second = engine.speak("second");

        assert.equal(host.utterances.length, 1);
        assert.equal(host.utterances[0].text, " first ");
        assert.equal(observations[1].submitted, 1);
        assert.equal(engine.getState().speaking, false);
        assert.equal(engine.getState().queued[0].text, "second");
        host.event("start");
        assert.equal(engine.getState().speaking, true);
        host.event("end");
        assert.equal(await first, true);
        assert.equal(host.utterances.length, 2);
        assert.equal(host.utterances[1].text, "second");
        host.event("end");
        assert.equal(await second, true);
        assert.equal(engine.getState().active, null);
        assert.equal(host.utterances.every(function (utterance) { return (utterance.listenerCount() === 0); }), true);
    },
);
test(
    "captures settings once per admission and applies current settings only to later requests",
    async function (t) {
        const { engine, utterances, event } = createFixture(t);
        const first = engine.speak("first");
        let reads = 0;
        const options = {
            get rate() {
                reads++;
                return 2;
            },

            pitch: 0.5,
            volume: 0,
            lang: null,
        };
        const second = engine.speak("second", options);

        engine.config.speech.rate = 3;
        options.pitch = 1.5;

        event("end");
        assert.equal(await first, true);
        assert.equal(reads, 1);
        assert.equal(utterances[1].rate, 2);
        assert.equal(utterances[1].pitch, 0.5);
        assert.equal(utterances[1].volume, 0);
        event("end");
        assert.equal(await second, true);

        const third = engine.speak("third");

        assert.equal(utterances[2].rate, 3);
        engine.stop();
        assert.equal(await third, false);
    },
);
test(
    "rejects malformed admissions synchronously without interrupting owned work",
    async function (t) {
        const { engine, calls } = createFixture(t);
        const current = engine.speak("current");

        for (const text of ["", " \n ", null, 3])
            assert.throws(
                function () {
                    return (engine.speak(text, {
                        interrupt: true,
                    }));
                },
                TypeError,
            );

        for (const options of [
            null,
            [],
            {
                unknown: true,
            },
            {
                interrupt: 1,
            },
            {
                rate: "1",
            },
            {
                rate: NaN,
            },
            {
                rate: 0.09,
            },
            {
                rate: 11,
            },
            {
                pitch: -1,
            },
            {
                volume: 2,
            },
            {
                voiceURI: "",
            },
            {
                lang: "en US",
            },
            {
                [Symbol()]: 1,
            },
        ]) {
            assert.throws(function () { return (engine.speak("next", options)); }, TypeError);
        }

        assert.equal(calls.some(function (call) { return (call.method === "cancel"); }), false);
        assert.equal(engine.getState().active?.text, "current");
        engine.stop();
        assert.equal(await current, false);
    },
);
test(
    "validates live malformed input even when native synthesis is unsupported",
    function (t) {
        const host = createHost();

        host.window.SpeechSynthesisUtterance = undefined;
        const { engine } = createFixture(t, host);

        assert.throws(function () { return (engine.speak("")); }, TypeError);
        assert.throws(
            function () {
                return (engine.speak("text", {
                    rate: false,
                }));
            },
            TypeError,
        );
    },
);
test(
    "resolves explicit URI and language without fallback and rechecks the catalog at dispatch",
    async function (t) {
        const host = createHost([
            voice(),
            voice({
                voiceURI: "voice:es",
                lang: "es-PY",
                default: false,
            }),
        ]);
        const { engine, errors, utterances, event, synthesis } = createFixture(t, host);
        const first = engine.speak("hello", {
            voiceURI: "voice:en",
            lang: "EN-us",
        });

        assert.equal(utterances[0].voice, synthesis.voices[0]);
        assert.equal(utterances[0].lang, "EN-us");

        const second = engine.speak("hola", {
            voiceURI: "voice:es",
        });

        assert.equal(await engine.speak("missing", {
            voiceURI: "missing",
            interrupt: true,
        }), false);
        assert.equal(await engine.speak("mismatch", {
            voiceURI: "voice:en",
            lang: "es-PY",
            interrupt: true,
        }), false);

        synthesis.voices = [voice()];

        event("end");
        assert.equal(await first, true);
        assert.equal(await second, false);
        assert.equal(utterances.length, 1);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-voice-unavailable", "speech-language-mismatch", "speech-voice-unavailable"]);
    },
);
test(
    "inherits explicit voice language and rejects duplicate URIs",
    async function (t) {
        const { engine, synthesis, utterances, event } = createFixture(t);
        const current = engine.speak("hello", {
            voiceURI: "voice:en",
        });

        assert.equal(utterances[0].lang, "en-US");
        event("end");
        assert.equal(await current, true);

        synthesis.voices = [
            voice(),
            voice({
                name: "Duplicate",
            }),
        ];

        assert.equal(await engine.speak("ambiguous", {
            voiceURI: "voice:en",
        }), false);
        assert.equal(utterances.length, 1);
    },
);
test(
    "rejects foreign speaking, pending, or paused synthesis without touching controls",
    async function (t) {
        for (const property of ["speaking", "pending", "paused"]) {
            const { engine, synthesis, calls, errors } = createFixture(t);

            synthesis[property] = true;

            assert.equal(await engine.speak("owned"), false);
            assert.deepEqual(calls.map(function (call) { return (call.method); }), ["getVoices"]);
            assert.equal(errors[0].id, "speech-busy");
            assert.equal(engine.getState().active, null);
        }
    },
);
test(
    "fails the whole pending owned batch if foreign work takes the next native slot",
    async function (t) {
        const { engine, synthesis, event, utterances, errors } = createFixture(t);
        const first = engine.speak("first");
        const second = engine.speak("second");
        const third = engine.speak("third");

        engine.subscribe(function (state) {
            if (!state.active && state.queued.length) {
                synthesis.pending = true;
            }
        });
        event("end");
        assert.deepEqual(await Promise.all([first, second, third]), [true, false, false]);
        assert.equal(utterances.length, 1);
        assert.equal(errors[0].id, "speech-busy");
    },
);
test(
    "commits native failure before reporting and permits reentrant replacement",
    async function (t) {
        const { engine, errors, event, utterances } = createFixture(t);
        const first = engine.speak("private text");
        const queued = engine.speak("queued");
        let replacement;

        engine.config.events.onError = function (error) {
            errors.push(error);
            assert.equal(engine.getState().active, null);

            replacement = engine.speak("replacement", {
                interrupt: true,
            });
        };

        event("error", {
            error: "not-allowed",
            privateData: "secret",
        });
        assert.equal(await first, false);
        assert.equal(await queued, false);
        assert.equal(utterances.at(-1).text, "replacement");
        assert.deepEqual(errors[0].metadata, {
            requestId: "1",
            nativeCode: "not-allowed",
        });
        assert.equal(JSON
            .stringify(errors)
            .includes("private text"), false);
        event("end");
        assert.equal(await replacement, true);
    },
);
test(
    "handles synchronous native terminal events and thrown submissions without leaking listeners",
    async function (t) {
        const host = createHost();
        const { engine, utterances, hooks, event, errors } = createFixture(t, host);

        hooks.speak = function () { return (event("end")); };

        assert.equal(await engine.speak("synchronous"), true);

        hooks.speak = function () {
            host.synthesis.pending = false;
            throw new Error("private text");
        };

        assert.equal(await engine.speak("throws"), false);
        assert.equal(errors[0].id, "speech-failed");
        assert.equal(utterances.every(function (utterance) { return (utterance.listenerCount() === 0); }), true);
    },
);
test(
    "drains many synchronous queued completions without recursive stack growth",
    async function (t) {
        const { engine, hooks, event, utterances } = createFixture(t, createHost(), {
            events: {
                onChange: function () { },
            },
        });
        const first = engine.speak("first");
        const waiting = Array.from({
            length: 2500,
        }, function (_, index) { return (engine.speak(String(index))); });

        hooks.speak = function () { return (event("end")); };

        event("end");
        assert.equal(await first, true);
        assert.equal((await Promise.all(waiting)).every(Boolean), true);
        assert.equal(utterances.length, 2501);
    },
);
test(
    "rechecks native contention after utterance setup and releases the undispatched native handle",
    async function (t) {
        const { engine, synthesis, hooks, calls, utterances, errors } = createFixture(t);

        hooks.construct = function () { synthesis.pending = true; };

        assert.equal(await engine.speak("text"), false);
        assert.equal(utterances[0].listenerCount(), 0);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["getVoices"]);
        assert.equal(errors[0].id, "speech-busy");
    },
);
