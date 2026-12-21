import assert from "node:assert/strict";
import { test } from "node:test";
import { createHotkeys } from "workspace-packages/ui-engines/hotkeys";
import type { HotkeyBinding, HotkeyContext, HotkeysConfig, HotkeysError } from "workspace-packages/ui-engines/hotkeys";
import { KeyboardTarget } from "#ui-engines/hotkeys/tests/helpers";

test(
    "construction is SSR-safe and state is stable until something changes",
    function () {
        const engine = createHotkeys({
            config: {},
        });
        const state = engine.getState();

        assert.equal(state.listening, false);
        assert.equal(state, engine.getState());
        assert.deepEqual(state.bindings, []);
        assert.deepEqual(state.scopes, [
            {
                name: "global",
                exclusive: false,
            },
        ]);
        engine.destroy();
        assert.equal(engine.getState().destroyed, true);
    },
);

test(
    "mod selects the target platform and calls save with a prevented event",
    function (t) {
        for (const platform of ["MacIntel", "Linux"]) {
            const target = new KeyboardTarget();

            target.ownerDocument.defaultView.navigator.platform = platform;
            const calls: HotkeyContext[] = [];
            const engine = createHotkeys({
                config: {
                    input: {
                        target: target.target,
                    },
                },
                bindings: [
                    {
                        id: "save",
                        keys: "mod+s",

                        handler: function (context) { calls.push(context); },
                    },
                ],
            });

            t.after(engine.destroy);

            const event = target.key("s", {
                metaKey: platform === "MacIntel",
                ctrlKey: platform === "Linux",
            });

            assert.equal(calls.length, 1);
            assert.equal(calls[0].event, event);
            assert.equal(calls[0].shortcut, "mod+s");
            assert.equal(calls[0].id, "save");
            assert.equal(event.defaultPrevented, true);
            assert.equal(target.key("s", {
                metaKey: platform === "Linux",
                ctrlKey: platform === "MacIntel",
            }).defaultPrevented, false);
            assert.equal(calls.length, 1);
        }
    },
);

test(
    "aliases, alternatives, case, exact modifiers, and literal symbols match",
    function (t) {
        const target = new KeyboardTarget();
        let calls = 0;
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: ["Command + S", "ctrl+s", "escape", "?", "plus", "space"],

                    handler: function () { calls++; },
                },
            ],
        });

        t.after(engine.destroy);

        for (const event of [
            target.key("S", {
                metaKey: true,
            }),
            target.key("s", {
                ctrlKey: true,
            }),
            target.key("Escape"),
            target.key("?", {
                shiftKey: true,
            }),
            target.key("+", {
                shiftKey: true,
            }),
            target.key(" "),
        ]) {
            assert.equal(event.defaultPrevented, true);
        }

        assert.equal(calls, 6);
        assert.equal(target.key("S", {
            ctrlKey: true,
            shiftKey: true,
        }).defaultPrevented, false);
        assert.equal(target.key("s", {
            ctrlKey: true,
            altKey: true,
        }).defaultPrevented, false);
        assert.equal(target.key("s", {
            ctrlKey: true,
            metaKey: true,
        }).defaultPrevented, false);
    },
);

test(
    "conditions run only after a match and false falls through without consuming input",
    function (t) {
        const target = new KeyboardTarget();
        const calls: string[] = [];
        let dirty = false;
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: "ctrl+s",

                    when: function () {
                        calls.push("condition");

                        return dirty;
                    },

                    handler: function () { calls.push("save"); },
                },
                {
                    id: "fallback",
                    keys: "ctrl+s",
                    preventDefault: false,

                    handler: function () { calls.push("fallback"); },
                },
            ],
        });

        t.after(engine.destroy);
        target.key("x");
        assert.deepEqual(calls, []);
        assert.equal(target.key("s", {
            ctrlKey: true,
        }).defaultPrevented, false);
        assert.deepEqual(calls, ["condition", "fallback"]);

        dirty = true;

        assert.equal(target.key("s", {
            ctrlKey: true,
        }).defaultPrevented, true);
        assert.deepEqual(calls, ["condition", "fallback", "condition", "save"]);
    },
);

