import {computed, onScopeDispose, shallowReadonly, shallowRef, toValue, watch} from 'vue';
import type {MaybeRefOrGetter} from 'vue';
import {createSelection} from 'workspace-packages/ui-engines/selection';
import type {SelectionConfig, SelectionEngine, SelectionState} from 'workspace-packages/ui-engines/selection';
import type {VirtualizerEngine, VirtualizerState} from 'workspace-packages/ui-engines/virtualize';

export interface SelectionVirtualizer {
    engine: Pick<VirtualizerEngine, 'scrollToIndex' | 'getIndicesInRect'> | null;
    state: Pick<VirtualizerState, 'columns'> | null;
}

export type SelectionVueConfig<TKey> = Omit<SelectionConfig<TKey>, 'items'> & {
    items?: Omit<NonNullable<SelectionConfig<TKey>['items']>, 'count' | 'getItemKey'>;
};

export interface UseSelectionOptions<T, TKey> {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>;
    items: MaybeRefOrGetter<readonly T[]>;
    getItemKey: (item: T, index: number) => TKey;
    config?: MaybeRefOrGetter<SelectionVueConfig<TKey>>;
    virtualizer?: MaybeRefOrGetter<SelectionVirtualizer | null | undefined>;
}

/** Preserve selection across element changes; synchronize collections by stable key snapshots. */
export function useSelection<T, TKey = string | number>(options: UseSelectionOptions<T, TKey>) {
    const element = computed(function () {return toValue(options.element) ?? null;});
    const config = computed(function (): SelectionVueConfig<TKey> {return toValue(options.config) ?? {};});
    const virtualizer = computed(function () {return toValue(options.virtualizer);});
    const keys = computed(function () {return toValue(options.items).map(options.getItemKey);});
    const engine = shallowRef<SelectionEngine<TKey> | null>(null);
    const state = shallowRef<SelectionState<TKey> | null>(null);
    const pendingFocus = shallowRef<number | null>(null);
    let disposed = false;

    const settings = computed(function (): SelectionConfig<TKey> {
        const current = config.value;
        const collection = keys.value;
        const virtual = virtualizer.value;

        return {
            ...current,
            items: {
                ...current.items,
                count: collection.length,
                getItemKey: function (index) {return collection[index];},
                calculateColumnCount: virtual
                    ? function () {return virtualizer.value?.state?.columns ?? 1;}
                    : current.items?.calculateColumnCount ?? function () {return 1;},
            },
            click: {delegate: true, ...current.click},
            shortcuts: current.shortcuts && {...current.shortcuts, page: current.shortcuts.page && {...current.shortcuts.page}},
            marquee: {
                ...current.marquee,
                collectIndicesInRect: virtual
                    ? function (rect) {return virtualizer.value?.engine?.getIndicesInRect(rect) ?? [];}
                    : current.marquee?.collectIndicesInRect ?? null,
            },
            events: {
                ...current.events,
                onChange: function (value) {
                    if (disposed) return;
                    state.value = value;
                    if (pendingFocus.value !== value.focused) pendingFocus.value = null;
                    const callback = config.value.events?.onChange;
                    callback?.(value);
                },
                onFocusRequest: function (request) {
                    if (virtualizer.value) pendingFocus.value = request.index;
                    const callback = config.value.events?.onFocusRequest;
                    callback?.(request);
                },
            },
        };
    });

    onScopeDispose(function () {
        disposed = true;
        pendingFocus.value = null;
        engine.value?.destroy();
        engine.value = null;
        state.value = null;
    });

    watch([element, settings], function ([root, current]) {
        pendingFocus.value = null;
        const instance = engine.value;

        if (instance) {
            Object.assign(instance.config, current);
            instance.setElement(root);
            return;
        }

        if (!root) return;

        const created = createSelection<TKey>({element: root, config: current});
        if (disposed) {
            created.destroy();
            return;
        }
        engine.value = created;
    }, {immediate: true, flush: 'post'});

    watch([
        pendingFocus,
        function () {return virtualizer.value?.state;},
        function () {return virtualizer.value?.engine;},
    ], function ([index]) {
        if (index === null) return;

        const root = element.value;
        const instance = engine.value;
        const virtual = virtualizer.value;
        if (!root || !instance || !virtual || instance.getState().focused !== index) {
            pendingFocus.value = null;
            return;
        }

        const {activeElement, body} = root.ownerDocument;
        if (activeElement && activeElement !== body && !root.contains(activeElement)) {
            pendingFocus.value = null;
            return;
        }

        const {selector, getItemIndex} = instance.config.items;
        const rendered = selector ? [...root.querySelectorAll<HTMLElement>(selector)] : [];
        const item = getItemIndex
            ? rendered.find(function (candidate) {return getItemIndex(candidate) === index;})
            : rendered[index];

        if (!item) {
            virtual.engine?.scrollToIndex(index);
            return;
        }

        pendingFocus.value = null;
        if (root.ownerDocument.activeElement !== item) item.focus();
    }, {flush: 'post'});

    return {
        element: element,
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
        selected: computed(function () {return state.value?.selected ?? []; }),
        marquee: computed(function () {return state.value?.marquee ?? null; }),
    };
}
