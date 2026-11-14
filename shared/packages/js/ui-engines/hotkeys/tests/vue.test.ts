import assert from "node:assert/strict";
import { test } from "node:test";
import { effectScope, ref, shallowRef } from "vue";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import { KeyboardTarget } from "#ui-engines/hotkeys/tests/helpers";

test(
    "Vue creates one engine, follows root changes, and reads current conditions",
    function (t) {
        const scope = effectScope();

        t.after(function () { scope.stop(); });

        const first = new KeyboardTarget();
        const second = new KeyboardTarget();
        const root = shallowRef(first.target);
        const hasChanges = ref(false);
        let saves = 0;
        const result = scope.run(function () {
            return useHotkeys({
                config: function () {
                    return {
                        input: {
                            target: root.value,
                        },
                    };
                },

                bindings: [
                    {
                        id: "save",
                        label: "Save note",
                        keys: "mod+s",

                        when: function () { return hasChanges.value; },

                        allowInEditable: true,
                        allowInControls: true,

                        handler: function () { saves++; },
                    },
                ],
            });
        })!;
        const engine = result.engine.value;

        first.key("s", {
            ctrlKey: true,
        });
        assert.equal(saves, 0);

        hasChanges.value = true;

        first.key("s", {
            ctrlKey: true,
        });
        assert.equal(saves, 1);

        root.value = second.target;

        assert.equal(result.engine.value, engine);
        assert.equal(first.listeners.size, 0);
        assert.equal(second.listeners.size, 1);
        first.key("s", {
            ctrlKey: true,
        });
        second.key("s", {
            ctrlKey: true,
        });
        assert.equal(saves, 2);
        assert.equal(result.state.value?.bindings[0].id, "save");
        scope.stop();
        assert.equal(second.listeners.size, 0);
        assert.equal(result.engine.value, null);
        assert.equal(result.state.value, null);
    },
);

test(
    "unchanged Vue configuration fields preserve direct writes and callbacks update before settings",
    function (t) {
        const scope = effectScope();

        t.after(function () { scope.stop(); });

        const first = new KeyboardTarget();
        const second = new KeyboardTarget();
        const root = shallowRef(first.target);
        const enabled = ref(true);
        const calls: string[] = [];
        const result = scope.run(function () {
            return useHotkeys({
                config: function () {
                    const name = root.value === first.target ? "first" : "second";

                    return {
                        input: {
                            target: root.value,
                            enabled: enabled.value,
                        },
                        events: {
                            onChange: function () { calls.push(name); },
                        },
                    };
                },
            });
        })!;

        result.engine.value!.config.input.enabled = false;
        calls.length = 0;
        root.value = second.target;

        assert.deepEqual(calls, ["second"]);
        assert.equal(result.engine.value!.config.input.enabled, false);
        assert.equal(second.listeners.size, 0);

        enabled.value = false;
        enabled.value = true;

        assert.equal(second.listeners.size, 1);
    },
);

test(
    "manual Vue destruction stops watchers and safely allows later scope disposal",
    function () {
        const scope = effectScope();
        const first = new KeyboardTarget();
        const second = new KeyboardTarget();
        const root = shallowRef(first.target);
        const result = scope.run(function () {
            return useHotkeys({
                config: function () {
                    return {
                        input: {
                            target: root.value,
                        },
                    };
                },
            });
        })!;
        const engine = result.engine.value!;

        engine.destroy();

        root.value = second.target;

        engine.destroy();
        scope.stop();
        assert.equal(first.listeners.size, 0);
        assert.equal(second.listeners.size, 0);
        assert.equal(result.engine.value, null);
        assert.equal(result.state.value, null);
    },
);

test(
    "Vue accepts a null initial root and requires an active scope",
    function () {
        assert.throws(
            function () {
                useHotkeys({
                    config: {},
                });
            },
            /active Vue scope/u,
        );

        const scope = effectScope();
        const target = new KeyboardTarget();
        const root = shallowRef<typeof target.target | null>(null);
        const result = scope.run(function () {
            return useHotkeys({
                config: function () {
                    return {
                        input: {
                            target: root.value,
                        },
                    };
                },
            });
        })!;

        assert.equal(result.state.value?.listening, false);

        root.value = target.target;

        assert.equal(result.state.value?.listening, true);
        scope.stop();
        assert.equal(target.listeners.size, 0);
    },
);
