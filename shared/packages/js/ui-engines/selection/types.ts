export type SelectionMode = "single" | "multi"

export interface SelectionRect {
    x: number
    y: number
    width: number
    height: number
}

export interface SelectionState<TKey = string | number> {
    config: SelectionConfigSnapshot<TKey>;

    /** Selected keys ordered from most recently added to least recently added. */
    selected: TKey[]
    selectedCount: number
    anchor: number | null

    /** Logical navigation index, which may identify an unselected item. */
    focused: number | null
    mode: SelectionMode
    count: number
    marqueeing: boolean
    marquee: SelectionRect | null
}

export interface SelectionError {
    id: string
    message: string
    metadata: unknown
}

export interface SelectionConfigInputFields<TKey = string | number> {
    count?: number
    getItemKey?: (index: number) => TKey
    mode?: SelectionMode
    keyboardShortcutsEnabled?: boolean

    /** Routes page-wide arrow keys, Ctrl/Cmd+A and Escape to the active manager. Defaults to true; set false for container-only shortcuts. */
    pageShortcutsEnabled?: boolean

    /** Explicit default among multiple managers; a sole eligible manager is targeted automatically. Conflicting defaults handle nothing. */
    defaultShortcutTarget?: boolean

    /** Item clicks toggle membership while a multi-selection exists. Defaults to true. */
    toggleOnClickWhenSelected?: boolean

    /** Returns a positive integer column count (1 for a list); unused when itemSelector supplies the layout. */
    calculateColumnCount?: () => number

    /** Resolves vertical grid navigation for layouts with section breaks. Return undefined to use a continuous grid. */
    getVerticalTarget?: ((index: number, direction: -1 | 1, columns: number) => number | undefined) | null
    marqueeEnabled?: boolean

    /** Clears selection on an empty-area click without dragging. Defaults to true. */
    clearOnEmptyClick?: boolean

    /** Delegate item clicks from the bound element. Disabled by default for manual consumers. */
    delegateClicks?: boolean
    collectIndicesInRect?: ((rect: SelectionRect) => number[]) | null

    /**
     * Matches one rendered element per configured item, covering the complete
     * collection in logical index order (0 through count - 1). Match positions
     * supply indices for native focus tracking and default marquee hit testing;
     * the matched layout also supplies the grid column count. The engine focuses
     * the matched item after arrow navigation, allowing native focus scrolling.
     *
     * For virtualized collections, supply getItemIndex or omit this option. Keep count/getItemKey
     * based on the complete collection. Call setFocused with the logical index
     * when native focus changes, return logical indices from collectIndicesInRect
     * for marquee selection, and provide calculateColumnCount for grids. In
     * onFocusRequest, render the requested logical item if needed, then move DOM
     * focus and scroll in the consumer.
     */
    itemSelector?: string | null

    /** Maps a rendered item to its full-collection index for virtualized windows. */
    getItemIndex?: ((element: Element) => number) | null

    /** Notifies the consumer of an accepted item click, after any selection toggle. Ignored clicks do not notify. */
    onItemClick?: (context: {index: number; event?: MouseEvent}) => void

    /** Handles Enter without changing selection; the consumer chooses the action. */
    onEnter?: (context: {state: SelectionState<TKey>; event: KeyboardEvent}) => void

    /** Called after arrow navigation and native item focus. Without itemSelector, the consumer renders and focuses the logical item. */
    onFocusRequest?: (context: {index: number; event: KeyboardEvent}) => void
    onChange?: (state: SelectionState<TKey>) => void
    onError?: (error: SelectionError) => void
}

export interface SelectionConfigFields<TKey = string | number> extends Required<Omit<SelectionConfigInputFields<TKey>, 'onItemClick' | 'onEnter' | 'onFocusRequest' | 'onChange' | 'onError'>> {
    onItemClick: SelectionConfigInputFields<TKey>['onItemClick']
    onEnter: SelectionConfigInputFields<TKey>['onEnter']
    onFocusRequest: SelectionConfigInputFields<TKey>['onFocusRequest']
    onChange: SelectionConfigInputFields<TKey>['onChange']
    onError: SelectionConfigInputFields<TKey>['onError']
}

export interface SelectionModifiers {
    shift?: boolean
    meta?: boolean
}

export interface SelectionDraft<TKey> {
    selected: Set<TKey>
    anchor: number | null
    focused: number | null
    marquee: SelectionRect | null
}

export interface SelectionMarqueeSnapshot<TKey> {
    selected: Set<TKey>
    anchor: number | null
    version: number
    pending: boolean
}

