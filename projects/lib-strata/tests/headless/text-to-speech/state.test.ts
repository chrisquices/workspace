import { configAt, setConfigPath, getConfigPath } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTextToSpeech } from "workspace-packages/ui-engines/text-to-speech";
import { createFixture, createHost } from "./helpers.ts";

test(
    "validates the options shape and configuration ranges without coercion",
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
            assert.throws(function () { return (createTextToSpeech(options)); }, TypeError);
        }

        for (const [key, value] of [
            ["voice.uri", " "],
            ["voice.uri", false],
            ["voice.lang", "en US"],
            ["speech.rate", Infinity],
            ["speech.rate", 0],
            ["speech.pitch", 3],
            ["speech.volume", -1],
            ["voice.loadTimeoutMs", 0],
            ["voice.loadTimeoutMs", 2147483648],
            ["voice.loadTimeoutMs", 1.5],
            ["events.onChange", null],
            ["events.onBoundary", false],
            ["events.onError", 1],
        ]) {
            assert.throws(
                function () {
                    return (createTextToSpeech({
                        element: element,
                        config: configAt(key, value),
                    }));
                },
                new RegExp(`${key
                    .split(".")
                    .at(-1)} must be`),
            );
        }
    },
);
test(
    "deduplicates subscriber identity and changes while isolating every nested snapshot",
    async function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const { engine, event, changes } = createFixture(t);
        const received = [];

        function mutate(state) {
            state.voices[0].name = "mutated";

            if (state.active) {
                state.active.text = "mutated";
            }

            if (state.queued[0]) {
                state.queued[0].text = "mutated";
            }

            if (state.boundary) {
                state.boundary.charIndex = 99;
            }

            throw new Error("Consumer failed");
        }

        const unsubscribe = engine.subscribe(mutate);

        assert.equal(engine.subscribe(mutate), unsubscribe);
        engine.subscribe(function (state) { return (received.push(state)); });
        assert.deepEqual(received, []);

        const first = engine.speak("first");
        const second = engine.speak("second");

        event("start");

        const before = changes.length;

        event("start");
        assert.equal(changes.length, before);
        event("boundary", {
            charIndex: 0,
            charLength: 5,
            elapsedTime: 0,
            name: "word",
        });
        assert.equal(received.at(-1).voices[0].name, "English");
        assert.equal(received.at(-1).active.text, "first");
        assert.equal(received.at(-1).queued[0].text, "second");
        assert.equal(received.at(-1).boundary.charIndex, 0);

        changes.at(-1).active.text = "outside mutation";

        assert.equal(engine.getState().active.text, "first");

        const count = logged.mock.callCount();

        unsubscribe();

        const later = engine.subscribe(mutate);

        unsubscribe();
        event("end");
        assert.ok(logged.mock.callCount() > count);
        later();
        later();
        engine.stop();
        assert.deepEqual(await Promise.all([first, second]), [true, false]);
        assert.throws(function () { return (engine.subscribe(null)); }, TypeError);
    },
);
test(
    "reports only valid native UTF-16 boundaries and keeps unknown length distinct from timing zero",
    async function (t) {
        const { engine, event, changes, boundaries } = createFixture(t);
        const pending = engine.speak("A😀B");

        for (const charIndex of [-1, 5, 1.5, Infinity, NaN, "0"])
            event("boundary", {
                charIndex: charIndex,
            });

        assert.deepEqual(boundaries, []);
        event("boundary", {
            charIndex: 0,
            charLength: 0,
            elapsedTime: 0,
            name: "word",
        });
        assert.deepEqual(boundaries[0], {
            id: "1",
            charIndex: 0,
            charLength: null,
            elapsedTime: 0,
            name: "word",
        });

        const count = changes.length;

        event("boundary", {
            charIndex: 0,
            charLength: 0,
            elapsedTime: 0,
            name: "word",
        });
        assert.equal(changes.length, count);
        event("boundary", {
            charIndex: 1,
            charLength: 2,
            elapsedTime: 0.2,
            name: "word",
        });
        assert.equal(engine.getState().boundary.charLength, 2);

        boundaries.at(-1).charLength = 100;

        assert.equal(engine.getState().boundary.charLength, 2);
        event("boundary", {
            charIndex: 4,
            charLength: 2,
            elapsedTime: Infinity,
        });
        assert.deepEqual(engine.getState().boundary, {
            id: "1",
            charIndex: 4,
            charLength: null,
            elapsedTime: null,
            name: "",
        });
        engine.stop();
        assert.equal(await pending, false);
        assert.equal(engine.getState().boundary, null);
    },
);
test(
    "suppresses a boundary callback if its change callback replaces the active request",
    async function (t) {
        const { engine, event, boundaries } = createFixture(t);
        const pending = engine.speak("first");
        let replacement;

        engine.config.events.onChange = function (state) {
            if (state.boundary) {
                replacement = engine.speak("replacement", {
                    interrupt: true,
                });
            }
        };

        event("boundary", {
            charIndex: 0,
        });
        assert.equal(await pending, false);
        assert.deepEqual(boundaries, []);
        assert.equal(engine.getState().active.text, "replacement");
        engine.stop();
        assert.equal(await replacement, false);
    },
);
test(
    "uses replacement callbacks for existing requests without replaying unchanged state",
    async function (t) {
        const { engine, event, changes, errors, boundaries } = createFixture(t);
        const pending = engine.speak("first");
        const nextChanges = [];
        const nextErrors = [];
        const nextBoundaries = [];

        engine.config.events.onChange = function (state) { return (nextChanges.push(state)); };
        engine.config.events.onError = function (error) { return (nextErrors.push(error)); };
        engine.config.events.onBoundary = function (boundary) { return (nextBoundaries.push(boundary)); };

        assert.deepEqual(nextChanges, []);
        event("boundary", {
            charIndex: 0,
        });
        event("error", {
            error: "future-native-code",
        });
        assert.equal(await pending, false);
        assert.equal(changes.length, 2);
        assert.deepEqual(errors, []);
        assert.deepEqual(boundaries, []);
        assert.equal(nextChanges.length, 2);
        assert.equal(nextBoundaries.length, 1);
        assert.deepEqual(nextErrors[0].metadata, {
            requestId: "1",
            nativeCode: "future-native-code",
        });
    },
);
test(
    "rejects malformed reactive updates atomically and accepts optional callback removal",
    function (t) {
        const { engine, changes } = createFixture(t);

        for (const key of ["voice.uri", "voice.lang", "speech.rate", "speech.pitch", "speech.volume", "voice.loadTimeoutMs"]) {
            const previous = getConfigPath(engine.config, key);

            setConfigPath(engine.config, key, undefined);
            assert.equal(getConfigPath(engine.config, key), previous);
        }

        for (const key of ["events.onChange", "events.onBoundary", "events.onError"]) {
            const previous = getConfigPath(engine.config, key);

            assert.throws(function () { setConfigPath(engine.config, key, null); }, new RegExp(`${key
                .split(".")
                .at(-1)} must be`));
            assert.equal(getConfigPath(engine.config, key), previous);
            setConfigPath(engine.config, key, undefined);
            assert.equal(getConfigPath(engine.config, key), undefined);
        }

        assert.equal(changes.length, 1);
    },
);
test(
    "does not impose a universal text limit or invent completion and progress timers",
    async function (t) {
        const { engine, utterances, timers, boundaries } = createFixture(t);
        const text = `  ${"😀".repeat(3000)}  `;
        const pending = engine.speak(text);

        assert.equal(utterances[0].text, text);
        assert.equal(timers.size, 0);
        assert.deepEqual(boundaries, []);
        engine.stop();
        assert.equal(await pending, false);
    },
);
test(
    "contains throwing error and boundary consumers without stranding request settlement",
    async function (t) {
        const logged = t.mock.method(console, "error", function () { });
        const { engine, event } = createFixture(t, createHost(), {
            events: {
                onError: function () { throw new Error("error callback"); },

                onBoundary: function () { throw new Error("boundary callback"); },
            },
        });
        const pending = engine.speak("text");

        event("boundary", {
            charIndex: 0,
        });
        event("error", {
            error: "synthesis-failed",
        });
        assert.equal(await pending, false);
        assert.equal(engine.getState().active, null);
        assert.equal(logged.mock.callCount(), 2);
    },
);
