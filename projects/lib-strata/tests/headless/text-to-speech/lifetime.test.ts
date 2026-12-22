import assert from "node:assert/strict";
import { test } from "node:test";
import { createTextToSpeech } from "workspace-packages/ui-engines/text-to-speech";
import { createFixture, createHost } from "./helpers.ts";

for (const action of ["speak", "destroy"]) {
    test(
        `${action} cleans owned native work in the original window after anchor adoption`,
        async function (t) {
            const { engine, element, calls, synthesis, window, errors } = createFixture(t);
            const first = engine.speak("first");
            const second = engine.speak("second");

            engine.pause();

            const successor = createHost();

            element.ownerDocument = successor.document;

            if (action === "speak") {
                assert.equal(await engine.speak("rejected"), false);
            } else {
                engine.destroy();
            }

            assert.deepEqual(await Promise.all([first, second]), [false, false]);
            assert.deepEqual(calls
                .slice(-2)
                .map(function (call) { return (call.method); }), ["cancel", "resume"]);
            assert.equal(synthesis.listenerCount(), 0);
            assert.equal(window.listenerCount(), 0);
            assert.deepEqual(successor.calls, []);
            assert.equal(engine.getState().supported, false);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), action === "speak" ? ["speech-unavailable"] : []);

            const count = calls.length;

            assert.equal(await engine.speak("again"), false);
            assert.deepEqual(await engine.loadVoices(), []);
            assert.equal(calls.length, count);
        },
    );
}

test(
    "does not call native cleanup or successor APIs after original-window navigation",
    async function (t) {
        const { engine, window, calls } = createFixture(t);
        const pending = engine.speak("first");

        engine.pause();

        window.document = {};

        Object.defineProperty(window, "speechSynthesis", {
            get() { throw new Error("Successor API accessed"); },
        });
        Object.defineProperty(window, "removeEventListener", {
            get() { throw new Error("Successor listener API accessed"); },
        });
        engine.destroy();
        assert.equal(await pending, false);
        assert.equal(calls.some(function (call) { return (call.method === "cancel" || call.method === "resume"); }), false);
    },
);
test(
    "rechecks the original realm between cancel and owned-pause release",
    async function (t) {
        const { engine, window, hooks, calls } = createFixture(t);
        const pending = engine.speak("first");

        engine.pause();

        hooks.cancel = function () { window.document = {}; };

        engine.destroy();
        assert.equal(await pending, false);
        assert.equal(calls.at(-1).method, "cancel");
        assert.equal(calls.some(function (call) { return (call.method === "resume"); }), false);
    },
);
test(
    "pagehide invalidates work and discovery once even when the original document stays current",
    async function (t) {
        const { engine, window, timers, errors, calls } = createFixture(t, createHost([]));
        const speech = engine.speak("first");
        const voices = engine.loadVoices();

        window.emit("pagehide", {
            persisted: true,
        });
        window.emit("pagehide", {
            persisted: true,
        });
        assert.equal(await speech, false);
        assert.deepEqual(await voices, []);
        assert.equal(timers.size, 0);
        assert.equal(calls.at(-1).method, "cancel");
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-unavailable"]);
        assert.equal(engine.getState().destroyed, false);
    },
);

