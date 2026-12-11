import {computed, nextTick, onScopeDispose, shallowReadonly, shallowRef, toValue, watch, watchPostEffect} from 'vue';
import type {MaybeRefOrGetter} from 'vue';
import {createSelection} from 'workspace-packages/ui-engines/selection';
import type {SelectionConfig, SelectionEngine, SelectionState} from 'workspace-packages/ui-engines/selection';

export interface UseSelectionOptions<TKey> {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>;
    config: MaybeRefOrGetter<SelectionConfig<TKey>>;
}

/** Synchronize native selection configuration and preserve the engine when its element changes. */
export function useSelection<TKey = string | number>(options: UseSelectionOptions<TKey>) {
    const element = computed(function () {return toValue(options.element) ?? null;});
    const engine = shallowRef<SelectionEngine<TKey> | null>(null);
    const state = shallowRef<SelectionState<TKey> | null>(null);
    const config = computed(function (): SelectionConfig<TKey> {
        const value = toValue(options.config);
        return {
            items: value.items && {
                count: value.items.count,
                getItemKey: value.items.getItemKey,
                calculateColumnCount: value.items.calculateColumnCount,
                getVerticalTarget: value.items.getVerticalTarget,
                selector: value.items.selector,
                getItemIndex: value.items.getItemIndex,
            },
            mode: value.mode,
            shortcuts: value.shortcuts && {
                enabled: value.shortcuts.enabled,
                page: value.shortcuts.page && {
                    enabled: value.shortcuts.page.enabled,
                    defaultTarget: value.shortcuts.page.defaultTarget,
                },
            },
            click: value.click && {
                toggleWhenSelected: value.click.toggleWhenSelected,
                clearOnEmpty: value.click.clearOnEmpty,
                delegate: value.click.delegate,
            },
            marquee: value.marquee && {
                enabled: value.marquee.enabled,
                collectIndicesInRect: value.marquee.collectIndicesInRect,
            },
            events: value.events && {
                onItemClick: value.events.onItemClick,
                onEnter: value.events.onEnter,
                onFocusRequest: value.events.onFocusRequest,
                onChange: value.events.onChange,
                onError: value.events.onError,
            },
        };
    });
    let disposed = false;
    let unsubscribe: (() => void) | undefined;

    onScopeDispose(function () {
        disposed = true;
        unsubscribe?.();
        engine.value?.destroy();
        engine.value = null;
        state.value = null;
    });

    watchPostEffect(async function (onCleanup) {
        const root = element.value;
        let cancelled = false;
        onCleanup(function () {cancelled = true;});
        await nextTick();
        if (cancelled || disposed) return;

        if (engine.value) {
            engine.value.setElement(root);
            return;
        }

        const instance = createSelection<TKey>({element: root, config: config.value});
        if (cancelled || disposed) {
            instance.destroy();
            return;
        }
        unsubscribe = instance.subscribe(function (value) {state.value = value;});
        engine.value = instance;
        state.value = instance.getState();
    });

    watch(function () {return engine.value ? config.value : null;}, function (value) {
        if (value && engine.value) Object.assign(engine.value.config, value);
    }, {flush: 'post'});

    const selected = computed(() => state.value?.selected ?? []);
    const selectedCount = computed(() => state.value?.selectedCount ?? 0);
    const selectedKeys = computed(() => new Set(selected.value));

    function includesMultiple(key: TKey): boolean {
        return selectedCount.value > 1 && selectedKeys.value.has(key);
    }

    return {
        element: element,
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
        selected,
        selectedKeys,
        selectedCount,
        includesMultiple,
        clear() {
            return engine.value?.clear();
        },
        selectAll() {
            return engine.value?.selectAll();
        },
        selectFromClick(index: number, event: MouseEvent): void {
            if (event.altKey || event.ctrlKey || (event.shiftKey && event.metaKey)) return;

            if (event.shiftKey) {
                engine.value?.select(index, { shift: true });
            } else if (event.metaKey) {
                if (event.detail < 2) engine.value?.toggle(index);
            } else {
                engine.value?.setAnchor(index);
            }
        },
        toggle(index: number) {
            return engine.value?.toggle(index);
        },
        selectedOrFocused(getFocusedKey: () => TKey | undefined): TKey[] {
            if (selectedCount.value > 0) return selected.value;

            const key = getFocusedKey();
            return key === undefined ? [] : [key];
        },
        extendRange(fromIndex: number, toIndex: number): void {
            const selection = engine.value;
            if (!selection) return;

            if (state.value?.anchor === null) {
                selection.setAnchor(fromIndex);
            }

            selection.select(toIndex, { shift: true });
        },
        targets(key: TKey): TKey[] {
            return includesMultiple(key) ? selected.value : [key];
        },
        focusedIndex: computed(() => state.value?.focused ?? null),
        marqueeing: computed(() => state.value?.marqueeing ?? false),
        marquee: computed(function () {return state.value?.marquee ?? null; }),
    };
}
