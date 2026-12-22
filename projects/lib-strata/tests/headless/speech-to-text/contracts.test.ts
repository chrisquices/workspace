import { configAt, setConfigPath, getConfigPath } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpeechToText } from "workspace-packages/ui-engines/speech-to-text";
import { createFixture, createHost, result } from "./helpers.ts";

const initialState = {
    config: {
        recognition: {
            lang: null,
            continuous: {
                enabled: false,
            },
            interimResults: {
                enabled: true,
            },
            maxAlternatives: 1,
        },
    },
    supported: true,
    status: "idle",
    session: null,
    audioActive: false,
    speechActive: false,
    results: [],
    finalTranscript: "",
    interimTranscript: "",
    transcript: "",
    destroyed: false,
};

test(
    "constructs with one complete initial snapshot and no native microphone work",
    function (t) {
        const { engine, changes, calls, element } = createFixture(t);

        assert.deepEqual(changes, [initialState]);
        assert.deepEqual(engine.getState(), initialState);
        assert.deepEqual(calls, []);
        assert.equal(element.isConnected, false);
        assert.deepEqual([engine.config.recognition.lang, engine.config.recognition.continuous.enabled, engine.config.recognition.interimResults.enabled, engine.config.recognition.maxAlternatives], [null, false, true, 1]);
    },
);

for (const [field, values] of Object.entries({
    'recognition.lang': [
        "",
        " ",
        "en US",
        3,
        {},
        false,
    ],
    'recognition.continuous.enabled': [
        null,
        1,
        "true",
        {},
    ],
    'recognition.interimResults.enabled': [
        null,
        0,
        "false",
        {},
    ],
    'recognition.maxAlternatives': [
        null,
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        4294967296,
        "1",
        {},
    ],
    'events.onChange': [
        null,
        1,
        {},
    ],
    'events.onError': [
        null,
        false,
        {},
    ],
})) {
    for (const [index, value] of values.entries()) {
        test(
            `rejects malformed ${field} value ${index + 1} before native setup`,
            function () {
                const host = createHost();
                let accessed = 0;

                Object.defineProperty(host.window, "SpeechRecognition", {
                    get() {
                        accessed++;
                        throw new Error("Native lookup");
                    },
                });
                assert.throws(
                    function () {
                        return (createSpeechToText({
                            element: host.element,
                            config: configAt(field, value),
                        }));
                    },
                    new RegExp(`${field} must be`),
                );
                assert.equal(accessed, 0);
                assert.deepEqual(host.calls, []);
            },
        );
    }
}

for (const [name, options] of [
    ["missing options", undefined],
    ["null options", null],
    [
        "array options",
        [],
    ],
    [
        "missing element",
        {
            config: {},
        },
    ],
    [
        "non-element",
        {
            element: {
                nodeType: 9,
            },
            config: {},
        },
    ],
    [
        "missing window",
        {
            element: {
                nodeType: 1,
                ownerDocument: {},
            },
            config: {},
        },
    ],
    [
        "missing config",
        {
            element: createHost().element,
        },
    ],
    [
        "null config",
        {
            element: createHost().element,
            config: null,
        },
    ],
    [
        "array config",
        {
            element: createHost().element,
            config: [],
        },
    ],
]) {
    test(
        `rejects ${name} with a clear immediate type error`,
        function () {
            assert.throws(function () { return (createSpeechToText(options)); }, TypeError);
        },
    );
}

test(
    "captures all options and configuration getters once before their source containers change",
    function (t) {
        const host = createHost();
        const reads = {
            element: 0,
            config: 0,
            lang: 0,
            continuous: 0,
            interimResults: 0,
            maxAlternatives: 0,
            onChange: 0,
            onError: 0,
        };
        const changes = [];
        const values = {
            lang: "pt-BR",
            continuous: true,
            interimResults: false,
            maxAlternatives: 4294967295,

            onChange: function (state) { return (changes.push(state)); },

            onError: undefined,
        };
        const config = {
            recognition: {
                lang: undefined,
                continuous: {
                    enabled: undefined,
                },
                interimResults: {
                    enabled: undefined,
                },
                maxAlternatives: undefined,
            },
            events: {
                onChange: undefined,
                onError: undefined,
            },
        };

        for (const [parent, property, key] of [
            [config.recognition, "lang", "lang"],
            [config.recognition.continuous, "enabled", "continuous"],
            [config.recognition.interimResults, "enabled", "interimResults"],
            [config.recognition, "maxAlternatives", "maxAlternatives"],
            [config.events, "onChange", "onChange"],
            [config.events, "onError", "onError"],
        ]) Object.defineProperty(parent, property, {
            get() {
                reads[key]++;
                return values[key];
            },
        });

        const engine = createSpeechToText({
            get element() {
                reads.element++;
                return host.element;
            },

            get config() {
                reads.config++;
                return config;
            },
        });

        t.after(function () { return (engine.destroy()); });

        values.lang = "fr";

        assert.equal(engine.start(), true);
        assert.deepEqual(reads, {
            element: 1,
            config: 1,
            lang: 1,
            continuous: 1,
            interimResults: 1,
            maxAlternatives: 1,
            onChange: 1,
            onError: 1,
        });
        assert.deepEqual(engine.getState().session, {
            lang: "pt-BR",
            continuous: true,
            interimResults: false,
            maxAlternatives: 4294967295,
        });
        assert.equal(host.recognizers[0].lang, "pt-BR");
        assert.equal(changes.length, 2);
    },
);