test(
    "typing and control filters inspect the composed path and are independently overridable",
    function (t) {
        const root = new KeyboardTarget();
        const input = new KeyboardTarget();

        input.localName = "input";
        const button = new KeyboardTarget();

        button.localName = "button";
        const nested = new KeyboardTarget();
        const engine = createHotkeys({
            config: {
                input: {
                    target: root.target,
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: "ctrl+s",

                    handler: function () {},
                },
            ],
        });

        t.after(engine.destroy);
        assert.equal(root.key("s", {
            ctrlKey: true,
            path: [input, root],
        }).defaultPrevented, false);
        assert.equal(root.key("s", {
            ctrlKey: true,
            path: [nested, button, root],
        }).defaultPrevented, false);
        engine.update("save", {
            allowInEditable: true,
        });
        assert.equal(root.key("s", {
            ctrlKey: true,
            path: [input, root],
        }).defaultPrevented, true);
        assert.equal(root.key("s", {
            ctrlKey: true,
            path: [button, root],
        }).defaultPrevented, false);
        engine.update("save", {
            allowInControls: true,
        });
        assert.equal(root.key("s", {
            ctrlKey: true,
            path: [nested, button, root],
        }).defaultPrevented, true);
    },
);

test(
    "editable inheritance, explicit false, and ARIA widgets retain native keyboard input",
    function (t) {
        const root = new KeyboardTarget();
        const editor = new KeyboardTarget();

        editor.attributes.set("contenteditable", "true");

        const child = new KeyboardTarget();
        const engine = createHotkeys({
            config: {
                input: {
                    target: root.target,
                },
            },
            bindings: [
                {
                    id: "shortcut",
                    keys: "s",

                    handler: function () {},
                },
            ],
        });

        t.after(engine.destroy);
        assert.equal(root.key("s", {
            path: [child, editor, root],
        }).defaultPrevented, false);
        child.attributes.set("contenteditable", "false");
        assert.equal(root.key("s", {
            path: [child, editor, root],
        }).defaultPrevented, true);
        child.attributes.set("role", "textbox");
        assert.equal(root.key("s", {
            path: [child, root],
        }).defaultPrevented, false);
        child.attributes.set("role", "slider");
        assert.equal(root.key("s", {
            path: [child, root],
        }).defaultPrevented, false);
    },
);

test(
    "repeat, composition, AltGraph, and already handled events do not trigger accidentally",
    function (t) {
        const target = new KeyboardTarget();
        let calls = 0;
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: "ctrl+s",

                    handler: function () { calls++; },
                },
            ],
        });

        t.after(engine.destroy);

        for (const input of [
            {
                repeat: true,
            },
            {
                isComposing: true,
            },
            {
                altGraph: true,
            },
            {
                keyCode: 229,
            },
            {
                prevented: true,
            },
        ]) target.key("s", Object.assign({
            ctrlKey: true,
        }, input));

        for (const key of ["Dead", "Process", "Unidentified"]) target.key(key, {
            ctrlKey: true,
        });

        assert.equal(calls, 0);
        engine.update("save", {
            repeat: true,
        });
        assert.equal(target.key("s", {
            ctrlKey: true,
            repeat: true,
        }).defaultPrevented, true);
        assert.equal(calls, 1);
        engine.update("save", {
            enabled: false,
        });
        assert.equal(target.key("s", {
            ctrlKey: true,
        }).defaultPrevented, false);
    },
);

