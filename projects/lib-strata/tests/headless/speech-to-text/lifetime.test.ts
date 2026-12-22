import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, createHost, result } from "./helpers.ts";

for (const name of ["start", "stop", "abort", "reset"]) {
    test(
        `observes adoption on ${name}, aborts only original owned work, and emits one terminal snapshot`,
        function (t) {
            const { engine, element, event, calls, window, recognizers, changes, errors } = createFixture(t);

            engine.start();
            event("result", {
                resultIndex: 0,
                results: [result("keep", true), result("drop")],
            });

            if (name === "stop") {
                engine.stop();
            }

            if (name === "abort") {
                engine.abort();
            }

            const successor = createHost();

            element.ownerDocument = successor.document;
            const count = changes.length;

            assert.equal(engine[name](), false);
            assert.equal(engine.getState().supported, false);
            assert.equal(engine.getState().status, "idle");
            assert.equal(engine.getState().transcript, "keep");
            assert.equal(changes.length, count + 1);
            assert.equal(changes.at(-1).supported, false);
            assert.equal(calls.at(-1).method, "abort");
            assert.equal(window.listenerCount(), 0);
            assert.equal(recognizers[0].listenerCount(), 0);
            assert.deepEqual(successor.calls, []);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
        },
    );
}

for (const name of ["stop", "abort"]) {
    test(
        `observes adoption on an idle ${name} without constructing a recognizer`,
        function (t) {
            const { engine, element, calls, changes } = createFixture(t);

            element.ownerDocument = createHost().document;

            assert.equal(engine[name](), false);
            assert.equal(engine.getState().supported, false);
            assert.equal(changes.length, 2);
            assert.deepEqual(calls, []);
        },
    );
}

for (const name of ["result", "audiostart", "speechstart", "start", "end", "error", "nomatch"]) {
    test(
        `observes adoption from native ${name} without publishing data from the lost host`,
        function (t) {
            const { engine, element, event, changes, errors } = createFixture(t);

            engine.start();
            event("result", {
                resultIndex: 0,
                results: [result("preserved", true)],
            });

            element.ownerDocument = createHost().document;
            const count = changes.length;

            event(name, {
                get resultIndex() { throw new Error("Invalid host event inspected"); },

                error: "network",
            });
            assert.equal(engine.getState().supported, false);
            assert.equal(engine.getState().transcript, "preserved");
            assert.equal(engine.getState().audioActive, false);
            assert.equal(changes.length, count + 1);
            assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
        },
    );
}

