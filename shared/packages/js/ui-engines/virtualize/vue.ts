import {computed, nextTick, shallowReadonly, shallowRef, toValue, watch, watchPostEffect} from 'vue';
import type {MaybeRefOrGetter} from 'vue';
import {createVirtualizer} from 'workspace-packages/ui-engines/virtualize';
import type {VirtualizerConfig, VirtualizerEngine, VirtualizerState} from 'workspace-packages/ui-engines/virtualize';

export interface UseVirtualizerOptions<T> {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>;
    config: MaybeRefOrGetter<VirtualizerConfig<T>>;
}

/** Bind a virtualizer to a Vue scope. Supply reactive configuration through a ref or getter. */
export function useVirtualizer<T = never>(options: UseVirtualizerOptions<T>) {
    const engine = shallowRef<VirtualizerEngine<T> | null>(null);
    const state = shallowRef<VirtualizerState<T> | null>(null);
    const config = computed(function (): VirtualizerConfig<T> {
        const value = toValue(options.config);
        return {
            ...value,
            // Track collection edits without traversing or copying application-owned item objects.
            items: value.items && {...value.items, data: value.items.data?.slice()},
            layout: value.layout && {...value.layout},
            viewport: value.viewport && {...value.viewport},
            events: value.events && {...value.events},
        };
    });

    // Defer the first getter read until the consumer has finished constructing its state.
    watchPostEffect(async function (onCleanup) {
        const element = toValue(options.element);
        if (!element) return;

        let active = true;
        let instance: VirtualizerEngine<T> | null = null;

        onCleanup(function () {
            active = false;
            instance?.destroy();
            engine.value = null;
            state.value = null;
        });

        // Clear the previous instance's rendered rows and sizing before measuring the replacement.
        await nextTick();
        if (!active) return;

        const current = config.value;
        instance = createVirtualizer<T>({
            element: element,
            config: {
                ...current,
                events: {
                    ...current.events,
                    onChange: function (value) {
                        if (!active) return;
                        state.value = value;
                        const callback = config.value.events?.onChange;
                        callback?.(value);
                    },
                },
            },
        });

        // A consumer callback can dispose the scope during construction.
        if (!active) {
            instance.destroy();
            return;
        }

        engine.value = instance;
    });

    watch(function () {return engine.value ? config.value : null;}, function (value) {
        const instance = engine.value;
        if (!instance || !value) return;

        Object.assign(instance.config, {
            ...value,
            events: {...value.events, onChange: instance.config.events.onChange},
        });
    }, {flush: 'post'});

    return {engine: shallowReadonly(engine), state: shallowReadonly(state)};
}
