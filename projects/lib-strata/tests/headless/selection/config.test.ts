import { configAt, setConfigPath, getConfigPath } from "../../shared/tests/config-path.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSelection } from "workspace-packages/ui-engines/selection";
import { createContainer, createFixture } from "./helpers.ts";

test(
    "selection defaults to an empty multi-selection with no DOM requirement",
    function (t) {
        const engine = createSelection({
            element: null,
            config: {},
        });

        t.after(function () { return (engine.destroy()); });

        const initial = {
            config: engine.getState().config,
            selected: [],
            selectedCount: 0,
            anchor: null,
            focused: null,
            mode: "multi",
            count: 0,
            marqueeing: false,
            marquee: null,
        };

        assert.deepEqual(engine.getState(), initial);
        engine.select(0);
        engine.toggle(0);
        engine.selectRange(0, 0);
        engine.selectAll();
        engine.clear();
        assert.deepEqual(engine.getState(), initial);
    },
);
test(
    "selection emits one synchronous initial state with default numeric keys",
    function (t) {
        const states = [];
        const engine = createSelection({
            element: null,
            config: {
                items: {
                    count: 3,
                },
                events: {
                    onChange: function (state) { return (states.push(state)); },
                },
            },
        });

        t.after(function () { return (engine.destroy()); });
        assert.equal(states.length, 1);
        assert.deepEqual(states[0], engine.getState());
        engine.select(2);
        assert.deepEqual(states[1].selected, [2]);
    },
);
test(
    "selection rejects non-object options and config",
    function () {
        for (const value of [
            undefined,
            null,
            false,
            0,
            "config",
            function () { },
            [],
        ]) {
            assert.throws(function () { return (createSelection(value)); }, {
                name: "TypeError",
                message: "createSelection: 'options' must be an object.",
            });
            assert.throws(
                function () {
                    return (createSelection({
                        element: null,
                        config: value,
                    }));
                },
                {
                    name: "TypeError",
                    message: "createSelection: 'config' must be an options object.",
                },
            );
        }
    },
);

for (const name of ["events.onChange", "events.onError", "events.onEnter", "events.onFocusRequest", "items.getItemKey", "items.calculateColumnCount"]) {
    test(
        `selection rejects malformed ${name} before registering listeners`,
        function () {
            for (const value of [
                null,
                false,
                1,
                "callback",
                [],
                {},
            ]) {
                const host = createContainer();

                assert.throws(
                    function () {
                        return (createSelection({
                            element: host.container,
                            config: configAt(name, value),
                        }));
                    },
                    function (error) {
                        assert.equal(error.name, "TypeError");
                        assert.ok(name === "element" ? error.message.includes(`'element'`) : error.message.startsWith(`${name} must `));

                        return true;
                    },
                );
                assert.equal(host.registrations.length, 0);
            }
        },
    );
}

for (const [name, values] of [
    [
        "items.count",
        [-1, 1.5, NaN, Infinity, "3", null, false],
    ],
    [
        "mode",
        [
            "multiple",
            "",
            null,
            0,
            {},
        ],
    ],
    [
        "shortcuts.enabled",
        [
            null,
            0,
            "true",
            {},
        ],
    ],
    [
        "marquee.enabled",
        [
            null,
            0,
            "true",
            {},
        ],
    ],
    [
        "marquee.collectIndicesInRect",
        [
            false,
            1,
            "callback",
            [],
            {},
        ],
    ],
    [
        "items.selector",
        [
            false,
            1,
            [],
            {},
        ],
    ],
    [
        "element",
        [
            undefined,
            false,
            1,
            "",
            {},
            {
                addEventListener: true,
            },
        ],
    ],
]) {
    test(
        `selection validates ${name}`,
        function () {
            for (const value of values) {
                assert.throws(
                    function () {
                        return (createSelection(name === "element"
                            ? {
                                    element: value,
                                    config: {},
                                }
                            : {
                                    element: null,
                                    config: configAt(name, value),
                                }));
                    },
                    function (error) {
                        assert.equal(error.name, "TypeError");
                        assert.ok(name === "element" ? error.message.includes(`'element'`) : error.message.startsWith(`${name} must `));

                        return true;
                    },
                );
            }
        },
    );
}

