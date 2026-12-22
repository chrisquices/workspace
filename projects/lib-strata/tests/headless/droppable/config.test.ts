import { configAt } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDroppable } from "workspace-packages/ui-engines/droppable";
import { createContainer, createFixture } from "./helpers.ts";

test(
    "droppable rejects missing and non-object options and configuration",
    function () {
        for (const config of [
            undefined,
            null,
            false,
            1,
            "options",
            function () { },
            [],
        ]) {
            const host = createContainer();

            assert.throws(function () { return (createDroppable(config)); }, {
                name: "TypeError",
                message: "createDroppable: 'options' must be an object.",
            });
            assert.throws(
                function () {
                    return (createDroppable({
                        element: host.container,
                        config: config,
                    }));
                },
                {
                    name: "TypeError",
                    message: "createDroppable: 'config' must be an options object.",
                },
            );
            assert.equal(host.registrations.length, 0);
        }
    },
);

for (const name of ["events.onChange", "events.onError", "events.onDrop", "getPayload", "canDrop"]) {
    test(
        `droppable rejects malformed ${name} before attaching listeners`,
        function () {
            for (const value of [
                null,
                false,
                0,
                "",
                [],
                {},
            ]) {
                const f = createContainer();

                assert.throws(
                    function () {
                        return (createDroppable({
                            element: f.container,
                            config: configAt(name, value),
                        }));
                    },
                    function (error) {
                        assert.equal(error.name, "TypeError");
                        assert.ok(error.message.startsWith(`${name} must `));

                        return true;
                    },
                );
                assert.equal(f.registrations.length, 0);
            }
        },
    );
}

test(
    "droppable requires the documented element capabilities",
    function () {
        for (const element of [
            undefined,
            null,
            {},
            {
                ownerDocument: {},
            },
            {
                getBoundingClientRect() { },
            },
            {
                ownerDocument: {},
                getBoundingClientRect: true,
            },
        ]) {
            assert.throws(
                function () {
                    return (createDroppable({
                        element: element,
                        config: {},
                    }));
                },
                {
                    name: "TypeError",
                    message: "createDroppable: 'element' must be a DOM element.",
                },
            );
        }
    },
);
test(
    "droppable rejects negative, non-finite and nonnumeric thresholds before setup",
    function () {
        for (const dragThreshold of [
            -1,
            NaN,
            Infinity,
            -Infinity,
            null,
            "4",
            false,
            {},
        ]) {
            const f = createContainer();

            assert.throws(
                function () {
                    return (createDroppable({
                        element: f.container,
                        config: {
                            drag: {
                                threshold: dragThreshold,
                            },
                        },
                    }));
                },
                /drag\.threshold.*non-negative number/,
            );
            assert.equal(f.registrations.length, 0);
        }
    },
);
test(
    "droppable supports a duck-typed container and defaults to an inert payload resolver",
    function (t) {
        const f = createContainer();
        const engine = createDroppable({
            element: f.container,
            config: {},
        });

        t.after(function () { return (engine.destroy()); });

        const idle = {
            config: engine.getState().config,
            dragging: false,
            payload: null,
            point: null,
            origin: null,
            activeTarget: null,
            canDropHere: false,
        };

        assert.deepEqual(engine.getState(), idle);
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 10, 10);
        f.handlePointer("pointerup");
        assert.deepEqual(engine.getState(), idle);
        assert.equal(f.captures.size, 0);
    },
);
test(
    "droppable accepts explicitly undefined optional callbacks",
    function (t) {
        const f = createFixture(t, {
            events: {
                onChange: undefined,
                onError: undefined,
                onDrop: undefined,
            },
            canDrop: undefined,
        });

        f.createTarget("zone");
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 10, 10);
        assert.equal(f.engine.getState().canDropHere, true);
        f.handlePointer("pointerup");
        assert.equal(f.engine.getState().dragging, false);
    },
);
test(
    "droppable validates target capabilities without disturbing existing registrations",
    function (t) {
        const f = createFixture(t);

        f.createTarget("valid");

        for (const element of [
            undefined,
            null,
            {},
            {
                getBoundingClientRect: 1,
            },
        ]) {
            assert.throws(function () { return (f.engine.registerTarget(element, "invalid")); }, {
                name: "TypeError",
                message: "registerTarget: 'element' must be a DOM element.",
            });
        }

        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 10, 10);
        assert.equal(f.engine.getState().activeTarget, "valid");
    },
);
test(
    "droppable rejects invalid subscribers without breaking subsequent delivery",
    function (t) {
        const f = createFixture(t);

        for (const listener of [
            undefined,
            null,
            {},
            false,
            1,
        ]) {
            assert.throws(function () { return (f.engine.subscribe(listener)); }, /listener.*function/);
        }

        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 10, 10);
        assert.equal(f.events.length, 2);
    },
);
test(
    "droppable live acceptance and drop callbacks use the current config",
    function (t) {
        const f = createFixture(t);

        f.createTarget("target");
        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 10, 10);
        assert.equal(f.engine.getState().canDropHere, true);

        f.engine.config.canDrop = function () { return (false); };

        assert.equal(f.engine.getState().canDropHere, false);

        const previous = f.engine.config.canDrop;
        const before = f.engine.getState();

        assert.throws(function () { f.engine.config.canDrop = function () { throw new Error("rejected"); }; }, /rejected/);
        assert.equal(f.engine.config.canDrop, previous);
        assert.deepEqual(f.engine.getState(), before);

        f.engine.config.canDrop = function () { return (true); };
        const drops = [];

        f.engine.config.events.onDrop = function (payload, target) { return (drops.push([payload, target])); };

        f.handlePointer("pointerup", 10, 10);
        assert.deepEqual(drops, [
            [f.payload, "target"],
        ]);
        assert.equal(f.drops.length, 0);
    },
);
test(
    "droppable completes protected threshold writes after an armed press ends",
    function (t) {
        const f = createFixture(t);

        f.handlePointer("pointerdown");

        f.engine.config.drag.threshold = 20;
        f.engine.config.drag.threshold = 30;

        f.handlePointer("pointerup");
        assert.equal(f.engine.config.drag.threshold, 30);

        const payload = {
            id: "new",
        };

        f.engine.config.getPayload = function () { return (payload); };

        f.handlePointer("pointerdown");
        f.handlePointer("pointermove", 10, 0);
        assert.equal(f.engine.getState().dragging, false);
        f.handlePointer("pointermove", 31, 0);
        assert.equal(f.engine.getState().payload, payload);
        f.engine.destroy();

        f.engine.config.drag.threshold = -1;

        assert.equal(f.engine.config.drag.threshold, 30);
    },
);