for (const getter of ["config", "lang"]) {
    test(
        `preserves the original realm when the initial ${getter} getter adopts the anchor`,
        function (t) {
            const original = createHost();
            const successor = createHost();
            const errors = [];
            let successorReads = 0;

            Object.defineProperty(successor.window, "SpeechRecognition", {
                get() {
                    successorReads++;
                    throw new Error("Successor API");
                },
            });

            const config = {
                recognition: {},
                events: {
                    onError: function (error) { return (errors.push(error)); },
                },
            };

            if (getter === "lang") {
                Object.defineProperty(config.recognition, "lang", {
                    enumerable: true,

                    get() {
                        original.element.ownerDocument = successor.document;
                        return null;
                    },
                });
            }

            const engine = createSpeechToText({
                element: original.element,

                get config() {
                    if (getter === "config") {
                        original.element.ownerDocument = successor.document;
                    }

                    return config;
                },
            });

            t.after(function () { return (engine.destroy()); });
            assert.equal(engine.start(), false);
            assert.equal(engine.getState().supported, false);
            assert.equal(successorReads, 0);
            assert.deepEqual(original.calls, []);
            assert.deepEqual(successor.calls, []);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
        },
    );
}

test(
    "uses the prefixed constructor only when standard recognition is absent",
    function (t) {
        const host = createHost();

        host.window.webkitSpeechRecognition = host.window.SpeechRecognition;
        host.window.SpeechRecognition = undefined;
        const { engine, recognizers } = createFixture(t, host);

        assert.equal(engine.start(), true);
        assert.equal(recognizers.length, 1);
        assert.equal(recognizers[0].lang, "");
    },
);
test(
    "prefers standard recognition without reading the prefixed dependency",
    function (t) {
        const host = createHost();

        Object.defineProperty(host.window, "webkitSpeechRecognition", {
            get() { throw new Error("Should not read fallback"); },
        });

        const { engine } = createFixture(t, host);

        assert.equal(engine.start(), true);
    },
);
test(
    "keeps unsupported construction inert and reports only an explicit failed start",
    function (t) {
        const host = createHost();

        host.window.SpeechRecognition = undefined;
        const { engine, calls, changes, errors } = createFixture(t, host);

        assert.equal(changes[0].supported, false);
        assert.deepEqual(errors, []);
        assert.equal(engine.start(), false);
        assert.equal(engine.stop(), false);
        assert.equal(engine.abort(), false);
        assert.deepEqual(calls, []);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
    },
);
test(
    "rejects invalid reactive updates atomically and makes settings apply to the next session",
    function (t) {
        const { engine, recognizers, event, changes } = createFixture(t);

        engine.start();

        const session = engine.getState().session;

        for (const key of ["recognition.lang", "recognition.continuous.enabled", "recognition.interimResults.enabled", "recognition.maxAlternatives"]) {
            const previous = getConfigPath(engine.config, key);

            setConfigPath(engine.config, key, undefined);
            assert.equal(getConfigPath(engine.config, key), previous);
        }

        for (const key of ["events.onChange", "events.onError"]) {
            const previous = getConfigPath(engine.config, key);

            assert.throws(function () { setConfigPath(engine.config, key, null); }, new RegExp(`${key
                .split(".")
                .at(-1)} must be`));
            assert.equal(getConfigPath(engine.config, key), previous);
        }

        const count = changes.length;

        engine.config.recognition.lang = "zh-Hant";
        engine.config.recognition.continuous.enabled = true;
        engine.config.recognition.interimResults.enabled = false;
        engine.config.recognition.maxAlternatives = 3;

        assert.equal(changes.length, count + 4);
        assert.deepEqual(engine.getState().session, session);
        assert.equal(recognizers[0].lang, "");
        event("end");
        engine.start();
        assert.deepEqual(engine.getState().session, {
            lang: "zh-Hant",
            continuous: true,
            interimResults: false,
            maxAlternatives: 3,
        });
        assert.equal(recognizers[1].lang, "zh-Hant");
    },
);
test(
    "submits start synchronously before any consumer callout and suppresses busy native access",
    function (t) {
        const { engine, hooks, event, calls, recognizers } = createFixture(t);
        const order = [];

        hooks.start = function (native) {
            order.push("native");
            native.emit("start");
        };
        engine.config.events.onChange = function (state) { return (order.push(state.status)); };

        assert.equal(engine.start(), true);
        assert.deepEqual(order, ["native", "listening"]);
        Object.defineProperty(recognizers[0], "start", {
            get() { throw new Error("Busy native getter"); },
        });
        assert.equal(engine.start(), false);
        event("audiostart");
        event("speechstart");
        assert.equal(engine.getState().audioActive, true);
        assert.equal(engine.getState().speechActive, true);
        event("speechend");
        event("audioend");
        assert.equal(engine.getState().audioActive, false);
        assert.equal(engine.getState().speechActive, false);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start"]);
    },
);
test(
    "retains stop intent across a late start and accepts final results until native end",
    function (t) {
        const { engine, event, recognizers, calls } = createFixture(t);

        engine.start();
        assert.equal(engine.stop(), true);
        assert.equal(engine.stop(), false);
        assert.equal(engine.start(), false);
        event("start");
        assert.equal(engine.getState().status, "stopping");
        event("result", {
            resultIndex: 0,
            results: [result("done", true), result("temporary")],
        });
        event("end");
        assert.deepEqual(engine.getState(), {
            ...initialState,
            results: [
                {
                    index: 0,
                    isFinal: true,
                    alternatives: [
                        {
                            transcript: "done",
                            confidence: 0.8,
                        },
                    ],
                },
            ],
            finalTranscript: "done",
            transcript: "done",
        });
        assert.equal(recognizers[0].listenerCount(), 0);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start", "stop"]);
    },
);
test(
    "suppresses late results immediately after abort and waits indefinitely for terminal acknowledgement",
    function (t) {
        const { engine, event, calls, errors } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("keep ", true), result("discard")],
        });
        assert.equal(engine.abort(), true);
        assert.equal(engine.getState().transcript, "keep ");
        assert.equal(engine.getState().status, "aborting");
        assert.equal(engine.start(), false);
        assert.equal(engine.stop(), false);
        assert.equal(engine.abort(), false);
        event("start");
        event("result", {
            get resultIndex() { throw new Error("Cancelled result inspected"); },
        });
        assert.equal(engine.getState().status, "aborting");
        event("error", {
            error: "aborted",
        });
        assert.equal(engine.getState().status, "idle");
        assert.deepEqual(errors, []);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start", "abort"]);
    },
);
test(
    "rolls back a thrown stop so an explicit retry can retain the same owned recognizer",
    function (t) {
        const { engine, hooks, event, errors, recognizers } = createFixture(t);

        engine.start();
        event("start");

        hooks.stop = function () { throw new Error("Stop refused"); };

        assert.equal(engine.stop(), false);
        assert.equal(engine.getState().status, "listening");
        assert.equal(engine.start(), false);

        hooks.stop = undefined;

        assert.equal(engine.stop(), true);
        assert.equal(recognizers.length, 1);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-control-failed"]);
    },
);
test(
    "observes activity ending during abort without allowing late starts to revive it",
    function (t) {
        const { engine, event, changes } = createFixture(t);

        engine.start();
        event("start");
        event("audiostart");
        event("speechstart");
        engine.abort();
        assert.equal(engine.getState().audioActive, true);
        assert.equal(engine.getState().speechActive, true);
        event("speechend");
        assert.equal(engine.getState().speechActive, false);
        assert.equal(engine.getState().audioActive, true);
        event("audioend");
        assert.equal(engine.getState().audioActive, false);
        assert.equal(engine.getState().status, "aborting");
        assert.equal(engine.start(), false);

        const count = changes.length;

        event("audiostart");
        event("speechstart");
        event("audioend");
        event("speechend");
        assert.equal(engine.getState().audioActive, false);
        assert.equal(engine.getState().speechActive, false);
        assert.equal(changes.length, count);
    },
);
test(
    "does not overwrite a newer abort intent when native stop reenters abort and throws",
    function (t) {
        const { engine, hooks, event, calls } = createFixture(t);

        engine.start();

        hooks.stop = function () {
            assert.equal(engine.abort(), true);

            throw new Error("Stop failed later");
        };

        assert.equal(engine.stop(), false);
        assert.equal(engine.getState().status, "aborting");
        event("start");
        assert.equal(engine.getState().status, "aborting");
        assert.equal(engine.start(), false);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start", "stop", "abort"]);
    },
);
test(
    "keeps cancellation intent after a thrown abort and allows an explicit abort retry",
    function (t) {
        const { engine, hooks, event, errors, calls } = createFixture(t);

        engine.start();
        event("audiostart");
        event("speechstart");

        hooks.abort = function () { throw new Error("Abort refused"); };

        assert.equal(engine.abort(), false);
        assert.equal(engine.getState().status, "aborting");
        assert.equal(engine.start(), false);
        event("result", {
            resultIndex: 0,
            results: [result("ignored", true)],
        });
        assert.equal(engine.getState().transcript, "");
        event("speechend");
        event("audioend");
        assert.equal(engine.getState().speechActive, false);
        assert.equal(engine.getState().audioActive, false);
        assert.equal(engine.getState().status, "aborting");

        hooks.abort = function (native) { return (native.emit("end")); };

        assert.equal(engine.abort(), true);
        assert.equal(engine.getState().status, "idle");
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-control-failed"]);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start", "abort", "abort"]);
    },
);