test(
    "rechecks host ownership after native result property getters before committing any suffix",
    function (t) {
        const { engine, element, event, changes, errors } = createFixture(t);

        engine.start();
        event("result", {
            resultIndex: 0,
            results: [result("preserved", true)],
        });

        const next = result("lost", true);

        Object.defineProperty(next[0], "confidence", {
            get() {
                element.ownerDocument = createHost().document;
                return 1;
            },
        });
        event("result", {
            resultIndex: 0,
            results: [next],
        });
        assert.equal(engine.getState().transcript, "preserved");
        assert.equal(engine.getState().supported, false);
        assert.equal(changes.some(function (state) { return (state.transcript === "lost"); }), false);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
    },
);
test(
    "rechecks the host after native error getters and reports host loss instead of a stale native failure",
    function (t) {
        const { engine, window, event, errors, calls } = createFixture(t);

        engine.start();
        event("error", {
            get error() {
                window.document = {};
                return "network";
            },
        });
        assert.equal(engine.getState().supported, false);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
        assert.equal(calls.some(function (call) { return (call.method === "abort"); }), false);
    },
);
test(
    "keeps getState pure until an action or event observes a changed host",
    function (t) {
        const { engine, element } = createFixture(t);

        engine.start();
        Object.defineProperty(element, "ownerDocument", {
            get() { throw new Error("Host read"); },
        });
        assert.equal(engine.getState().supported, true);
        assert.equal(engine.getState().status, "starting");
        assert.equal(engine.start(), false);
        assert.equal(engine.getState().supported, false);
    },
);
test(
    "defers host-loss notification until native start returns and then releases callbacks",
    function (t) {
        const { engine, hooks, window, changes, errors } = createFixture(t);
        const order = [];
        const terminal = [];

        engine.config.events.onChange = function (state) {
            order.push("change");
            terminal.push(state);
        };

        engine.subscribe(function (state) {
            order.push("subscriber");
            assert.equal(state.supported, false);
        });

        engine.config.events.onError = function (error) {
            order.push("error");
            assert.equal(error.id, "recognition-unavailable");
        };
        hooks.start = function () {
            window.emit("pagehide", {
                persisted: true,
            });
            order.push("native returned");
        };

        assert.equal(engine.start(), true);
        assert.deepEqual(order, ["native returned", "error", "change", "subscriber"]);
        assert.equal(terminal.length, 1);
        assert.equal(terminal[0].supported, false);
        assert.equal(terminal[0].status, "idle");
        assert.equal(engine.config.events.onChange, undefined);
        assert.equal(engine.config.events.onError, undefined);
        assert.equal(changes.length, 1);
        assert.deepEqual(errors, []);
    },
);
test(
    "pagehide ends host lifetime once and a reentrant destroy suppresses remaining final delivery",
    function (t) {
        const { engine, window, errors, calls } = createFixture(t);
        let subscribers = 0;

        engine.start();

        engine.config.events.onChange = function (state) {
            if (!state.supported) {
                engine.destroy();
            }
        };

        engine.subscribe(function () { subscribers++; });
        window.emit("pagehide", {
            persisted: true,
        });
        window.emit("pagehide", {
            persisted: true,
        });
        assert.equal(subscribers, 0);
        assert.equal(engine.getState().destroyed, true);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
        assert.equal(calls.filter(function (call) { return (call.method === "abort"); }).length, 1);
    },
);
test(
    "never reads or calls successor-document native APIs during navigation teardown",
    function (t) {
        const { engine, window, calls, recognizers } = createFixture(t);

        engine.start();

        window.document = {};

        Object.defineProperty(window, "SpeechRecognition", {
            get() { throw new Error("Successor constructor"); },
        });
        Object.defineProperty(window, "removeEventListener", {
            get() { throw new Error("Successor listener API"); },
        });
        Object.defineProperty(recognizers[0], "abort", {
            get() { throw new Error("Old recognition cleanup after navigation"); },
        });
        engine.destroy();
        assert.equal(calls.some(function (call) { return (call.method === "abort"); }), false);
        assert.equal(recognizers[0].listenerCount(), 0);
        assert.equal(engine.getState().destroyed, true);
    },
);
test(
    "rechecks the original document after reading an abort cleanup getter",
    function (t) {
        const { engine, window, hooks, calls } = createFixture(t);

        hooks.construct = function (native) {
            const abort = native.abort;

            Object.defineProperty(native, "abort", {
                get() {
                    window.document = {};
                    return abort;
                },
            });
        };

        engine.start();
        engine.destroy();
        assert.equal(calls.some(function (call) { return (call.method === "abort"); }), false);
    },
);

