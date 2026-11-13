import {computed, shallowReadonly, shallowRef, toValue, watch} from 'vue';
import type {MaybeRefOrGetter} from 'vue';
import {createDroppable} from 'workspace-packages/ui-engines/droppable';
import type {DroppableConfig, DroppableEngine, DroppableState, DroppableTargetBinding} from 'workspace-packages/ui-engines/droppable';

export interface UseDroppableOptions<TPayload, TTarget> {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>;
    config: MaybeRefOrGetter<DroppableConfig<TPayload, TTarget>>;
    targets?: MaybeRefOrGetter<DroppableTargetBinding<TTarget> | null | undefined>;
}

/** Keep one drag engine per root element and dispose bindings with the Vue scope. */
export function useDroppable<TPayload = unknown, TTarget = unknown>(options: UseDroppableOptions<TPayload, TTarget>) {
    const engine = shallowRef<DroppableEngine<TPayload, TTarget> | null>(null);
    const state = shallowRef<DroppableState<TPayload, TTarget> | null>(null);
    const config = computed(function (): DroppableConfig<TPayload, TTarget> {
        const value = toValue(options.config);
        return {...value, drag: value.drag && {...value.drag}, events: value.events && {...value.events}};
    });
    const targets = computed(function () {
        const value = toValue(options.targets);
        return value && {...value, attributes: value.attributes?.slice()};
    });

    watch(function () {return toValue(options.element);}, function (root, _, onCleanup) {
        if (!root) return;

        let active = true;
        let instance: DroppableEngine<TPayload, TTarget> | null = null;
        onCleanup(function () {
            active = false;
            instance?.destroy();
            engine.value = null;
            state.value = null;
        });

        const current = config.value;
        instance = createDroppable<TPayload, TTarget>({
            element: root,
            config: {
                ...current,
                drag: {suppressClick: true, ...current.drag},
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

        if (!active) {
            instance.destroy();
            return;
        }
        engine.value = instance;
    }, {immediate: true, flush: 'post'});

    watch(config, function (value) {
        const instance = engine.value;
        if (!instance) return;

        Object.assign(instance.config, {
            ...value,
            drag: {suppressClick: true, ...value.drag},
            events: {...value.events, onChange: instance.config.events.onChange},
        });
    }, {flush: 'post'});

    watch([engine, targets], function ([instance, binding], _, onCleanup) {
        if (instance && binding) onCleanup(instance.bindTargets(binding));
    }, {immediate: true, flush: 'post'});

    return {engine: shallowReadonly(engine), state: shallowReadonly(state)};
}