test(
    "selection accepts undefined options and nullable DOM strategies",
    function (t) {
        const f = createFixture(t, {
            items: {
                count: undefined,
                getItemKey: undefined,
                calculateColumnCount: undefined,
                selector: null,
            },
            mode: undefined,
            shortcuts: {
                enabled: undefined,
            },
            marquee: {
                enabled: undefined,
                collectIndicesInRect: null,
            },
        });

        assert.equal(f.engine.getState().count, 0);
        assert.equal(f.engine.getState().mode, "multi");
        assert.equal(f.events.length, 1);
    },
);
test(
    "selection registers only on the supplied container and accepts its observed capabilities",
    function (t) {
        const host = createContainer();
        const f = createFixture(t, {
            shortcuts: {
                enabled: false,
            },
            marquee: {
                enabled: false,
            },
        }, host);

        assert.deepEqual(host.registrations.map(function (entry) { return (entry.type); }), ["focusin", "keydown", "pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"]);
        assert.ok(host.registrations.every(function (entry) { return (entry.options === undefined); }));
        f.key("ArrowRight");
        f.pointer("pointerdown");
        assert.equal(f.events.length, 1);
    },
);
test(
    "selection validates subscribers before and after destruction",
    function (t) {
        const f = createFixture(t);

        for (const destroyed of [false, true]) {
            if (destroyed) {
                f.engine.destroy();
            }

            for (const listener of [
                undefined,
                null,
                false,
                1,
                {},
                [],
            ])
                assert.throws(function () { return (f.engine.subscribe(listener)); }, /listener.*function/);
        }
    },
);
test(
    "selection reactive flags gate input while native focus remains available",
    function (t) {
        const f = createFixture(t, {
            items: {
                selector: ".item",
            },
        });

        f.engine.config.shortcuts.enabled = false;
        f.engine.config.marquee.enabled = false;

        assert.equal(f.key("ArrowRight").defaultPrevented, false);
        f.pointer("pointerdown");
        assert.equal(f.engine.getState().marqueeing, false);
        f.dispatch("focusin", {
            target: f.items[2],
        });
        assert.equal(f.engine.getState().focused, 2);
        assert.deepEqual(f.engine.getState().selected, []);

        f.engine.config.shortcuts.enabled = true;

        f.key("ArrowRight");
        assert.equal(f.engine.getState().focused, 3);
        assert.deepEqual(f.engine.getState().selected, []);

        f.engine.config.marquee.enabled = true;

        f.pointer("pointerdown");
        assert.equal(f.engine.getState().marqueeing, true);
    },
);
test(
    "selection live counts reconcile removed keys and invalid logical focus",
    function (t) {
        const keys = ["a", "b", "c", "d", "e", "f"];
        const f = createFixture(t, {
            items: {
                getItemKey: function (index) { return (keys[index]); },
            },
        });

        f.engine.select(2);
        f.engine.select(4, {
            meta: true,
        });
        keys.splice(0, keys.length, "e", "c", "g");

        f.engine.config.items.count = keys.length;

        assert.deepEqual(f.engine.getState().selected, ["c", "e"]);
        assert.equal(f.engine.getState().anchor, null);
        assert.equal(f.engine.getState().focused, null);
        assert.equal(f.engine.getState().count, 3);

        f.engine.config.items.getItemKey = function (index) { return (["e", "g", "h"][index]); };

        assert.deepEqual(f.engine.getState().selected, ["e"]);

        f.engine.config.items.count = 0;

        assert.deepEqual(f.engine.getState().selected, []);
        assert.equal(f.engine.config.items.count, 0);

        f.engine.config.items.count = 3;

        f.engine.selectAll();
        assert.deepEqual(f.engine.getState().selected, ["e", "g", "h"]);
    },
);
test(
    "selection switching to single mode keeps the focused selected key",
    function (t) {
        const f = createFixture(t);

        f.engine.select(1);
        f.engine.select(4, {
            meta: true,
        });

        f.engine.config.mode = "single";

        assert.deepEqual(f.engine.getState().selected, [4]);
        assert.equal(f.engine.getState().mode, "single");
        f.engine.selectAll();
        assert.deepEqual(f.engine.getState().selected, [4]);

        f.engine.config.mode = "multi";

        f.engine.selectRange(0, 2);
        assert.deepEqual(f.engine.getState().selected, [0, 1, 2, 4]);
    },
);
test(
    "selection invalid config writes preserve config and do not emit",
    function (t) {
        const f = createFixture(t);

        f.engine.select(3);

        const before = f.engine.getState();
        const count = f.events.length;

        for (const [key, value] of [
            ["items.count", -1],
            ["items.count", 1.5],
            ["items.count", "3"],
            ["mode", "multiple"],
            ["items.getItemKey", null],
            ["shortcuts.enabled", 1],
            ["marquee.enabled", "true"],
            ["items.calculateColumnCount", false],
            ["marquee.collectIndicesInRect", false],
            [
                "items.selector",
                [],
            ],
            ["events.onEnter", true],
            ["events.onFocusRequest", null],
            ["events.onChange", 1],
            ["events.onError", "callback"],
        ]) {
            const previous = getConfigPath(f.engine.config, key);

            assert.throws(function () { setConfigPath(f.engine.config, key, value); }, TypeError);
            assert.equal(getConfigPath(f.engine.config, key), previous);
        }

        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.events.length, count);
    },
);
test(
    "selection collection and mode changes remain atomic when key resolution fails",
    function (t) {
        const cause = new Error("key unavailable");
        let fail = false;

        const provider = function (index) {
            if (fail && index === 1) {
                throw cause;
            }

            return index;
        };

        const f = createFixture(t, {
            items: {
                getItemKey: provider,
            },
        });

        f.engine.select(5);

        const before = f.engine.getState();
        const count = f.events.length;

        fail = true;
        f.engine.config.items.count = 3;

        assert.equal(f.errors.at(-1).metadata.cause, cause);
        assert.equal(f.engine.config.items.count, 6);

        const invalid = function () { throw cause; };

        f.engine.config.items.getItemKey = invalid;

        assert.equal(f.errors.at(-1).metadata.cause, cause);
        assert.equal(f.engine.config.items.getItemKey, provider);
        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.events.length, count);

        fail = false;

        f.engine.select(1, {
            meta: true,
        });

        const multiple = f.engine.getState();

        fail = true;

        assert.throws(function () { f.engine.config.mode = "single"; }, function (error) { return (error === cause); });
        assert.equal(f.engine.config.mode, "multi");
        assert.deepEqual(f.engine.getState(), multiple);
    },
);
test(
    "selection a provider cannot overwrite newer state during config reconciliation",
    function (t) {
        const f = createFixture(t);

        f.engine.select(5);

        const original = f.engine.config.items.getItemKey;
        let reenter = true;

        f.engine.config.items.getItemKey = function (index) {
            if (reenter) {
                reenter = false;

                f.engine.select(2);
            }

            return index;
        };

        assert.equal(f.engine.config.items.getItemKey, original);
        assert.deepEqual(f.engine.getState().selected, [2]);
        assert.equal(f.engine.getState().focused, 2);
    },
);
test(
    "selection config providers affect subsequent keyboard and marquee actions",
    function (t) {
        const f = createFixture(t);

        f.engine.config.items.calculateColumnCount = function () { return (3); };

        f.engine.select(1);
        f.key("ArrowDown");
        assert.equal(f.engine.getState().focused, 4);
        assert.deepEqual(f.engine.getState().selected, [1]);

        f.engine.config.marquee.collectIndicesInRect = function () { return ([1, 3]); };

        f.pointer("pointerdown");
        f.pointer("pointermove", 120, 130);
        assert.deepEqual(f.engine.getState().selected, [1, 3]);
        f.pointer("pointerup");

        f.engine.config.items.selector = ".item";
        f.engine.config.marquee.collectIndicesInRect = null;

        f.dispatch("focusin", {
            target: f.items[5],
        });
        assert.equal(f.engine.getState().focused, 5);
    },
);
test(
    "selection structural config keeps the latest writes until the marquee ends",
    function (t) {
        const f = createFixture(t, {
            marquee: {
                collectIndicesInRect: function () { return ([1, 5]); },
            },
        });

        f.engine.select(3);
        f.pointer("pointerdown");

        f.engine.config.items.count = 4;
        f.engine.config.items.count = 2;
        f.engine.config.mode = "single";

        assert.equal(f.engine.config.items.count, 2);
        assert.equal(f.engine.getState().count, 6);
        assert.equal(f.engine.getState().mode, "multi");
        f.pointer("pointermove", 120, 130);
        assert.deepEqual(f.engine.getState().selected, [1, 5]);
        f.pointer("pointerup");
        assert.equal(f.engine.getState().count, 2);
        assert.equal(f.engine.getState().mode, "single");
        assert.deepEqual(f.engine.getState().selected, [1]);
        assert.equal(f.engine.getState().marqueeing, false);
        assert.equal(f.captures.size, 0);
    },
);
test(
    "selection pending key and count updates reconcile as one collection",
    function (t) {
        const f = createFixture(t, {
            marquee: {
                collectIndicesInRect: function () { return ([1]); },
            },
        });

        f.pointer("pointerdown");
        f.pointer("pointermove", 120, 130);

        f.engine.config.items.count = 10;

        const provider = function (index) { return (index === 9 ? 1 : `new-${index}`); };

        f.engine.config.items.getItemKey = provider;

        f.pointer("pointerup");
        assert.equal(f.engine.config.items.count, 10);
        assert.equal(f.engine.config.items.getItemKey, provider);
        assert.deepEqual(f.engine.getState().selected, [1]);
    },
);
test(
    "selection disabling marquee cancels safely and releases pending settings",
    function (t) {
        const f = createFixture(t, {
            marquee: {
                collectIndicesInRect: function () { return ([1, 2]); },
            },
        });

        f.engine.select(5);
        f.pointer("pointerdown");
        f.pointer("pointermove", 120, 130);

        f.engine.config.mode = "single";
        f.engine.config.shortcuts.enabled = false;

        assert.equal(f.engine.getState().marqueeing, true);

        f.engine.config.marquee.enabled = false;

        assert.deepEqual(f.engine.getState().selected, [5]);
        assert.equal(f.engine.getState().mode, "single");
        assert.equal(f.engine.getState().marqueeing, false);
        assert.deepEqual(f.releaseCalls, [1]);
        assert.equal(f.captures.size, 0);
    },
);
test(
    "selection a failed deferred config change reports an error and preserves the applied collection",
    function (t) {
        let fail = false;
        const f = createFixture(t, {
            items: {
                getItemKey(index) {
                    if (fail && index === 1) {
                        throw new Error("key failed");
                    }

                    return index;
                },
            },
            marquee: {
                collectIndicesInRect: function () { return ([4]); },
            },
        });

        f.pointer("pointerdown");
        f.pointer("pointermove", 120, 130);

        f.engine.config.items.count = 3;
        fail = true;

        f.pointer("pointerup");
        assert.equal(f.engine.config.items.count, 6);
        assert.deepEqual(f.engine.getState().selected, [4]);
        assert.equal(f.engine.getState().marqueeing, false);
        assert.equal(f.errors.length, 1);
        assert.equal(f.errors[0].id, "selection-update-failed");
        assert.equal(f.errors[0].metadata.operation, "collection");

        fail = false;
        f.engine.config.items.count = 3;

        assert.deepEqual(f.engine.getState().selected, []);
    },
);
test(
    "selection live callbacks replace or remove the original handlers",
    function (t) {
        const f = createFixture(t);
        const states = [];
        const enters = [];
        const requests = [];
        const failures = [];

        f.engine.config.events.onChange = function (state) { return (states.push(state.selected)); };
        f.engine.config.events.onEnter = function (context) { return (enters.push(context.state.selected)); };
        f.engine.config.events.onFocusRequest = function (context) { return (requests.push(context.index)); };
        f.engine.config.events.onError = function (error) { return (failures.push(error.id)); };

        f.engine.select(3);
        f.key("Enter");
        f.key("ArrowRight");
        assert.deepEqual(states, [
            [3],
            [3],
        ]);
        assert.deepEqual(enters, [
            [3],
        ]);
        assert.deepEqual(requests, [4]);

        f.engine.config.items.calculateColumnCount = function () { throw new Error("columns unavailable"); };

        f.key("ArrowRight");
        assert.deepEqual(failures, ["selection-update-failed"]);
        assert.equal(f.errors.length, 0);

        f.engine.config.events.onChange = undefined;
        f.engine.config.events.onEnter = undefined;
        f.engine.config.events.onFocusRequest = undefined;
        f.engine.config.events.onError = undefined;

        f.engine.select(1);
        assert.equal(f.key("Enter").defaultPrevented, false);
        assert.deepEqual(states, [
            [3],
            [3],
            [3],
        ]);
        assert.equal(f.events.length, 1);
    },
);
test(
    "selection no-op config assignments during delivery do not recurse or starve subscribers",
    function (t) {
        const f = createFixture(t);
        const later = [];

        f.engine.subscribe(function () {
            f.engine.config.items.count = f.engine.config.items.count;
            f.engine.config.mode = f.engine.config.mode;
            f.engine.config.shortcuts.enabled = f.engine.config.shortcuts.enabled;
            f.engine.config.marquee.enabled = f.engine.config.marquee.enabled;
        });
        f.engine.subscribe(function (state) { return (later.push(state)); });
        f.engine.select(3);
        assert.equal(later.length, 1);
        assert.deepEqual(later[0], f.engine.getState());
        assert.equal(f.events.length, 2);
    },
);
test(
    "selection destruction discards protected config writes and ignores future assignments",
    function (t) {
        const f = createFixture(t);

        f.engine.select(4);

        const before = f.engine.getState();

        f.pointer("pointerdown");

        f.engine.config.items.count = 2;
        f.engine.config.mode = "single";

        f.engine.destroy();
        assert.equal(f.engine.config.items.count, 6);
        assert.equal(f.engine.config.mode, "multi");

        f.engine.config.items.count = -1;
        f.engine.config.marquee.enabled = false;
        f.engine.config.events.onChange = function () { return (assert.fail("destroyed callback")); };

        assert.deepEqual(f.engine.getState(), before);
        assert.equal(f.captures.size, 0);
    },
);