for (const action of ["destroy", "pagehide"]) {
    test(
        `${action} settles owned work without resuming paused speech when cancellation fails`,
        async function (t) {
            const host = createHost([]);

            host.synthesis.cancel = function () {
                host.calls.push({
                    method: "cancel",
                });

                throw new Error("cancel failed before removing native work");
            };
            const { engine, synthesis, window, event, calls, utterances, timers, changes, errors } = createFixture(t, host);
            const first = engine.speak("first");
            const queued = engine.speak("queued");
            const voices = engine.loadVoices();

            event("start");
            engine.pause();

            const changeCount = changes.length;

            if (action === "destroy") {
                engine.destroy();
            } else {
                window.emit("pagehide", {
                    persisted: true,
                });
            }

            assert.deepEqual(await Promise.all([first, queued, voices]), [
                false,
                false,
                [],
            ]);
            assert.deepEqual(calls
                .slice(-2)
                .map(function (call) { return (call.method); }), ["pause", "cancel"]);
            assert.equal(synthesis.speaking, true);
            assert.equal(synthesis.paused, true);
            assert.equal(utterances[0].listenerCount(), 0);
            assert.equal(synthesis.listenerCount(), 0);
            assert.equal(window.listenerCount(), 0);
            assert.equal(timers.size, 0);
            assert.deepEqual(engine.getState(), {
                config: engine.getState().config,
                supported: false,
                voicesStatus: "unsupported",
                voices: [],
                active: null,
                queued: [],
                speaking: false,
                paused: false,
                boundary: null,
                destroyed: action === "destroy",
            });
            assert.deepEqual(errors.map(function (error) { return (error.id); }), action === "destroy" ? [] : ["speech-unavailable"]);
            assert.equal(changes.length, changeCount + (action === "destroy" ? 0 : 1));

            const callCount = calls.length;

            assert.equal(engine.resume(), false);
            assert.equal(engine.stop(), false);
            assert.equal(await engine.speak("after teardown"), false);
            engine.destroy();
            assert.equal(calls.length, callCount);
        },
    );
}

