import { configAt } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createVirtualizer } from "workspace-packages/ui-engines/virtualize";
import { createFixture, createHost, getIndices } from "./helpers.ts";

test(
    "virtualize requires an options object and a grid with geometry and document capabilities",
    function () {
        for (const options of [undefined, null, false, 1, "", function () { }]) {
            assert.throws(function () { return (createVirtualizer(options)); }, /createVirtualizer.*'options'.*object/);
        }

        for (const config of [
            undefined,
            null,
            false,
            1,
            "",
            function () { },
            [],
        ]) {
            assert.throws(
                function () {
                    return (createVirtualizer({
                        element: createHost().gridElement,
                        config: config,
                    }));
                },
                /createVirtualizer.*'config'.*options object/,
            );
        }

        for (const gridElement of [
            undefined,
            null,
            false,
            {},
            {
                getBoundingClientRect() { },
            },
            {
                ownerDocument: {},
            },
        ]) {
            assert.throws(
                function () {
                    return (createVirtualizer({
                        element: gridElement,
                        config: {},
                    }));
                },
                /createVirtualizer.*element.*DOM element/,
            );
        }
    },
);

const invalidOptions = {
    'events.onChange': [
        null,
        false,
        0,
        "",
        [],
        {},
    ],
    'events.onError': [
        null,
        false,
        0,
        "",
        [],
        {},
    ],
    'items.count': [null, false, "5", -1, 1.5, NaN, Infinity, -Infinity],
    'items.getItemKey': [
        null,
        false,
        1,
        "",
        [],
        {},
    ],
    'layout.strategy': [null, false, 1, "", "window"],
    'layout.threshold': [null, false, "5", -1, 1.5, NaN, Infinity, -Infinity],
    'viewport.scrollElement': [
        null,
        false,
        1,
        {},
        {
            getBoundingClientRect: true,
        },
    ],
    'viewport.overscan': [null, false, "5", -1, 1.5, NaN, Infinity, -Infinity],
};

for (const [name, values] of Object.entries(invalidOptions)) {
    test(
        `virtualize rejects malformed ${name} before registering resources`,
        function () {
            for (const value of values) {
                const host = createHost();

                assert.throws(
                    function () {
                        return (createVirtualizer({
                            element: host.gridElement,
                            config: configAt(name, value),
                        }));
                    },
                    function (error) {
                        assert.equal(error.name, "TypeError");
                        assert.ok(error.message.startsWith(`${name} must `));

                        return true;
                    },
                );
                assert.equal(host.gridElement.registrations.length, 0);
                assert.equal(host.observers.length, 0);
            }
        },
    );
}