for (const name of ["construct", "start getter", "registration getter"]) {
    test(
        `rejects nested start during the native ${name} without allocating another recognizer`,
        function (t) {
            const { engine, hooks, recognizers, calls } = createFixture(t);
            const nested = [];

            hooks.construct = function (native) {
                if (name === "construct") {
                    nested.push(engine.start());
                } else if (name === "start getter") {
                    const start = native.start;

                    Object.defineProperty(native, "start", {
                        get() {
                            nested.push(engine.start());

                            return start;
                        },
                    });
                } else {
                    const add = native.addEventListener;

                    Object.defineProperty(native, "addEventListener", {
                        get() {
                            nested.push(engine.start());

                            return add;
                        },
                    });
                }
            };

            assert.equal(engine.start(), true);
            assert.ok(nested.length > 0);
            assert.equal(nested.every(function (value) { return (value === false); }), true);
            assert.equal(recognizers.length, 1);
            assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start"]);
        },
    );
}

test(
    "keeps completed transcript through failed native setup and replaces it after the next accepted start",
    function (t) {
        const { engine, hooks, event, errors, recognizers } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("previous", true)],
        });
        event("end");

        hooks.start = function () { throw new Error("Start refused"); };

        assert.equal(engine.start(), false);
        assert.equal(engine.getState().transcript, "previous");
        assert.equal(engine.getState().status, "idle");
        assert.equal(recognizers[1].listenerCount(), 0);

        hooks.start = undefined;

        assert.equal(engine.start(), true);
        assert.equal(engine.getState().transcript, "");
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-start-failed"]);
    },
);