test(
    "rechecks anchor ownership after caller-controlled option getters",
    async function (t) {
        const { engine, element, calls } = createFixture(t);
        const pending = engine.speak("first");
        const successor = createHost();
        const result = engine.speak("replacement", {
            get interrupt() {
                element.ownerDocument = successor.document;
                return true;
            },
        });

        assert.equal(await result, false);
        assert.equal(await pending, false);
        assert.equal(calls.filter(function (call) { return (call.method === "speak"); }).length, 1);
        assert.equal(calls.at(-1).method, "cancel");
        assert.deepEqual(successor.calls, []);
    },
);
test(
    "captures the original document before evaluating initial configuration getters",
    function (t) {
        const original = createHost();
        const successor = createHost();
        const errors = [];
        const engine = createTextToSpeech({
            element: original.element,
            config: {
                speech: {
                    get rate() {
                        original.element.ownerDocument = successor.document;
                        return 1;
                    },
                },
                events: {
                    onError: function (error) { return (errors.push(error)); },
                },
            },
        });

        t.after(function () { return (engine.destroy()); });
        assert.equal(engine.getState().supported, false);
        assert.deepEqual(original.calls, []);
        assert.deepEqual(successor.calls, []);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-unavailable"]);
    },
);
test(
    "captures the original document before reading the configuration container and reads each options getter once",
    async function (t) {
        const original = createHost();
        const successor = createHost();
        const errors = [];
        const reads = {
            element: 0,
            config: 0,
            rate: 0,
            successorNative: 0,
        };

        Object.defineProperty(successor.window, "speechSynthesis", {
            get() {
                reads.successorNative++;
                return successor.synthesis;
            },
        });

        const engine = createTextToSpeech({
            get element() {
                reads.element++;
                return original.element;
            },

            get config() {
                reads.config++;
                original.element.ownerDocument = successor.document;
                return {
                    speech: {
                        get rate() {
                            reads.rate++;
                            return 1;
                        },
                    },
                    events: {
                        onError: function (error) { return (errors.push(error)); },
                    },
                };
            },
        });

        t.after(function () { return (engine.destroy()); });
        assert.deepEqual(reads, {
            element: 1,
            config: 1,
            rate: 1,
            successorNative: 0,
        });
        assert.equal(engine.getState().supported, false);
        assert.equal(await engine.speak("after adoption"), false);
        assert.deepEqual(await engine.loadVoices(), []);
        assert.deepEqual(original.calls, []);
        assert.deepEqual(successor.calls, []);
        assert.equal(successor.synthesis.listenerCount(), 0);
        assert.equal(successor.window.listenerCount(), 0);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-unavailable"]);
    },
);
test(
    "does not adopt late native utterances created during reentrant destruction",
    async function (t) {
        const { engine, hooks, utterances, calls } = createFixture(t);

        hooks.construct = function () { return (engine.destroy()); };

        assert.equal(await engine.speak("text"), false);
        assert.equal(utterances.length, 1);
        assert.equal(utterances[0].listenerCount(), 0);
        assert.equal(calls.some(function (call) { return (call.method === "speak"); }), false);
    },
);
test(
    "removes listeners installed after reentrant teardown during native registration",
    async function (t) {
        const { engine, hooks, utterances, calls } = createFixture(t);

        hooks.construct = function (utterance) {
            const add = utterance.addEventListener;

            utterance.addEventListener = function (name, listener) {
                engine.destroy();
                add.call(this, name, listener);
            };
        };

        assert.equal(await engine.speak("text"), false);
        assert.equal(utterances[0].listenerCount(), 0);
        assert.equal(calls.some(function (call) { return (call.method === "speak"); }), false);
    },
);
test(
    "rolls back partial native listener registration after a thrown add",
    async function (t) {
        const { engine, hooks, utterances, errors } = createFixture(t);

        hooks.construct = function (utterance) {
            const add = utterance.addEventListener;

            utterance.addEventListener = function (name, listener) {
                add.call(this, name, listener);

                if (name === "end") {
                    throw new Error("registration failure");
                }
            };
        };

        assert.equal(await engine.speak("text"), false);
        assert.equal(utterances[0].listenerCount(), 0);
        assert.equal(errors[0].id, "speech-failed");
    },
);
test(
    "destroy clears callbacks and makes every later action inert without inspecting inputs or native getters",
    async function (t) {
        const { engine, window, hooks, changes, errors, timers, utterances } = createFixture(t, createHost([]));
        const first = engine.speak("text");
        const second = engine.speak("queued");

        engine.pause();

        hooks.cancel = function () { throw new Error("cancel failed"); };
        hooks.resume = function () { throw new Error("resume failed"); };

        engine.destroy();

        const terminal = engine.getState();
        const badInput = new Proxy({}, {
            get() { throw new Error("Input read after teardown"); },

            ownKeys() { throw new Error("Input read after teardown"); },
        });

        Object.defineProperty(window, "document", {
            get() { throw new Error("Host read after teardown"); },
        });

        engine.config.events.onChange = function () { throw new Error("revived callback"); };
        engine.config.speech.rate = badInput;

        engine.destroy();
        assert.deepEqual(await Promise.all([first, second]), [false, false]);
        assert.equal(await engine.speak(badInput, badInput), false);
        assert.deepEqual(await engine.loadVoices(), []);
        assert.deepEqual(engine.getVoices(), []);
        assert.equal(engine.pause(), false);
        assert.equal(engine.resume(), false);
        assert.equal(engine.stop(), false);
        engine.subscribe(null)();
        assert.equal(engine.config.events.onChange, undefined);
        assert.equal(engine.config.events.onBoundary, undefined);
        assert.equal(engine.config.events.onError, undefined);
        assert.equal(timers.size, 0);
        assert.equal(utterances.every(function (utterance) { return (utterance.listenerCount() === 0); }), true);
        assert.deepEqual(engine.getState(), {
            config: engine.getState().config,
            supported: false,
            voicesStatus: "unsupported",
            voices: [],
            active: null,
            queued: [],
            speaking: false,
            paused: false,
            boundary: null,
            destroyed: true,
        });
        assert.deepEqual(engine.getState(), terminal);
        assert.deepEqual(errors, []);
        assert.equal(changes.at(-1).destroyed, false);
    },
);
test(
    "delivers the initial unsupported snapshot after native listener setup rolls back",
    function (t) {
        const host = createHost();
        const add = host.synthesis.addEventListener;

        host.synthesis.addEventListener = function (name, listener) {
            add.call(this, name, listener);

            throw new Error("setup failed");
        };
        const { engine, changes, errors } = createFixture(t, host);

        assert.equal(host.synthesis.listenerCount(), 0);
        assert.equal(host.window.listenerCount(), 0);
        assert.equal(changes.length, 1);
        assert.equal(changes[0].supported, false);
        assert.equal(engine.getState().voicesStatus, "unsupported");
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["speech-unavailable"]);
    },
);