export interface SelectionOptions<TKey = string | number> {
    element: HTMLElement | null
    config: SelectionConfig<TKey>
}

export interface SelectionShortcutTarget {
    element: HTMLElement
    isEnabled: () => boolean
    isDefault: () => boolean
    handleKeydown: (event: KeyboardEvent) => void
}

export interface SelectionShortcutCoordinator {
    targets: Set<SelectionShortcutTarget>
    active: SelectionShortcutTarget | null
    destroy: () => void
}

export interface SelectionEngine<TKey = string | number> {
    readonly config: SelectionReactiveConfig<TKey>
    getState(): SelectionState<TKey>
    subscribe(listener: (state: SelectionState<TKey>) => void): () => void

    /** Rebinds DOM listeners without discarding selection, focus, or range anchor. */
    setElement(element: HTMLElement | null): void

    /** Atomically updates the collection, retaining selection, focus, and anchor by item key. */
    setCollection(count: number, getItemKey: (index: number) => TKey): void

    /** Returns true when selection handles the click; otherwise the consumer may activate the item. */
    handleItemClick(index: number, event?: MouseEvent): boolean

    /** Updates logical focus only. Pass null to clear it; invalid indices are ignored. */
    setFocused(index: number | null): void

    /** Sets the starting point for Shift selection without changing membership. */
    setAnchor(index: number | null): void

    /**
     * Resolves a click from an item index and normalized modifier flags.
     * Set meta for either Command or Ctrl; set shift from the event's Shift flag.
     * @example
     * selection.select(index, {
     *   meta: event.metaKey || event.ctrlKey,
     *   shift: event.shiftKey
     * });
     */
    select(index: number, modifiers?: SelectionModifiers): void
    /** Extends from the current anchor, using fromIndex to start a new range. */
    extendRange(fromIndex: number, toIndex: number): void
    toggle(index: number): void
    deselect(index: number): void
    selectRange(fromIndex: number, toIndex: number): void
    selectAll(): void
    clear(): void

    /**
     * Checks membership by item key, using the same keys stored in state.selected.
     * To query a logical index, resolve it with the configured getItemKey first.
     * @example
     * selection.select(index);
     * selection.isSelected(getItemKey(index)); // true
     */
    isSelected(key: TKey): boolean
    destroy(): void
}

export type SelectionConfig<TKey = string | number> = {
    items?: {
        count?: SelectionConfigInputFields<TKey>['count'];
        getItemKey?: SelectionConfigInputFields<TKey>['getItemKey'];
        calculateColumnCount?: SelectionConfigInputFields<TKey>['calculateColumnCount'];
        getVerticalTarget?: SelectionConfigInputFields<TKey>['getVerticalTarget'];
        selector?: SelectionConfigInputFields<TKey>['itemSelector'];
        getItemIndex?: SelectionConfigInputFields<TKey>['getItemIndex'];
    };
    mode?: SelectionConfigInputFields<TKey>['mode'];
    shortcuts?: {
        enabled?: SelectionConfigInputFields<TKey>['keyboardShortcutsEnabled'];
        page?: {
            enabled?: SelectionConfigInputFields<TKey>['pageShortcutsEnabled'];
            defaultTarget?: SelectionConfigInputFields<TKey>['defaultShortcutTarget'];
        };
    };
    click?: {
        toggleWhenSelected?: SelectionConfigInputFields<TKey>['toggleOnClickWhenSelected'];
        clearOnEmpty?: SelectionConfigInputFields<TKey>['clearOnEmptyClick'];
        delegate?: SelectionConfigInputFields<TKey>['delegateClicks'];
    };
    marquee?: {
        enabled?: SelectionConfigInputFields<TKey>['marqueeEnabled'];
        collectIndicesInRect?: SelectionConfigInputFields<TKey>['collectIndicesInRect'];
    };
    events?: {
        onItemClick?: SelectionConfigInputFields<TKey>['onItemClick'];
        onEnter?: SelectionConfigInputFields<TKey>['onEnter'];
        onFocusRequest?: SelectionConfigInputFields<TKey>['onFocusRequest'];
        onChange?: SelectionConfigInputFields<TKey>['onChange'];
        onError?: SelectionConfigInputFields<TKey>['onError'];
    };
};

