export type SelectionMode = "single" | "multi"

export interface SelectionRect {
    x: number
    y: number
    width: number
    height: number
}

export interface SelectionState<TKey = string | number> {

    /** Selected keys sorted by key; their order does not indicate selection recency. */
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

export interface SelectionConfig<TKey = string | number> {
    count?: number
    getItemKey?: (index: number) => TKey
    mode?: SelectionMode
    keyboardShortcutsEnabled?: boolean

    /** Routes page-wide Ctrl/Cmd+A and Escape to the active manager. Defaults to true; set false for container-only shortcuts. */
    pageShortcutsEnabled?: boolean

    /** Explicit default among multiple managers; a sole eligible manager is targeted automatically. Conflicting defaults handle nothing. */
    defaultShortcutTarget?: boolean

    /** Item clicks toggle membership while a multi-selection exists. Defaults to true. */
    toggleOnClickWhenSelected?: boolean

    /** Returns a positive integer column count (1 for a list); unused when itemSelector supplies the layout. */
    calculateColumnCount?: () => number
    marqueeEnabled?: boolean

    /** Clears selection on an empty-area click without dragging. Defaults to true. */
    clearOnEmptyClick?: boolean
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

export interface SelectionReactiveConfig<TKey = string | number> extends Required<Omit<SelectionConfig<TKey>, 'onItemClick' | 'onEnter' | 'onFocusRequest' | 'onChange' | 'onError'>> {
    onItemClick: SelectionConfig<TKey>['onItemClick']
    onEnter: SelectionConfig<TKey>['onEnter']
    onFocusRequest: SelectionConfig<TKey>['onFocusRequest']
    onChange: SelectionConfig<TKey>['onChange']
    onError: SelectionConfig<TKey>['onError']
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