test(
    "virtualize publishes one synchronous initial state with default empty CSS behavior",
    function (t) {
        const f = createFixture(t, {}, createHost({
            hasCell: false,
            style: {
                gridTemplateColumns: "none",
            },
        }));

        assert.deepEqual(f.events, [
            {
                config: f.engine.getState().config,
                strategy: "css",
                items: [],
                totalSize: null,
                containerStyle: {},
                columns: 1,
                cellWidth: 0,
                cellHeight: 0,
                count: 0,
            },
        ]);
        assert.deepEqual(f.engine.getState(), f.events[0]);
        assert.equal(f.frames.size, 0);
    },
);
test(
    "virtualize resolves auto strictly above the threshold and honors explicit strategies",
    function (t) {
        for (const [options, expected] of [
            [
                {
                    items: {
                        count: 1500,
                    },
                },
                "css",
            ],
            [
                {
                    items: {
                        count: 1501,
                    },
                },
                "virtual",
            ],
            [
                {
                    items: {
                        count: 0,
                    },
                    layout: {
                        threshold: 0,
                    },
                },
                "css",
            ],
            [
                {
                    items: {
                        count: 1,
                    },
                    layout: {
                        threshold: 0,
                    },
                },
                "virtual",
            ],
            [
                {
                    items: {
                        count: 3,
                    },
                    layout: {
                        threshold: 3,
                    },
                },
                "css",
            ],
            [
                {
                    items: {
                        count: 4,
                    },
                    layout: {
                        threshold: 3,
                    },
                },
                "virtual",
            ],
            [
                {
                    items: {
                        count: 4,
                    },
                    layout: {
                        strategy: "css",
                        threshold: 0,
                    },
                },
                "css",
            ],
            [
                {
                    items: {
                        count: 0,
                    },
                    layout: {
                        strategy: "virtual",
                        threshold: 100,
                    },
                },
                "virtual",
            ],
        ]) {
            const f = createFixture(t, options);

            assert.equal(f.engine.getState().strategy, expected);
            assert.equal(f.events.length, 1);
        }
    },
);
test(
    "virtualize uses index keys by default and accepts custom string and number keys",
    function (t) {
        const f = createFixture(t, {
            items: {
                count: 3,
            },
        });

        assert.deepEqual(f.engine
            .getState().items
            .map(function (item) { return (item.key); }), [0, 1, 2]);

        const keyed = createFixture(t, {
            items: {
                count: 3,

                getItemKey: function (index) { return (["a", 0, "0"][index]); },
            },
        });

        assert.deepEqual(keyed.events[0].items.map(function (item) { return (item.key); }), ["a", 0, "0"]);
        assert.deepEqual(getIndices(keyed.events[0]), [0, 1, 2]);
    },
);
test(
    "virtualize can construct without callbacks or ResizeObserver and validates subscriptions",
    function (t) {
        const host = createHost({
            resizeObserver: false,
        });
        const engine = createVirtualizer({
            element: host.gridElement,
            config: {
                items: {
                    count: 2,
                },
                events: {
                    onChange: undefined,
                    onError: undefined,
                },
            },
        });

        t.after(function () { return (engine.destroy()); });
        assert.equal(engine.getState().items.length, 2);
        assert.equal(host.observers.length, 0);

        const received = [];

        engine.subscribe(function (state) { return (received.push(state)); });

        for (const listener of [
            undefined,
            null,
            false,
            1,
            "",
            {},
        ]) {
            assert.throws(function () { return (engine.subscribe(listener)); }, /listener.*function/);
        }

        host.scrollTo(220);
        host.flushFrames();
        assert.deepEqual(received, []);
    },
);
test(
    "virtualize publishes live count changes even when the visible geometry is unchanged",
    function (t) {
        const f = createFixture(t, {
            items: {
                count: 20,
            },
            layout: {
                strategy: "virtual",
            },
        });
        const before = f.engine.getState();

        f.engine.config.items.count = 19;

        assert.equal(f.engine.getState().count, 19);
        assert.deepEqual(f.engine.getState().range, before.range);
        assert.equal(f.events.length, 2);

        f.engine.config.items.getItemKey = function (index) { return (`key-${index}`); };

        assert.equal(f.engine.getState().items[0].key, "key-0");

        f.engine.config.layout.strategy = "css";

        assert.equal(f.engine.getState().items.length, 19);

        f.engine.config.layout.threshold = 0;
        f.engine.config.layout.strategy = "auto";

        assert.equal(f.engine.getState().strategy, "virtual");
    },
);
test(
    "virtualize rejects provider failures before changing the applied config",
    function (t) {
        const f = createFixture(t, {
            items: {
                count: 3,
            },
        });
        const previous = f.engine.config.items.getItemKey;
        const before = f.engine.getState();
        const count = f.events.length;

        assert.throws(function () { f.engine.config.items.getItemKey = function () { throw new Error("keys failed"); }; }, /keys failed/);
        assert.throws(function () { f.engine.config.items.count = -1; }, /count/);
        assert.equal(f.engine.config.items.getItemKey, previous);
        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.events.length, count);
    },
);
test(
    "virtualize replaces scroll listeners and ignores a cancelled target frame",
    function (t) {
        const f = createFixture(t, {
            items: {
                count: 40,
            },
            layout: {
                strategy: "virtual",
            },
            viewport: {
                overscan: 0,
            },
        });

        f.scrollTo(220);

        const stale = f.requestedFrames[0].callback;
        const next = createHost({
            scrollTop: 440,
        }).scrollElement;

        next.ownerDocument = f.ownerDocument;
        f.engine.config.viewport.scrollElement = next;

        assert.equal(f.engine.config.viewport.scrollElement, next);
        assert.equal(f.scrollElement.handlers.get("scroll").size, 0);
        assert.equal(f.engine.getState().range.startIndex, 8);

        next.scrollTop = 660;

        next.dispatch("scroll");
        stale();
        assert.equal(f.frames.size, 1);
        f.flushFrames();
        assert.equal(f.engine.getState().range.startIndex, 12);
        f.engine.destroy();
        assert.equal(next.handlers.get("scroll").size, 0);

        f.engine.config.items.count = 0;

        assert.equal(f.engine.getState().count, 40);
    },
);