export interface SelectionReactiveConfigItems<TKey = string | number> {
    count: SelectionConfigFields<TKey>['count'];
    getItemKey: SelectionConfigFields<TKey>['getItemKey'];
    calculateColumnCount: SelectionConfigFields<TKey>['calculateColumnCount'];
    getVerticalTarget: SelectionConfigFields<TKey>['getVerticalTarget'];
    selector: SelectionConfigFields<TKey>['itemSelector'];
    getItemIndex: SelectionConfigFields<TKey>['getItemIndex'];
}

export interface SelectionReactiveConfigShortcutsPage<TKey = string | number> {
    enabled: SelectionConfigFields<TKey>['pageShortcutsEnabled'];
    defaultTarget: SelectionConfigFields<TKey>['defaultShortcutTarget'];
}

export interface SelectionReactiveConfigShortcuts<TKey = string | number> {
    enabled: SelectionConfigFields<TKey>['keyboardShortcutsEnabled'];
    get page(): SelectionReactiveConfigShortcutsPage<TKey>;
    set page(value: {
        enabled?: SelectionConfigInputFields<TKey>['pageShortcutsEnabled'];
        defaultTarget?: SelectionConfigInputFields<TKey>['defaultShortcutTarget'];
    });
}

export interface SelectionReactiveConfigClick<TKey = string | number> {
    toggleWhenSelected: SelectionConfigFields<TKey>['toggleOnClickWhenSelected'];
    clearOnEmpty: SelectionConfigFields<TKey>['clearOnEmptyClick'];
    delegate: SelectionConfigFields<TKey>['delegateClicks'];
}

export interface SelectionReactiveConfigMarquee<TKey = string | number> {
    enabled: SelectionConfigFields<TKey>['marqueeEnabled'];
    collectIndicesInRect: SelectionConfigFields<TKey>['collectIndicesInRect'];
}

export interface SelectionReactiveConfigEvents<TKey = string | number> {
    onItemClick?: SelectionConfigFields<TKey>['onItemClick'];
    onEnter?: SelectionConfigFields<TKey>['onEnter'];
    onFocusRequest?: SelectionConfigFields<TKey>['onFocusRequest'];
    onChange?: SelectionConfigFields<TKey>['onChange'];
    onError?: SelectionConfigFields<TKey>['onError'];
}

export interface SelectionReactiveConfig<TKey = string | number> {
    get items(): SelectionReactiveConfigItems<TKey>;
    set items(value: {
        count?: SelectionConfigInputFields<TKey>['count'];
        getItemKey?: SelectionConfigInputFields<TKey>['getItemKey'];
        calculateColumnCount?: SelectionConfigInputFields<TKey>['calculateColumnCount'];
        getVerticalTarget?: SelectionConfigInputFields<TKey>['getVerticalTarget'];
        selector?: SelectionConfigInputFields<TKey>['itemSelector'];
        getItemIndex?: SelectionConfigInputFields<TKey>['getItemIndex'];
    });
    mode: SelectionConfigFields<TKey>['mode'];
    get shortcuts(): SelectionReactiveConfigShortcuts<TKey>;
    set shortcuts(value: {
        enabled?: SelectionConfigInputFields<TKey>['keyboardShortcutsEnabled'];
        page?: {
            enabled?: SelectionConfigInputFields<TKey>['pageShortcutsEnabled'];
            defaultTarget?: SelectionConfigInputFields<TKey>['defaultShortcutTarget'];
        };
    });
    get click(): SelectionReactiveConfigClick<TKey>;
    set click(value: {
        toggleWhenSelected?: SelectionConfigInputFields<TKey>['toggleOnClickWhenSelected'];
        clearOnEmpty?: SelectionConfigInputFields<TKey>['clearOnEmptyClick'];
        delegate?: SelectionConfigInputFields<TKey>['delegateClicks'];
    });
    get marquee(): SelectionReactiveConfigMarquee<TKey>;
    set marquee(value: {
        enabled?: SelectionConfigInputFields<TKey>['marqueeEnabled'];
        collectIndicesInRect?: SelectionConfigInputFields<TKey>['collectIndicesInRect'];
    });
    get events(): SelectionReactiveConfigEvents<TKey>;
    set events(value: {
        onItemClick?: SelectionConfigInputFields<TKey>['onItemClick'];
        onEnter?: SelectionConfigInputFields<TKey>['onEnter'];
        onFocusRequest?: SelectionConfigInputFields<TKey>['onFocusRequest'];
        onChange?: SelectionConfigInputFields<TKey>['onChange'];
        onError?: SelectionConfigInputFields<TKey>['onError'];
    });
}

export type SelectionConfigSnapshot<TKey = string | number> = Readonly<Omit<SelectionReactiveConfig<TKey>, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