for (const phase of ["idle", "starting", "listening", "stopping", "aborting"]) {
    test(
        `destroy silently releases every resource from ${phase} and makes later methods inert`,
        function (t) {
            const { engine, event, window, calls, changes, errors, hooks, recognizers } = createFixture(t);

            if (phase !== "idle") {
                engine.start();
            }

            if (phase === "listening") {
                event("start");
            }

            if (phase === "stopping") {
                engine.stop();
            }

            if (phase === "aborting") {
                engine.abort();
            }

            hooks.abort = function () { throw new Error("Native release refused"); };
            const count = changes.length;

            engine.destroy();
            assert.deepEqual(engine.getState(), {
                config: engine.getState().config,
                supported: false,
                status: "idle",
                session: null,
                audioActive: false,
                speechActive: false,
                results: [],
                finalTranscript: "",
                interimTranscript: "",
                transcript: "",
                destroyed: true,
            });
            assert.equal(window.listenerCount(), 0);
            assert.equal(recognizers.every(function (native) { return (native.listenerCount() === 0); }), true);
            assert.equal(changes.length, count);
            assert.deepEqual(errors, []);

            const callCount = calls.length;
            const bad = new Proxy({}, {
                get() { throw new Error("Input inspected after destroy"); },

                ownKeys() { throw new Error("Input traversed"); },
            });

            Object.defineProperty(window, "document", {
                get() { throw new Error("Host read after destroy"); },
            });

            engine.config.recognition.lang = bad;
            engine.config.events.onChange = function () { throw new Error("Revived callback"); };

            engine.subscribe(null)();
            assert.equal(engine.start(), false);
            assert.equal(engine.stop(), false);
            assert.equal(engine.abort(), false);
            assert.equal(engine.reset(), false);
            engine.destroy();
            assert.equal(calls.length, callCount);
            assert.equal(engine.config.events.onChange, undefined);
            assert.equal(engine.config.events.onError, undefined);
        },
    );
}

test(
    "disposes a recognizer constructed while its constructor reenters destruction",
    function (t) {
        const { engine, hooks, recognizers, calls } = createFixture(t);

        hooks.construct = function () { return (engine.destroy()); };

        assert.equal(engine.start(), false);
        assert.equal(recognizers[0].listenerCount(), 0);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct"]);
    },
);
test(
    "removes listeners installed after registration reenters destruction",
    function (t) {
        const { engine, hooks, recognizers, calls } = createFixture(t);

        hooks.construct = function (native) {
            const add = native.addEventListener;

            native.addEventListener = function (name, handler) {
                engine.destroy();
                add.call(this, name, handler);
            };
        };

        assert.equal(engine.start(), false);
        assert.equal(recognizers[0].listenerCount(), 0);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct"]);
    },
);
test(
    "rolls back partial listener registration on a thrown add without submitting start",
    function (t) {
        const { engine, hooks, recognizers, calls, errors } = createFixture(t);

        hooks.construct = function (native) {
            const add = native.addEventListener;

            native.addEventListener = function (name, handler) {
                add.call(this, name, handler);

                if (name === "result") {
                    throw new Error("Registration failed");
                }
            };
        };

        assert.equal(engine.start(), false);
        assert.equal(recognizers[0].listenerCount(), 0);
        assert.equal(engine.getState().status, "idle");
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct"]);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-start-failed"]);
    },
);
test(
    "rolls back host-listener registration before delivering one unsupported initial snapshot",
    function (t) {
        const host = createHost();
        const add = host.window.addEventListener;

        host.window.addEventListener = function (name, handler) {
            add.call(this, name, handler);

            throw new Error("Host registration failed");
        };
        const { engine, window, changes, errors } = createFixture(t, host);

        assert.equal(engine.getState().supported, false);
        assert.equal(window.listenerCount(), 0);
        assert.equal(changes.length, 1);
        assert.equal(changes[0].supported, false);
        assert.deepEqual(errors.map(function (error) { return (error.id); }), ["recognition-unavailable"]);
    },
);
test(
    "does not submit a native control after its getter adopts the anchor",
    function (t) {
        const { engine, element, calls, hooks } = createFixture(t);

        hooks.construct = function (native) {
            const stop = native.stop;

            Object.defineProperty(native, "stop", {
                get() {
                    element.ownerDocument = createHost().document;
                    return stop;
                },
            });
        };

        engine.start();
        assert.equal(engine.stop(), false);
        assert.equal(engine.getState().supported, false);
        assert.deepEqual(calls.map(function (call) { return (call.method); }), ["construct", "start", "abort"]);
    },
);