test(
    "scopes prefer the newest context and exclusive scopes block unmatched global shortcuts",
    function (t) {
        const target = new KeyboardTarget();
        const calls: string[] = [];
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
            bindings: [
                {
                    id: "global",
                    keys: "escape",

                    handler: function () { calls.push("global"); },
                },
                {
                    id: "dialog",
                    keys: "escape",
                    scope: "dialog",

                    handler: function () { calls.push("dialog"); },
                },
            ],
        });

        t.after(engine.destroy);
        target.key("Escape");

        const leaveEditor = engine.pushScope("editor");

        target.key("Escape");

        const leaveDialog = engine.pushScope("dialog", {
            exclusive: true,
        });

        target.key("Escape");
        engine.update("dialog", {
            when: function () { return false; },
        });
        assert.equal(target.key("Escape").defaultPrevented, false);
        leaveEditor();
        leaveDialog();
        leaveDialog();
        target.key("Escape");
        assert.deepEqual(calls, ["global", "global", "dialog", "global"]);
        assert.deepEqual(engine.getState().scopes, [
            {
                name: "global",
                exclusive: false,
            },
        ]);
    },
);

test(
    "repeated scope names do not evaluate a binding twice or bypass an exclusive boundary",
    function (t) {
        const target = new KeyboardTarget();
        let conditions = 0;
        let globals = 0;
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
            bindings: [
                {
                    id: "dialog",
                    scope: "dialog",
                    keys: "s",

                    when: function () {
                        conditions++;
                        return false;
                    },

                    handler: function () {},
                },
                {
                    id: "global",
                    keys: "s",

                    handler: function () { globals++; },
                },
            ],
        });

        t.after(engine.destroy);
        engine.pushScope("dialog", {
            exclusive: true,
        });
        engine.pushScope("dialog");
        target.key("s");
        assert.equal(conditions, 1);
        assert.equal(globals, 0);
    },
);

test(
    "updates are atomic, preserve registration order, and do not let old disposers remove replacements",
    function (t) {
        const target = new KeyboardTarget();
        const calls: string[] = [];
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
        });

        t.after(engine.destroy);

        const dispose = engine.register({
            id: "save",
            keys: "s",

            handler: function () { calls.push("first"); },
        });

        engine.register({
            id: "other",
            keys: "s",

            handler: function () { calls.push("second"); },
        });

        const state = engine.getState();

        assert.throws(
            function () {
                engine.update("save", {
                    keys: "ctrl+",
                });
            },
            TypeError,
        );
        assert.equal(engine.getState(), state);
        assert.equal(engine.update("save", {
            keys: "s",
        }), false);
        assert.equal(engine.update("missing", {
            keys: "s",
        }), false);
        engine.update("save", {
            label: "Save",
        });
        target.key("s");
        assert.deepEqual(calls, ["first"]);
        dispose();
        engine.register({
            id: "save",
            keys: "x",

            handler: function () { calls.push("replacement"); },
        });
        dispose();
        target.key("x");
        assert.deepEqual(calls, ["first", "replacement"]);
        engine.update("save", {
            keys: [],
        });
        assert.equal(target.key("x").defaultPrevented, false);
    },
);

test(
    "malformed bindings fail before registration and cannot leak listeners during construction",
    function () {
        const target = new KeyboardTarget();

        const handler = function () {};

        for (const keys of ["", "ctrl", "ctrl+", "ctrl+ctrl+s", "mod+cmd+s", "g h", "constructor", "__proto__", "wat+s"]) {
            assert.throws(
                function () {
                    createHotkeys({
                        config: {
                            input: {
                                target: target.target,
                            },
                        },
                        bindings: [
                            {
                                id: "save",
                                keys: keys,
                                handler: handler,
                            },
                        ],
                    });
                },
                TypeError,
            );
            assert.equal(target.listeners.size, 0);
        }

        assert.throws(
            function () {
                createHotkeys({
                    config: {},
                    bindings: [
                        {
                            id: "same",
                            keys: "s",
                            handler: handler,
                        },
                        {
                            id: "same",
                            keys: "x",
                            handler: handler,
                        },
                    ],
                });
            },
            /Duplicate/u,
        );
        assert.throws(
            function () {
                createHotkeys({
                    config: {},
                    bindings: [
                        {
                            id: "save",
                            keys: "s",
                            handler: handler,
                            enabled: "yes",
                        } as unknown as HotkeyBinding,
                    ],
                });
            },
            TypeError,
        );
    },
);

