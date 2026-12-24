import { computed, getCurrentScope, onScopeDispose, shallowReadonly, shallowRef, toValue, watch } from "vue";
import type { MaybeRefOrGetter } from "vue";
import { createHotkeys } from "#headless/hotkeys/index.js";
import type { HotkeyBinding, HotkeysConfig, HotkeysEngine, HotkeysState } from "#headless/hotkeys/index.js";
import { captureHotkeysConfig } from "#headless/hotkeys/configuration.js";

export interface UseHotkeysOptions {
    config: MaybeRefOrGetter<HotkeysConfig>
    bindings?: readonly HotkeyBinding[]
}

/** One engine per Vue scope; source configuration changes preserve registered bindings. */
function createHotkeysAdapter(options: UseHotkeysOptions) {
    if (!getCurrentScope()) {
        throw new TypeError(`useHotkeys requires an active Vue scope.`);
    }

    const config = computed(function () { return captureHotkeysConfig(toValue(options.config)); });
    const instance = createHotkeys({
        config: config.value,
        bindings: options.bindings,
    });
    const engine = shallowRef<HotkeysEngine | null>(instance);
    const state = shallowRef<HotkeysState | null>(instance.getState());
    const unsubscribe = instance.subscribe(function (value) { state.value = value; });
    const destroyEngine = instance.destroy;
    let disposed = false;

    instance.destroy = removeInstance;

    const stopWatching = watch(
        config,
        function (value, previous) {
            if (disposed) return;

            const events = getChanges(value.events, previous.events);
            const input = getChanges(value.input, previous.input);

            captureHotkeysConfig({
                events: Object.assign({}, instance.config.events, events),
                input: Object.assign({}, instance.config.input, input),
            });

            if (events) instance.config.events = events;

            if (!disposed && config.value === value && input) {
                instance.config.input = input;
            }
        },
        {
            flush: "sync",
        },
    );

    onScopeDispose(removeInstance);

    function removeInstance(): void {
        if (disposed) return;

        disposed = true;

        stopWatching();
        unsubscribe();
        destroyEngine();

        engine.value = null;
        state.value = null;
    }

    return {
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
    };
}

/** Omitted or unchanged source fields preserve direct engine configuration writes. */
function getChanges<T extends object>(value: T | undefined, previous: T | undefined): Partial<T> | undefined {
    if (!value) return undefined;

    const changes: Partial<T> = {};

    for (const key of Object.keys(value) as Array<keyof T>) {
        if (!previous || !Object.hasOwn(previous, key) || !Object.is(value[key], previous[key])) {
            changes[key] = value[key];
        }
    }

    return Object.keys(changes).length ? changes : undefined;
}

export { createHotkeysAdapter as useHotkeys };