for (const terminal of ["end", "error"]) {
    test(
        `does not revive a session that emits synchronous ${terminal} inside native start`,
        function (t) {
            const { engine, hooks, recognizers, changes, errors } = createFixture(t);

            hooks.start = function (native) {
                native.emit("start");
                native.emit("result", {
                    resultIndex: 0,
                    results: [result("complete", true), result("unconfirmed")],
                });
                native.emit(terminal, {
                    error: "network",
                    message: "Unavailable",
                });
            };

            assert.equal(engine.start(), true);
            assert.equal(engine.getState().status, "idle");
            assert.equal(engine.getState().session, null);
            assert.equal(engine.getState().transcript, "complete");
            assert.equal(changes.length, 2);
            assert.equal(recognizers[0].listenerCount(), 0);
            assert.equal(errors.length, terminal === "error" ? 1 : 0);
        },
    );
}

test(
    "leaves nomatch pending and never automatically restarts after a terminal event",
    function (t) {
        const { engine, event, calls, errors } = createFixture(t, createHost(), {
            recognition: {
                continuous: {
                    enabled: true,
                },
            },
        });

        engine.start();
        event("start");
        event("nomatch");
        assert.equal(engine.getState().status, "listening");
        assert.equal(engine.getState().transcript, "");
        event("end");
        assert.equal(engine.getState().status, "idle");
        assert.deepEqual(errors, []);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start"]);
    },
);
test(
    "isolates recognizers across engine instances on the same host",
    function (t) {
        const host = createHost();
        const first = createFixture(t, host);
        const second = createFixture(t, host);

        first.engine.start();
        second.engine.start();
        first.engine.abort();
        assert.equal(second.engine.getState().status, "starting");
        assert.equal(host.calls.at(-1).native, host.recognizers[0]);
        host.event("result", {
            resultIndex: 0,
            results: [result("second", true)],
        }, host.recognizers[1]);
        assert.equal(second.engine.getState().transcript, "second");
        assert.equal(first.engine.getState().transcript, "");
    },
);