test(
    "configuration changes move one listener, disable processing, and validate whole groups",
    function (t) {
        const first = new KeyboardTarget();
        const second = new KeyboardTarget();
        const engine = createHotkeys({
            config: {
                input: {
                    target: first.target,
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: "s",

                    handler: function () {},
                },
            ],
        });

        t.after(engine.destroy);
        assert.equal(first.listeners.size, 1);

        const initial = engine.getState();

        assert.throws(
            function () {
                engine.config.input = {
                    target: second.target,
                    enabled: "yes",
                } as unknown as typeof engine.config.input;
            },
            TypeError,
        );
        assert.equal(engine.getState(), initial);
        assert.equal(first.listeners.size, 1);
        assert.equal(second.listeners.size, 0);

        engine.config.input.target = second.target;

        assert.equal(first.listeners.size, 0);
        assert.equal(second.listeners.size, 1);
        assert.equal(first.key("s").defaultPrevented, false);
        assert.equal(second.key("s").defaultPrevented, true);

        engine.config.input.target = second.target;

        assert.equal(second.listeners.size, 1);

        engine.config.input.enabled = false;

        assert.equal(second.listeners.size, 0);
        assert.equal(engine.getState().listening, false);

        engine.config.input.enabled = true;

        assert.equal(second.listeners.size, 1);

        engine.config.input.target = null;

        assert.equal(second.listeners.size, 0);
    },
);

test(
    "binding and configuration validation reject unknown fields and capture caller-owned arrays",
    function (t) {
        const keys = ["s"];
        const engine = createHotkeys({
            config: {},
            bindings: [
                {
                    id: "save",
                    keys: keys,

                    handler: function () {},
                },
            ],
        });

        t.after(engine.destroy);
        keys.push("x");
        assert.deepEqual(engine.getState().bindings[0].keys, ["s"]);
        assert.throws(
            function () {
                engine.update("save", {
                    id: "changed",
                } as unknown as Partial<HotkeyBinding>);
            },
            /Unknown/u,
        );
        assert.throws(
            function () {
                engine.config.input = {
                    surprise: true,
                } as unknown as typeof engine.config.input;
            },
            /Unknown/u,
        );
        assert.throws(
            function () {
                createHotkeys({
                    config: {
                        unknown: true,
                    } as unknown as HotkeysConfig,
                });
            },
            /Unknown/u,
        );
        assert.throws(function () { engine.pushScope("global"); }, TypeError);
    },
);

test(
    "snapshots are immutable, omit application functions and DOM references, and format the platform",
    function (t) {
        const target = new KeyboardTarget();
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                    platform: "standard",
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: "mod+shift+s",

                    handler: function () {},
                },
            ],
        });

        t.after(engine.destroy);

        const initial = engine.getState();

        assert.equal(Object.isFrozen(initial), true);
        assert.equal(Object.isFrozen(initial.bindings[0].shortcuts[0]), true);
        assert.equal(Object.isFrozen(target), false);
        assert.equal("handler" in initial.bindings[0], false);
        assert.equal("target" in initial.config.input, false);
        assert.equal(initial.bindings[0].shortcuts[0].formatted, "Ctrl+Shift+S");
        assert.equal(initial.bindings[0].shortcuts[0].ariaKeyShortcuts, "Control+Shift+S");

        engine.config.input.platform = "mac";

        assert.equal(engine.getState().bindings[0].shortcuts[0].formatted, "⇧⌘S");
        assert.equal(engine.getState().bindings[0].shortcuts[0].spoken, "Shift plus Command plus S");
        assert.equal(initial.platform, "standard");
        assert.equal(initial.bindings[0].shortcuts[0].formatted, "Ctrl+Shift+S");
    },
);

