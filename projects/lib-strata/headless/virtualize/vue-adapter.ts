import { computed, nextTick, shallowReadonly, shallowRef, toValue, watch, watchPostEffect } from "vue";
import type { MaybeRefOrGetter } from "vue";
import { createVirtualizer } from "./index.js";
import type { VirtualizerConfig, VirtualizerEngine, VirtualizerState } from "./index.js";

export interface UseVirtualizerOptions<T> {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>
    config: MaybeRefOrGetter<VirtualizerConfig<T>>
}

/** Bind the native virtualizer to a Vue scope without changing its configuration contract. */
export function useVirtualizer<T = never>(options: UseVirtualizerOptions<T>) {
    const engine = shallowRef<VirtualizerEngine<T> | null>(null);
    const state = shallowRef<VirtualizerState<T> | null>(null);
    const config = computed(function (): VirtualizerConfig<T> {
        const value = toValue(options.config);

        return {

            // Track collection edits without traversing or copying item objects.
            items: value.items && {
                data: value.items.data?.slice(),
                count: value.items.count,
                getItemKey: value.items.getItemKey,
            },
            layout: value.layout && {
                strategy: value.layout.strategy,
                threshold: value.layout.threshold,
            },
            viewport: value.viewport && {
                scrollElement: value.viewport.scrollElement,
                overscan: value.viewport.overscan,
            },
            events: value.events && {
                onChange: value.events.onChange,
                onError: value.events.onError,
            },
        };
    });

    watchPostEffect(async function (onCleanup) {
        const root = toValue(options.element);

        if (!root) return;

        let active = true;
        let instance: VirtualizerEngine<T> | null = null;
        let unsubscribe: (() => void) | undefined;

        onCleanup(function () {
            active = false;

            unsubscribe?.();
            instance?.destroy();

            engine.value = null;
            state.value = null;
        });

        // Clear previous virtual rows before measuring a replacement element.
        await nextTick();

        if (!active) return;

        instance = createVirtualizer<T>({
            element: root,
            config: config.value,
        });

        if (!active) {
            instance.destroy();

            return;
        }

        unsubscribe = instance.subscribe(function (value) { state.value = value; });
        engine.value = instance;
        state.value = instance.getState();
    });

    watch(
        function () { return engine.value ? config.value : null; },
        function (value) {
            if (value && engine.value) {
                Object.assign(engine.value.config, value);
            }
        },
        {
            flush: "post",
        },
    );

    return {
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
    };
}
