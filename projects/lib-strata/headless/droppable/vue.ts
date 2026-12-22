import { computed, nextTick, shallowReadonly, shallowRef, toValue, watch, watchPostEffect } from "vue";
import type { MaybeRefOrGetter } from "vue";
import { createDroppable } from "./index.js";
import type { DroppableConfig, DroppableEngine, DroppableState } from "./index.js";

export interface UseDroppableOptions<TPayload, TTarget> {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>
    config: MaybeRefOrGetter<DroppableConfig<TPayload, TTarget>>
}

/** Bind the native drag engine to a Vue scope; targets use the engine's own binding API. */
export function useDroppable<TPayload = unknown, TTarget = unknown>(options: UseDroppableOptions<TPayload, TTarget>) {
    const engine = shallowRef<DroppableEngine<TPayload, TTarget> | null>(null);
    const state = shallowRef<DroppableState<TPayload, TTarget> | null>(null);
    const config = computed(function (): DroppableConfig<TPayload, TTarget> {
        const value = toValue(options.config);

        return {
            getPayload: value.getPayload,
            canDrop: value.canDrop,
            drag: value.drag && {
                threshold: value.drag.threshold,
                suppressClick: value.drag.suppressClick,
                autoScroll: value.drag.autoScroll,
            },
            events: value.events && {
                onDrop: value.events.onDrop,
                onChange: value.events.onChange,
                onError: value.events.onError,
            },
        };
    });

    watchPostEffect(async function (onCleanup) {
        const root = toValue(options.element);

        if (!root) return;

        let active = true;
        let instance: DroppableEngine<TPayload, TTarget> | null = null;
        let unsubscribe: (() => void) | undefined;

        onCleanup(function () {
            active = false;

            unsubscribe?.();
            instance?.destroy();

            engine.value = null;
            state.value = null;
        });
        await nextTick();

        if (!active) return;

        instance = createDroppable<TPayload, TTarget>({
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