test(
    "handler throws and promise rejections reach onError, while failures in conditions allow fallback",
    async function (t) {
        const target = new KeyboardTarget();
        const errors: HotkeysError[] = [];
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
                events: {
                    onError: function (error) { errors.push(error); },
                },
            },
            bindings: [
                {
                    id: "condition",
                    keys: "s",

                    when: function () { throw new Error("Condition"); },

                    handler: function () { assert.fail(); },
                },
                {
                    id: "sync",
                    keys: "s",

                    handler: function () { throw new Error("Sync"); },
                },
                {
                    id: "async",
                    keys: "a",

                    handler: async function () { throw new Error("Async"); },
                },
            ],
        });

        t.after(engine.destroy);
        assert.equal(target.key("s").defaultPrevented, true);
        target.key("a");
        await Promise.resolve();
        assert.deepEqual(errors.map(function (error) { return [error.id, error.message, error.metadata?.bindingId]; }), [
            ["condition-failed", "Condition", "condition"],
            ["handler-failed", "Sync", "sync"],
            ["handler-failed", "Async", "async"],
        ]);
    },
);

test(
    "mutations inside conditions cannot execute stale bindings or consume the event",
    function (t) {
        for (const action of ["remove", "destroy", "disable", "scope", "replace"]) {
            const target = new KeyboardTarget();
            let calls = 0;
            const engine = createHotkeys({
                config: {
                    input: {
                        target: target.target,
                    },
                },
            });

            t.after(engine.destroy);
            engine.register({
                id: "save",
                keys: "s",

                handler: function () { calls++; },

                when: function () {
                    if (action === "remove") {
                        engine.unregister("save");
                    }

                    if (action === "destroy") {
                        engine.destroy();
                    }

                    if (action === "disable") {
                        engine.config.input.enabled = false;
                    }

                    if (action === "scope") {
                        engine.pushScope("dialog", {
                            exclusive: true,
                        });
                    }

                    if (action === "replace") {
                        engine.update("save", {
                            keys: "x",
                        });
                    }

                    return true;
                },
            });
            assert.equal(target.key("s").defaultPrevented, false, action);
            assert.equal(calls, 0, action);
        }
    },
);

test(
    "notifications are current, callback-only changes do not emit, and destruction is inert",
    function () {
        const target = new KeyboardTarget();
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
            },
        });
        let notifications = 0;

        engine.subscribe(function () { notifications++; });

        engine.config.events.onError = function () {};

        assert.equal(notifications, 0);
        engine.register({
            id: "save",
            keys: "s",

            handler: function () {},
        });
        assert.equal(notifications, 1);

        engine.config.events.onChange = function () { engine.destroy(); };

        engine.update("save", {
            label: "Save",
        });
        assert.equal(notifications, 1);
        assert.equal(target.listeners.size, 0);
        engine.destroy();

        engine.config.input.enabled = true;
        engine.config.input.target = target.target;

        engine.register({
            id: "later",
            keys: "s",

            handler: function () { assert.fail(); },
        })();
        engine.pushScope("later")();
        assert.equal(engine.update("save", {
            enabled: true,
        }), false);
        assert.equal(engine.unregister("save"), false);
        assert.deepEqual(engine.getState().bindings, []);
        assert.deepEqual(engine.getState().scopes, []);
        assert.equal(engine.getState().listening, false);
    },
);

test(
    "late rejected actions after destruction are handled without callbacks",
    async function () {
        const target = new KeyboardTarget();
        let reject: ((cause: unknown) => void) | undefined;
        const pending = new Promise<void>(function (_resolve, rejectPromise) { reject = rejectPromise; });
        const engine = createHotkeys({
            config: {
                input: {
                    target: target.target,
                },
                events: {
                    onError: function () { assert.fail("Destroyed engine reported an error"); },
                },
            },
            bindings: [
                {
                    id: "save",
                    keys: "s",

                    handler: function () { return pending; },
                },
            ],
        });

        target.key("s");
        engine.destroy();
        reject!(new Error("late"));
        await Promise.resolve();
    },
);
