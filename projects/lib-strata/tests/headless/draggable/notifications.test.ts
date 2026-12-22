import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, geometry } from "./helpers.ts";

test(
    "draggable subscription and state reads are silent until a synchronous change",
    function (t) {
        const f = createFixture(t);
        const received = [];

        f.engine.subscribe(function (state) { return (received.push(state)); });
        assert.deepEqual(f.engine.getState(), f.events[0]);
        assert.equal(received.length, 0);

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });

        assert.equal(received.length, 1);
        assert.equal(received[0].transform, "translate(10px, 20px)");

        const later = [];

        f.engine.subscribe(function (state) { return (later.push(state)); });

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });

        assert.equal(later.length, 0);

        (f.engine.config.position = {
            x: 20,
            y: 30,
        });

        assert.equal(received.length, 2);
        assert.equal(later.length, 1);
    },
);
test(
    "draggable no-op setters, idle pointers, repeated moves and settled gestures stay silent",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
        });

        f.engine.reset();

        (f.engine.config.position = {
            x: 0,
            y: 0,
        });
        (f.engine.config.size = {
            width: 100,
            height: 80,
        });
        (f.engine.config.enabled = true);

        f.handlePointer("pointermove");
        f.handlePointer("pointerleave");
        f.handlePointer("pointerup");
        f.handlePointer("pointercancel");
        assert.equal(f.events.length, 1);
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 71, 71);
        f.handlePointer("pointerup");
        assert.equal(f.events.length, 1);
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 80, 90);
        assert.equal(f.events.length, 2);
        f.handlePointer("pointermove", 80, 90);
        assert.equal(f.events.length, 2);
        f.handlePointer("pointerup");
        assert.equal(f.events.length, 3);
        f.handlePointer("pointerup");
        assert.equal(f.events.length, 3);
    },
);
test(
    "draggable suppresses position changes removed by axis constraints or bounds clamping",
    function (t) {
        const f = createFixture(t, {
            drag: {
                axis: "x",
                bounds: "parent",
            },
        });

        (f.engine.config.position = {
            x: 0,
            y: 100,
        });

        assert.equal(f.events.length, 1);

        (f.engine.config.position = {
            x: 1000,
            y: 100,
        });

        assert.equal(f.events.length, 2);

        (f.engine.config.position = {
            x: 2000,
            y: 200,
        });

        assert.equal(f.events.length, 2);
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 1070, 70);
        assert.equal(f.events.length, 3);
        assert.equal(f.engine.getState().dragging, true);
        f.handlePointer("pointermove", 2070, 70);
        assert.equal(f.events.length, 3);
    },
);
test(
    "draggable retains raw sub-cent position changes in observable settings despite rounded geometry",
    function (t) {
        const f = createFixture(t, {
            drag: {
                threshold: 0,
            },
        });

        (f.engine.config.position = {
            x: 10.001,
            y: 20.001,
        });
        (f.engine.config.position = {
            x: 10.004,
            y: 20.004,
        });

        assert.equal(f.events.length, 3);
        assert.equal(f.engine.getState().transform, "translate(10px, 20px)");
        f.handlePointer("pointerdown", 70, 70);
        f.handlePointer("pointermove", 70.002, 70.002);
        assert.equal(f.engine.getState().transform, "translate(10.01px, 20.01px)");
        assert.equal(f.events.length, 4);
        f.handlePointer("pointermove", 70.003, 70.003);
        assert.equal(f.events.length, 4);
        assert.ok(Math.abs(f.engine.getState().config.position.x - (10.004 + 0.003)) < 1e-9);
    },
);
test(
    "draggable retains raw sub-cent size changes in observable settings despite rounded geometry",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
        });

        (f.engine.config.size = {
            width: 100.001,
            height: 80.001,
        });
        (f.engine.config.size = {
            width: 100.004,
            height: 80.004,
        });

        assert.equal(f.events.length, 3);
        f.handlePointer("pointerdown", 120, 110);
        f.handlePointer("pointermove", 120.002, 110.002);
        assert.deepEqual(geometry(f.engine), {
            x: 0,
            y: 0,
            width: 100.01,
            height: 80.01,
        });
        assert.equal(f.events.length, 5);
        f.handlePointer("pointermove", 120.003, 110.003);
        assert.equal(f.events.length, 5);
    },
);
test(
    "draggable suppresses repeated resize and setSize clamping without suppressing resize start/end",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
                limits: {
                    maxWidth: 120,
                    maxHeight: 100,
                },
            },
        });

        (f.engine.config.size = {
            width: 1000,
            height: 1000,
        });

        assert.equal(f.events.length, 2);

        (f.engine.config.size = {
            width: 2000,
            height: 2000,
        });

        assert.equal(f.events.length, 2);
        f.handlePointer("pointerdown", 140, 130);
        assert.equal(f.events.length, 3);
        f.handlePointer("pointermove", 1140, 1130);
        f.handlePointer("pointermove", 2140, 2130);
        assert.equal(f.events.length, 3);
        f.handlePointer("pointerup");
        assert.equal(f.events.length, 4);
    },
);
test(
    "draggable hover changes notify only when the rendered cursor changes",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
        });

        f.handlePointer("pointermove", 70, 30);
        assert.equal(f.events.length, 2);
        f.handlePointer("pointermove", 70, 30);
        f.handlePointer("pointermove", 70, 110);
        assert.equal(f.events.length, 2);
        f.handlePointer("pointermove", 20, 30);
        assert.equal(f.events.length, 3);
        f.handlePointer("pointermove", 120, 110);
        assert.equal(f.events.length, 3);
        f.handlePointer("pointermove", 120, 30);
        f.handlePointer("pointermove", 20, 110);
        assert.equal(f.events.length, 4);
        f.handlePointer("pointermove", 120, 70);
        f.handlePointer("pointermove", 20, 70);
        assert.equal(f.events.length, 5);
        f.handlePointer("pointerleave");
        assert.equal(f.events.length, 6);
        assert.equal(f.events[5].cursor, "");
        f.handlePointer("pointerleave");
        assert.equal(f.events.length, 6);
    },
);
test(
    "draggable leaving during resize clears latent hover without changing the active cursor",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
        });

        f.handlePointer("pointermove", 120, 110);
        f.handlePointer("pointerdown", 120, 110);
        assert.equal(f.events.length, 3);
        f.handlePointer("pointerleave");
        assert.equal(f.events.length, 3);
        assert.equal(f.engine.getState().cursor, "nwse-resize");
        f.handlePointer("pointerup");
        assert.equal(f.events.length, 4);
        assert.equal(f.engine.getState().cursor, "");
    },
);
test(
    "draggable notifications never serialize state",
    function (t) {
        const stringify = t.mock.method(JSON, "stringify", function () { return (assert.fail("state must not be serialized")); });
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
        });

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });
        (f.engine.config.size = {
            width: 120,
            height: 100,
        });

        f.engine.reset();
        f.handlePointer("pointermove", 140, 130);
        f.handlePointer("pointerdown", 140, 130);
        f.handlePointer("pointermove", 150, 140);
        f.handlePointer("pointerup");

        (f.engine.config.enabled = false);

        assert.equal(stringify.mock.callCount(), 0);
        stringify.mock.restore();
        assert.equal(f.events.length, 9);
    },
);
test(
    "draggable isolates throwing initial and later consumers without interrupting other subscribers",
    function (t) {
        const errors = t.mock.method(console, "error", function () { });
        const f = createFixture(t, {
            events: {
                onChange: function () { throw new Error("onChange failed"); },
            },
        });

        assert.equal(errors.mock.callCount(), 1);

        const later = [];
        const detach = f.engine.subscribe(function () { throw new Error("subscriber failed"); });

        f.engine.subscribe(function (state) { return (later.push(state)); });

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });

        assert.equal(errors.mock.callCount(), 3);
        assert.equal(later.length, 1);
        assert.equal(later[0].x, 10);
        detach();

        (f.engine.config.position = {
            x: 20,
            y: 30,
        });

        assert.equal(errors.mock.callCount(), 4);
        assert.equal(later.length, 2);
    },
);
test(
    "draggable duplicate subscriptions deliver once and either unsubscribe handle removes the listener",
    function (t) {
        const f = createFixture(t);
        const received = [];

        const listener = function (state) { return (received.push(state)); };

        const first = f.engine.subscribe(listener);
        const second = f.engine.subscribe(listener);

        (f.engine.config.position = {
            x: 1,
            y: 2,
        });

        assert.equal(received.length, 1);
        second();

        (f.engine.config.position = {
            x: 2,
            y: 3,
        });

        assert.equal(received.length, 1);
        f.engine.subscribe(listener);

        (f.engine.config.position = {
            x: 3,
            y: 4,
        });

        assert.equal(received.length, 2);
        first();
        first();

        (f.engine.config.position = {
            x: 4,
            y: 5,
        });

        assert.equal(received.length, 2);
    },
);
test(
    "draggable honors unsubscription during delivery and later resubscription",
    function (t) {
        const f = createFixture(t);
        const received = [];
        let detach;
        const stop = f.engine.subscribe(function () { return (detach()); });

        const listener = function (state) { return (received.push(state)); };

        detach = f.engine.subscribe(listener);
        (f.engine.config.position = {
            x: 1,
            y: 2,
        });

        assert.equal(received.length, 0);
        stop();
        f.engine.subscribe(listener);

        (f.engine.config.position = {
            x: 2,
            y: 3,
        });

        assert.equal(received.length, 1);
    },
);
test(
    "draggable reentrant changes supersede stale deliveries to later subscribers",
    function (t) {
        const f = createFixture(t);
        const later = [];

        f.engine.subscribe(function (state) {
            if (state.x === 10) {
                (f.engine.config.position = {
                    x: 20,
                    y: 30,
                });
            }
        });
        f.engine.subscribe(function (state) { return (later.push(state)); });

        (f.engine.config.position = {
            x: 10,
            y: 10,
        });

        assert.equal(later.length, 1);
        assert.equal(later[0].transform, "translate(20px, 30px)");
        assert.deepEqual(later[0], f.engine.getState());
    },
);
test(
    "draggable reentrant changes back to the prior state still deliver the final state",
    function (t) {
        const f = createFixture(t);
        const later = [];

        f.engine.subscribe(function (state) {
            if (state.x === 10) {
                f.engine.reset();
            }
        });
        f.engine.subscribe(function (state) { return (later.push(state)); });

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });

        assert.equal(later.length, 1);
        assert.deepEqual(later[0], f.events[0]);
        assert.deepEqual(f.events.map(function (state) { return (state.x); }), [0, 10, 0]);
    },
);
test(
    "draggable reentrant no-op changes do not recurse or starve later subscribers",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
        });
        const later = [];

        f.engine.subscribe(function (state) {
            (f.engine.config.position = {
                x: state.config.position.x,
                y: state.config.position.y,
            });
            (f.engine.config.size = {
                width: state.config.size.width,
                height: state.config.size.height,
            });
            (f.engine.config.enabled = !state.disabled);
        });
        f.engine.subscribe(function (state) { return (later.push(state)); });

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });

        assert.equal(later.length, 1);
        assert.deepEqual(later[0], f.engine.getState());
        assert.equal(f.events.length, 2);
    },
);
test(
    "draggable reentrant disabling settles a live gesture before later consumers run",
    function (t) {
        const f = createFixture(t);
        const later = [];

        f.engine.subscribe(function (state) {
            if (state.dragging) {
                (f.engine.config.enabled = false);
            }
        });
        f.engine.subscribe(function (state) { return (later.push(state)); });
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 80, 90);
        assert.equal(later.length, 1);
        assert.equal(later[0].dragging, false);
        assert.equal(later[0].disabled, true);
        assert.equal(f.target.captures.size, 0);
    },
);
test(
    "draggable gives every consumer an independent scalar snapshot and getState stays fresh",
    function (t) {
        const f = createFixture(t, {
            resize: {
                enabled: true,
            },
            events: {
                onChange(state) {
                    state.x = 900;
                    state.width = 999;
                },
            },
        });
        const received = [];

        f.engine.subscribe(function (state) {
            state.x = 700;
            state.y = 800;
            state.disabled = true;
            state.transform = "corrupted";
            state.cursor = "corrupted";
            state.width = 500;
        });
        f.engine.subscribe(function (state) { return (received.push(state)); });

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });
        const expected = f.engine.getState();

        assert.equal(expected.x, 10);
        assert.equal(expected.width, 100);
        assert.equal(expected.disabled, false);
        assert.deepEqual(received[0], expected);
        assert.notEqual(received[0], f.events[1]);
        assert.notEqual(expected, f.engine.getState());

        received[0].width = 700;
        expected.x = 700;

        assert.equal(f.engine.getState().x, 10);
        assert.equal(f.engine.getState().width, 100);

        const count = f.events.length;

        (f.engine.config.position = {
            x: 10,
            y: 20,
        });

        assert.equal(f.events.length, count);
    },
);
