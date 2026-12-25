import { callConsumer, createNotifier, createErrorReporter, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { SelectionReactiveConfig } from "#headless/selection/types.js";
import { registerSelectionShortcuts } from "#headless/selection/page-shortcuts.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { SelectionShortcutTarget, SelectionConfigFields, SelectionMode, SelectionModifiers, SelectionDraft, SelectionMarqueeSnapshot, SelectionRect, SelectionState, SelectionOptions, SelectionEngine } from "#headless/selection/types.js";

export type { SelectionConfigSnapshot, SelectionReactiveConfig, SelectionModifiers, SelectionMode, SelectionRect, SelectionState, SelectionError, SelectionConfig, SelectionOptions, SelectionEngine } from "#headless/selection/types.js";

const interactiveControlSelector
    = "button, a[href], input, textarea, select, option, label, summary, audio[controls], video[controls], "
        + "th[aria-sort][tabindex='0'], "
        + "[role='button'], [role='link'], [role='checkbox'], [role='radio'], [role='switch'], [role='textbox'], [role='searchbox'], "
        + "[role='combobox'], [role='listbox'], [role='slider'], [role='spinbutton'], [role='tab'], "
        + "[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio'], [contenteditable]:not([contenteditable='false'])";

export function createSelection<TKey = string | number>(options: SelectionOptions<TKey>): SelectionEngine<TKey> {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: initialElement, config: config } = options;
    const {
        items: {
            count: count = 0,
            getItemKey: getItemKey = function (index: number) { return index as TKey; },
            calculateColumnCount: calculateColumnCount = function () { return 1; },
            getVerticalTarget: getVerticalTarget = null,
            selector: itemSelector = null,
            getItemIndex: getItemIndex = null,
        } = {},
        mode: mode = "multi",
        shortcuts: {
            enabled: keyboardShortcutsEnabled = true,
            page: {
                enabled: pageShortcutsEnabled = true,
                defaultTarget: defaultShortcutTarget = false,
            } = {},
        } = {},
        click: {
            toggleWhenSelected: toggleOnClickWhenSelected = true,
            clearOnEmpty: clearOnEmptyClick = true,
            delegate: delegateClicks = false,
        } = {},
        marquee: {
            enabled: marqueeEnabled = true,
            collectIndicesInRect: collectIndicesInRect = null,
        } = {},
        events: {
            onItemClick: onItemClick,
            onEnter: onEnter,
            onFocusRequest: onFocusRequest,
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createSelection: 'options' must be an object.`);
        }

        if (options.element !== null && (!options.element || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function")) {
            throw new TypeError(`createSelection: 'element' must be a DOM element or null.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createSelection: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof SelectionConfigFields<TKey>>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                onItemClick: configValues.onItemClick,
                onEnter: configValues.onEnter,
                onFocusRequest: configValues.onFocusRequest,
                onChange: configValues.onChange,
                onError: configValues.onError,
                keyboardShortcutsEnabled: configValues.keyboardShortcutsEnabled,
                mode: configValues.mode,
                count: configValues.count,
                getItemKey: configValues.getItemKey,
                pageShortcutsEnabled: configValues.pageShortcutsEnabled,
                defaultShortcutTarget: configValues.defaultShortcutTarget,
                toggleOnClickWhenSelected: configValues.toggleOnClickWhenSelected,
                calculateColumnCount: configValues.calculateColumnCount,
                getVerticalTarget: configValues.getVerticalTarget,
                marqueeEnabled: configValues.marqueeEnabled,
                clearOnEmptyClick: configValues.clearOnEmptyClick,
                delegateClicks: configValues.delegateClicks,
                collectIndicesInRect: configValues.collectIndicesInRect,
                itemSelector: configValues.itemSelector,
                getItemIndex: configValues.getItemIndex,
            }, update.values as Partial<SelectionConfigFields<TKey>>, {
                [update.key]: update.value,
            });

            if (!Number.isInteger(values.count) || values.count < 0) {
                throw new TypeError(`items.count must be a non-negative integer.`);
            }

            if (typeof values.getItemKey !== "function") {
                throw new TypeError(`items.getItemKey must be a function.`);
            }

            if (!["single", "multi"].includes(values.mode)) {
                throw new TypeError(`mode must be 'single' or 'multi'.`);
            }

            if (typeof values.keyboardShortcutsEnabled !== "boolean") {
                throw new TypeError(`shortcuts.enabled must be a boolean.`);
            }

            if (typeof values.pageShortcutsEnabled !== "boolean") {
                throw new TypeError(`shortcuts.page.enabled must be a boolean.`);
            }

            if (typeof values.defaultShortcutTarget !== "boolean") {
                throw new TypeError(`shortcuts.page.defaultTarget must be a boolean.`);
            }

            if (typeof values.toggleOnClickWhenSelected !== "boolean") {
                throw new TypeError(`click.toggleWhenSelected must be a boolean.`);
            }

            if (typeof values.calculateColumnCount !== "function") {
                throw new TypeError(`items.calculateColumnCount must be a function.`);
            }

            if (values.getVerticalTarget !== null && typeof values.getVerticalTarget !== "function") {
                throw new TypeError(`items.getVerticalTarget must be a function or null.`);
            }

            if (typeof values.delegateClicks !== "boolean") {
                throw new TypeError(`click.delegate must be a boolean.`);
            }

            if (typeof values.clearOnEmptyClick !== "boolean") {
                throw new TypeError(`click.clearOnEmpty must be a boolean.`);
            }

            if (typeof values.marqueeEnabled !== "boolean") {
                throw new TypeError(`marquee.enabled must be a boolean.`);
            }

            if (values.collectIndicesInRect !== null && typeof values.collectIndicesInRect !== "function") {
                throw new TypeError(`marquee.collectIndicesInRect must be a function or null.`);
            }

            if (values.getItemIndex !== null && typeof values.getItemIndex !== "function") {
                throw new TypeError(`items.getItemIndex must be a function or null.`);
            }

            if (values.itemSelector !== null && typeof values.itemSelector !== "string") {
                throw new TypeError(`items.selector must be a string or null.`);
            }

            if (values.onItemClick !== undefined && typeof values.onItemClick !== "function") {
                throw new TypeError(`events.onItemClick must be a function when provided.`);
            }

            if (values.onEnter !== undefined && typeof values.onEnter !== "function") {
                throw new TypeError(`events.onEnter must be a function when provided.`);
            }

            if (values.onFocusRequest !== undefined && typeof values.onFocusRequest !== "function") {
                throw new TypeError(`events.onFocusRequest must be a function when provided.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (!Number.isInteger(count) || count < 0) {
            throw new TypeError(`items.count must be a non-negative integer.`);
        }

        if (typeof getItemKey !== "function") {
            throw new TypeError(`items.getItemKey must be a function.`);
        }

        if (!["single", "multi"].includes(mode)) {
            throw new TypeError(`mode must be 'single' or 'multi'.`);
        }

        if (typeof keyboardShortcutsEnabled !== "boolean") {
            throw new TypeError(`shortcuts.enabled must be a boolean.`);
        }

        if (typeof pageShortcutsEnabled !== "boolean") {
            throw new TypeError(`shortcuts.page.enabled must be a boolean.`);
        }

        if (typeof defaultShortcutTarget !== "boolean") {
            throw new TypeError(`shortcuts.page.defaultTarget must be a boolean.`);
        }

        if (typeof toggleOnClickWhenSelected !== "boolean") {
            throw new TypeError(`click.toggleWhenSelected must be a boolean.`);
        }

        if (typeof calculateColumnCount !== "function") {
            throw new TypeError(`items.calculateColumnCount must be a function.`);
        }

        if (getVerticalTarget !== null && typeof getVerticalTarget !== "function") {
            throw new TypeError(`items.getVerticalTarget must be a function or null.`);
        }

        if (typeof delegateClicks !== "boolean") {
            throw new TypeError(`click.delegate must be a boolean.`);
        }

        if (typeof clearOnEmptyClick !== "boolean") {
            throw new TypeError(`click.clearOnEmpty must be a boolean.`);
        }

        if (typeof marqueeEnabled !== "boolean") {
            throw new TypeError(`marquee.enabled must be a boolean.`);
        }

        if (collectIndicesInRect !== null && typeof collectIndicesInRect !== "function") {
            throw new TypeError(`marquee.collectIndicesInRect must be a function or null.`);
        }

        if (getItemIndex !== null && typeof getItemIndex !== "function") {
            throw new TypeError(`items.getItemIndex must be a function or null.`);
        }

        if (itemSelector !== null && typeof itemSelector !== "string") {
            throw new TypeError(`items.selector must be a string or null.`);
        }

        if (onItemClick !== undefined && typeof onItemClick !== "function") {
            throw new TypeError(`events.onItemClick must be a function when provided.`);
        }

        if (onEnter !== undefined && typeof onEnter !== "function") {
            throw new TypeError(`events.onEnter must be a function when provided.`);
        }

        if (onFocusRequest !== undefined && typeof onFocusRequest !== "function") {
            throw new TypeError(`events.onFocusRequest must be a function when provided.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    let container = initialElement;
    const configValues: SelectionConfigFields<TKey> = {
        count: count,
        getItemKey: getItemKey,
        mode: mode,
        keyboardShortcutsEnabled: keyboardShortcutsEnabled,
        pageShortcutsEnabled: pageShortcutsEnabled,
        defaultShortcutTarget: defaultShortcutTarget,
        toggleOnClickWhenSelected: toggleOnClickWhenSelected,
        calculateColumnCount: calculateColumnCount,
        getVerticalTarget: getVerticalTarget,
        marqueeEnabled: marqueeEnabled,
        clearOnEmptyClick: clearOnEmptyClick,
        delegateClicks: delegateClicks,
        collectIndicesInRect: collectIndicesInRect,
        itemSelector: itemSelector,
        getItemIndex: getItemIndex,
        onItemClick: onItemClick,
        onEnter: onEnter,
        onFocusRequest: onFocusRequest,
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false; // late listeners must not still fire callbacks after teardown
    let initialized = false;

    function init() {

        // Wire up subscribers and listeners first, so nothing that follows goes unheard
        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });

        registerAllEventListeners();

        // Respect focus that was already inside an item before the engine was created.
        handleFocusIn({
            target: container?.ownerDocument?.activeElement,
        });

        // Include native focus in the single initial delivery.
        initialized = true;

        notify();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const configCleanups: (() => void)[] = [];
    const cleanups: (() => void)[] = [];
    let shortcutTarget: SelectionShortcutTarget | null = null;
    let unregisterShortcuts: (() => void) | null = null;

    function registerEventListener<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) {
        target.addEventListener(type, handler as EventListener, options);

        cleanups.push(function () {
            target.removeEventListener(type, handler as EventListener, options); // detach the exact listener that was registered
        });
    }

    function syncShortcutTarget() {

        // Keep the same active manager when its grid or table element is replaced.
        if (shortcutTarget && container && shortcutTarget.element.ownerDocument === container.ownerDocument) {
            shortcutTarget.element = container;
            return;
        }

        unregisterShortcuts?.();

        unregisterShortcuts = null;
        shortcutTarget = null;
        if (!container?.ownerDocument) return;

        shortcutTarget = {
            element: container,

            isEnabled: function () {
                return !destroyed && configValues.keyboardShortcutsEnabled && configValues.pageShortcutsEnabled;
            },

            isDefault: function () { return configValues.defaultShortcutTarget; },

            handleKeydown: handleKeydown,
        };
        unregisterShortcuts = registerSelectionShortcuts(shortcutTarget);
    }

    function removeElementListeners() {
        cleanups
            .splice(0)
            .forEach(function (cleanup) {
                cleanup();
            });
    }

    function setElement(element: HTMLElement | null): void {
        if (destroyed || container === element) return;

        if (element !== null && (!element || typeof element.addEventListener !== "function" || typeof element.removeEventListener !== "function")) {
            throw new TypeError(`element must be a DOM element or null.`);
        }

        resetMarquee(true);

        if (destroyed) return;

        removeElementListeners();

        container = element;
        mutationVersion++;

        registerElementEventListeners();
        handleFocusIn({
            target: container?.ownerDocument?.activeElement,
        });
        notify();
    }

    function registerAllEventListeners() {
        registerElementEventListeners();
    }

    function registerElementEventListeners() {
        syncShortcutTarget();

        if (!container) return;

        // Click — delegate selection to the active container
        registerEventListener(container, "click", handleDelegatedClick);

        // Focus — synchronize the active item when native DOM focus moves
        registerEventListener(
            container,
            "focusin",
            function (event) {
                handleFocusIn(event);
            },
        );

        // Keyboard — grid-aware selection when a focusable container is given
        registerEventListener(
            container,
            "keydown",
            function (event) {
                handleKeydown(event);
            },
        );

        // Marquee — drag on empty container space to rubber-band-select
        registerEventListener(
            container,
            "pointerdown",
            function (event) {
                handleMarqueeDown(event);
            },
        );
        registerEventListener(
            container,
            "pointermove",
            function (event) {
                handleMarqueeMove(event);
            },
        );
        registerEventListener(
            container,
            "pointerup",
            function (event) {
                handleMarqueeUp(event);
            },
        );
        registerEventListener(
            container,
            "pointercancel",
            function (event) {
                handleMarqueeCancel(event);
            },
        );
        registerEventListener(
            container,
            "lostpointercapture",
            function (event) {
                handleMarqueeCancel(event);
            },
        );
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier(getState);
    const subscriptions = new WeakMap<(state: SelectionState<TKey>) => void, (state: SelectionState<TKey>) => void>();
    let changePending = true; // initial state, then explicit mutations waiting to be published
    let mutationVersion = 0; // a provider must not commit a draft over a newer mutation

    // Subscribe to selection changes. The listener gets state on every change (not immediately — read getState() for the first paint). Returns an unsubscribe function.
    function subscribe(listener: (state: SelectionState<TKey>) => void): () => void {
        if (typeof listener !== "function") {
            throw new TypeError(`createNotifier: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        let wrapped = subscriptions.get(listener);

        if (!wrapped) {
            function callListener(state: SelectionState<TKey>) {
                listener({
                    config: state.config,
                    selectedCount: state.selectedCount,
                    anchor: state.anchor,
                    focused: state.focused,
                    mode: state.mode,
                    count: state.count,
                    marqueeing: state.marqueeing,
                    selected: [...state.selected],
                    marquee: state.marquee
                        ? {
                                x: state.marquee.x,
                                y: state.marquee.y,
                                width: state.marquee.width,
                                height: state.marquee.height,
                            }
                        : null,
                });
            }

            wrapped = callListener;

            subscriptions.set(listener, wrapped);
        }

        return notifier.subscribe(wrapped);
    }

    // Capture release and error callbacks can reenter before an outer mutation is published.
    // Consume that pending change once; the shared notifier owns delivery and reentrancy.
    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed || !initialized) return;

        configuration.sync();

        const configChanged = configuration.hasChanges();

        if (destroyed || (!changePending && !configChanged)) {
            return;
        }

        changePending = false;

        notifier.notify();
    }

    function getState(): SelectionState<TKey> {
        return {
            config: configuration.getSnapshot(),
            selected: [...selected].reverse(),
            selectedCount: selected.size,
            anchor: anchor,
            focused: focused,
            mode: configValues.mode,
            count: configValues.count,
            marqueeing: marqueeing,
            marquee: marqueeRect
                ? {
                        x: marqueeRect.x,
                        y: marqueeRect.y,
                        width: marqueeRect.width,
                        height: marqueeRect.height,
                    }
                : null,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<SelectionConfigFields<TKey>, SelectionReactiveConfig<TKey>>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        apply: {
            count: function (value, update) { setCollection(value, update.values?.getItemKey as (index: number) => TKey ?? configValues.getItemKey); },

            getItemKey: function (value, update) { setCollection(update.values?.count as number ?? configValues.count, value); },

            mode: setMode,
            marqueeEnabled: setMarqueeEnabled,

            onItemClick: function (value) { configValues.onItemClick = value; },

            onEnter: function (value) { configValues.onEnter = value; },

            onFocusRequest: function (value) { configValues.onFocusRequest = value; },

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        blocked: {
            count: isMarqueeActive,
            getItemKey: isMarqueeActive,
            mode: isMarqueeActive,
            calculateColumnCount: isMarqueeActive,
            getVerticalTarget: isMarqueeActive,
            collectIndicesInRect: isMarqueeActive,
            itemSelector: isMarqueeActive,
        },

        notify: function () {
            mutationVersion++;

            notify();
        },

        reportFailure: function (update, error) {
            if (!destroyed) {
                reportError("config-update-failed", "A selection setting could not be updated.", {
                    key: update.key,
                    error: error,
                });
            }
        },

        cleanups: configCleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function handleSelectionError(operation: string, cause: unknown, snapshot = marqueeSnapshot) {
        if (destroyed) return;

        if (operation === "marquee" && marqueeSnapshot === snapshot) {
            resetMarquee(true);
            notify();
        }

        if (destroyed) return;

        reportError("selection-update-failed", "The selection could not be updated.", {
            operation: operation,
            cause: cause,
        });
    }

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function setCollection(nextCount: number, nextGetItemKey: (index: number) => TKey): void {
        if (destroyed) return;

        if (configuration.isApplying() && nextCount === configValues.count && nextGetItemKey === configValues.getItemKey) {
            return;
        }

        if (!Number.isInteger(nextCount) || nextCount < 0) {
            throw new TypeError(`items.count must be a non-negative integer.`);
        }

        if (typeof nextGetItemKey !== "function") {
            throw new TypeError(`items.getItemKey must be a function.`);
        }

        resetMarquee(true);

        if (destroyed) return;

        const version = mutationVersion;
        const nextSelected = new Set<TKey>();
        let nextAnchor: number | null = null;
        let nextFocused: number | null = null;

        try {
            const anchorKey = anchor === null ? undefined : configValues.getItemKey(anchor);

            if (destroyed || mutationVersion !== version) {
                return;
            }

            const focusedKey = focused === null ? undefined : configValues.getItemKey(focused);

            if (destroyed || mutationVersion !== version) {
                return;
            }

            // Preserve identities, including focus and the Shift-range anchor, through reorders.
            for (let index = 0; index < nextCount; index++) {
                const key = nextGetItemKey(index);

                if (destroyed || mutationVersion !== version) {
                    return;
                }

                if (selected.has(key)) {
                    nextSelected.add(key);
                }

                if (anchor !== null && Object.is(key, anchorKey)) {
                    nextAnchor = index;
                }

                if (focused !== null && Object.is(key, focusedKey)) {
                    nextFocused = index;
                }
            }
        } catch (error) {
            handleSelectionError("collection", error);

            return;
        }

        if (destroyed || mutationVersion !== version) {
            return;
        }

        const changed = configValues.count !== nextCount || anchor !== nextAnchor || focused !== nextFocused || !hasSameSelection(nextSelected);
        const providerChanged = configValues.getItemKey !== nextGetItemKey;

        configValues.count = nextCount;
        configValues.getItemKey = nextGetItemKey;

        if (changed) {
            applySelectionMembership(nextSelected);

            anchor = nextAnchor;
            focused = nextFocused;

            setChanged();
        } else if (providerChanged) {
            mutationVersion++;
        }

        notify();
    }

    function setMode(value: SelectionMode) {
        if (configValues.mode === value) return;

        const version = mutationVersion;
        let nextSelected = selected
            .values()
            .next().value;

        // A single selection retains the focused selected item when there is one.
        if (value === "single" && selected.size > 1 && focused !== null) {
            const key = configValues.getItemKey(focused);

            if (selected.has(key)) nextSelected = key;
        }

        if (destroyed || mutationVersion !== version) {
            return;
        }

        configValues.mode = value;

        if (value === "single" && selected.size > 1) {
            selected.clear();
            selected.add(nextSelected as TKey);
        }

        setChanged();
        notify();
    }

    function setMarqueeEnabled(value: boolean) {
        if (configValues.marqueeEnabled === value) return;

        configValues.marqueeEnabled = value;
        if (!value) resetMarquee(true);

        mutationVersion++;

        notify();
    }

    // endregion

    // region --- Collection Helpers -----------------------------------------------------------------------------------
    function setChanged() {
        mutationVersion++;
        changePending = true;
    }

    function collectItemElements() {
        if (!container || !configValues.itemSelector) {
            return [];
        }

        return [...container!.querySelectorAll(configValues.itemSelector)].filter(function (element) {
            return typeof element.getBoundingClientRect === "function";
        });
    }

    function getResolvedColumnCount() {
        if (configValues.itemSelector && !configValues.getItemIndex) {
            const itemElements = collectItemElements();

            if (itemElements.length === 0) return 1;

            const firstTop = itemElements[0].getBoundingClientRect().top;
            let columnCount = 0;

            for (const itemElement of itemElements) {
                const top = itemElement.getBoundingClientRect().top;

                if (Math.abs(top - firstTop) > 1) break;

                columnCount += 1;
            }

            return Math.max(1, columnCount);
        }

        const columnCount = configValues.calculateColumnCount();

        if (!Number.isInteger(columnCount) || columnCount < 1) {
            throw new TypeError(`createSelection: the 'items.calculateColumnCount' callback must return a positive integer.`);
        }

        return columnCount;
    }

    function collectResolvedIndicesInRect(rect: SelectionRect) {
        if (configValues.collectIndicesInRect) {
            return configValues.collectIndicesInRect(rect);
        }

        if (!container || !configValues.itemSelector) {
            return [];
        }

        const containerRect = container!.getBoundingClientRect();
        const indices: number[] = [];

        collectItemElements().forEach(function (element, index) {
            const cellRect = element.getBoundingClientRect();
            const cellBox = {
                x: cellRect.left - containerRect.left - container!.clientLeft + container!.scrollLeft,
                y: cellRect.top - containerRect.top - container!.clientTop + container!.scrollTop,
                width: cellRect.width,
                height: cellRect.height,
            };

            const intersects = (
                rect.x < cellBox.x + cellBox.width
                && rect.x + rect.width > cellBox.x
                && rect.y < cellBox.y + cellBox.height
                && rect.y + rect.height > cellBox.y
            );

            if (intersects) {
                indices.push(configValues.getItemIndex ? configValues.getItemIndex(element) : index);
            }
        });

        return indices;
    }

    // endregion

    // region --- Selection Controls -----------------------------------------------------------------------------------
    const selected = new Set<TKey>(); // selected item ids (we store keys, not indices, so selection survives reorders)
    let anchor: number | null = null; // the index a Shift-range extends from
    let focused: number | null = null; // the active index (keyboard, DOM focus, or last click)

    function isValidIndex(index: unknown) {
        return typeof index === "number" && Number.isInteger(index) && index >= 0 && index < configValues.count;
    }

    // Checks a key from state.selected; resolve indices with the configured getItemKey.
    function isSelected(key: TKey): boolean {
        return selected.has(key);
    }

    function hasSameSelection(nextSelected: Set<TKey>) {
        if (selected.size !== nextSelected.size) {
            return false;
        }

        for (const id of nextSelected) {
            if (!selected.has(id)) return false;
        }

        return true;
    }

    function hasSameSelectionOrder(nextSelected: Set<TKey>): boolean {
        if (selected.size !== nextSelected.size) {
            return false;
        }

        const keys = nextSelected.values();

        for (const id of selected) {
            if (!Object.is(id, keys.next().value)) {
                return false;
            }
        }

        return true;
    }

    function applySelectionMembership(nextSelected: Set<TKey>): void {

        // Retained keys keep their position when a range or marquee rebuilds the selection.
        for (const id of selected) {
            if (!nextSelected.has(id)) selected.delete(id);
        }

        for (const id of nextSelected) {
            selected.add(id);
        }
    }

    // Resolve providers against a draft so a failure cannot leave a partial update.
    function applySelectionUpdate(operation: string, update: (draft: SelectionDraft<TKey>) => boolean | void) {
        if (destroyed) return false;

        const snapshot = marqueeSnapshot!;
        const version = mutationVersion;
        const next = {
            selected: new Set(selected),
            anchor: anchor,
            focused: focused,
            marquee: marqueeRect
                ? {
                        x: marqueeRect.x,
                        y: marqueeRect.y,
                        width: marqueeRect.width,
                        height: marqueeRect.height,
                    }
                : null,
        };

        try {
            if (update(next) === false) return false;
        } catch (error) {
            handleSelectionError(operation, error, snapshot);

            return false;
        }

        if (destroyed || mutationVersion !== version) {
            return false;
        }

        if (operation === "marquee" && (!marqueeing || marqueeSnapshot !== snapshot)) {
            return false;
        }

        const membershipChanged = !hasSameSelection(next.selected);
        const rectChanged = marqueeRect === null || next.marquee === null
            ? marqueeRect !== next.marquee
            : marqueeRect.x !== next.marquee.x || marqueeRect.y !== next.marquee.y || marqueeRect.width !== next.marquee.width || marqueeRect.height !== next.marquee.height;

        if (membershipChanged || anchor !== next.anchor || focused !== next.focused || rectChanged) {
            if (membershipChanged) {
                applySelectionMembership(next.selected);
            }

            anchor = next.anchor;
            focused = next.focused;
            marqueeRect = next.marquee;
            marqueeMoved = marqueeRect !== null;

            setChanged();
        }

        notify();

        return !destroyed;
    }

    function replaceWith(nextSelected: Set<TKey>, indices: number[]) {
        nextSelected.clear();

        for (const index of indices) {
            if (destroyed) return;

            nextSelected.add(configValues.getItemKey(index));
        }
    }

    function addRange(nextSelected: Set<TKey>, fromIndex: number, toIndex: number) {
        const step = fromIndex <= toIndex ? 1 : -1;
        const end = toIndex + step;

        for (let index = fromIndex; index !== end; index += step) {
            if (destroyed) return;

            nextSelected.add(configValues.getItemKey(index));
        }
    }

    function selectDraftRange(next: SelectionDraft<TKey>, fromIndex: number, toIndex: number, additive = false): void {
        next.anchor ??= fromIndex;
        next.focused = toIndex;
        if (!additive) next.selected.clear();

        addRange(next.selected, next.anchor, toIndex);
    }

    function selectExtendedRange(fromIndex: number, toIndex: number): void {
        if (destroyed || !isValidIndex(toIndex)) return;

        if (configValues.mode !== "multi" || !isValidIndex(fromIndex)) {
            select(toIndex, {
                shift: true,
            });

            return;
        }

        applySelectionUpdate("select", function (next) { return (selectDraftRange(next, fromIndex, toIndex)); });
    }

    // The click resolver: plain replaces, meta toggles, Shift extends a range from the anchor.
    // Consumers normalize clicks with {meta: event.metaKey || event.ctrlKey, shift: event.shiftKey}.
    function select(index: number, modifiers?: SelectionModifiers): void {
        if (destroyed || !isValidIndex(index)) return;

        modifiers = modifiers || {};

        if (configValues.mode === "multi" && modifiers.meta && (!modifiers.shift || anchor === null)) {
            toggle(index);

            return;
        }

        applySelectionUpdate(
            "select",
            function (next) {
                if (configValues.mode === "multi" && modifiers.shift && next.anchor !== null) {
                    selectDraftRange(next, next.anchor, index, modifiers.meta);

                    return;
                }

                next.focused = index;

                replaceWith(next.selected, [index]);

                next.anchor = index;
            },
        );
    }

    function handleDelegatedClick(event: MouseEvent): void {
        if (!configValues.delegateClicks || !configValues.itemSelector || event.defaultPrevented) {
            return;
        }

        const target = event.target as Element | null;

        if (!target || typeof target.closest !== "function") {
            return;
        }

        const item = target.closest(configValues.itemSelector);

        if (!item || !container?.contains(item)) return;

        const control = target.closest(interactiveControlSelector);

        if (control && control !== item) return;

        const index = configValues.getItemIndex
            ? configValues.getItemIndex(item)
            : collectItemElements().indexOf(item);

        handleItemClick(index, event);
    }

    function handleItemClick(index: number, event?: MouseEvent): boolean {
        if (destroyed || !isValidIndex(index) || event?.defaultPrevented || (event && event.detail > 1)) {
            return true;
        }

        const itemKey = configValues.getItemKey(index);
        const handled = configValues.toggleOnClickWhenSelected && configValues.mode === "multi" && selected.size > 0;

        if (handled) toggle(index);

        if (!destroyed && isValidIndex(index) && Object.is(configValues.getItemKey(index), itemKey) && configValues.onItemClick) {
            callConsumer(configValues.onItemClick, {
                index: index,
                event: event,
            });
        }

        return handled;
    }

    function toggle(index: number): void {
        if (destroyed || !isValidIndex(index)) return;

        applySelectionUpdate(
            "toggle",
            function (next) {
                const id = configValues.getItemKey(index);

                if (next.selected.has(id)) {
                    next.selected.delete(id);
                } else {
                    if (configValues.mode === "single") {
                        next.selected.clear();
                    }

                    next.selected.add(id);
                }

                next.anchor = index;
                next.focused = index;
            },
        );
    }

    function deselect(index: number): void {
        if (destroyed || !isValidIndex(index)) return;

        applySelectionUpdate(
            "deselect",
            function (next) {
                next.selected.delete(configValues.getItemKey(index));
            },
        );
    }

    // Adds the specified range to the existing selection.
    function selectRange(fromIndex: number, toIndex: number): void {
        if (destroyed || configValues.mode === "single" || !isValidIndex(fromIndex) || !isValidIndex(toIndex)) {
            return;
        }

        applySelectionUpdate(
            "select-range",
            function (next) {
                addRange(next.selected, fromIndex, toIndex);

                next.anchor = fromIndex;
                next.focused = toIndex;
            },
        );
    }

    function selectAll(): void {
        if (destroyed || configValues.mode === "single") {
            return;
        }

        applySelectionUpdate(
            "select-all",
            function (next) {
                if (configValues.count > 0) {
                    addRange(next.selected, 0, configValues.count - 1);
                }
            },
        );
    }

    function clear(): void {
        if (destroyed || (selected.size === 0 && anchor === null)) {
            return;
        }

        selected.clear();

        anchor = null;

        setChanged();
        notify();
    }

    function resetSelection(): void {
        if (destroyed) return;
        if (!marqueeing) return clear();

        resetMarquee(true);
        notify();
    }

    // endregion

    // region --- Keyboard ---------------------------------------------------------------------------------------------
    // Synchronize logical focus without selecting an item or requesting DOM focus.
    function setFocused(index: number | null): void {
        if (destroyed || (index !== null && !isValidIndex(index)) || focused === index) {
            return;
        }

        focused = index;

        setChanged();
        notify();
    }

    function handleFocusIn(event: Partial<Pick<FocusEvent, "target">>) {
        if (destroyed || !configValues.itemSelector) return;

        const target = event.target as HTMLElement | null;

        if (!target || typeof target.closest !== "function") {
            return;
        }

        try {
            const item = target.closest(configValues.itemSelector);

            if (!item || item === container) return;

            setFocused(configValues.getItemIndex ? configValues.getItemIndex(item) : collectItemElements().indexOf(item));
        } catch (error) {
            handleSelectionError("focus", error);
        }
    }

    function handleKeydown(event: KeyboardEvent) {
        if (destroyed || !configValues.keyboardShortcutsEnabled) {
            return;
        }

        try {
            if (shouldIgnoreKeyboard(event)) return;
        } catch (error) {
            handleSelectionError("keyboard", error);

            return;
        }

        const key = event.key;

        if ((event.metaKey || event.ctrlKey) && (key === "ArrowUp" || key === "ArrowDown")) {
            return;
        }

        if (key === "Escape") {
            if (marqueeing) event.preventDefault();

            resetSelection();

            return;
        }

        // The consumer decides whether Enter opens, previews, or confirms anything.
        if (key === "Enter") {
            if (configValues.onEnter) {
                event.preventDefault();
                callConsumer(configValues.onEnter, {
                    state: getState(),
                    event: event,
                });
            }

            return;
        }

        if (configValues.count === 0) return;

        // Select all
        if ((event.metaKey || event.ctrlKey) && (key === "a" || key === "A")) {
            event.preventDefault();
            selectAll();

            return;
        }

        // Toggle the focused item
        if (key === " " && focused !== null) {
            event.preventDefault();
            toggle(focused);

            return;
        }

        // Arrow navigation (grid-aware — Up/Down move by a row, Left/Right by one)
        if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
            return;
        }

        event.preventDefault();

        const updated = applySelectionUpdate(
            "keyboard",
            function (next) {
                const columnCount = getResolvedColumnCount();
                const delta = getArrowDelta(key, columnCount);
                let nextIndex;

                if (next.focused === null) {
                    if (delta > 0) {
                        nextIndex = 0;
                    } else {
                        nextIndex = configValues.count - 1;
                    }
                } else {
                    nextIndex = Math.max(0, Math.min(configValues.count - 1, next.focused + delta));
                }

                if (next.focused !== null && (key === "ArrowUp" || key === "ArrowDown")) {
                    const direction = key === "ArrowUp" ? -1 : 1;
                    const target = configValues.getVerticalTarget?.(next.focused, direction, columnCount);
                    const nextRow = Math.floor(next.focused / columnCount) + direction;

                    if (target !== undefined) {
                        if (!Number.isInteger(target) || target < 0 || target >= configValues.count) {
                            throw new RangeError(`items.getVerticalTarget must return a valid item index.`);
                        }

                        nextIndex = target;
                    } else if (nextRow < 0 || nextRow * columnCount >= configValues.count) {
                        nextIndex = next.focused;
                    }
                }

                // Plain arrows move focus only; Shift extends selection from the anchor.
                if (event.shiftKey && configValues.mode === "multi") {
                    selectDraftRange(next, next.focused ?? nextIndex, nextIndex);
                } else {
                    next.focused = nextIndex;
                    next.anchor = nextIndex;
                }
            },
        );

        if (updated && !destroyed && focused !== null) {
            const index = focused;

            try {
                const elements = collectItemElements();
                const item = configValues.getItemIndex
                    ? elements.find(function (element) { return configValues.getItemIndex!(element) === index; })
                    : elements[index];

                if (item && "focus" in item && typeof item.focus === "function") {
                    item.focus();
                }
            } catch (error) {
                handleSelectionError("focus", error);
            }

            if (!destroyed && focused === index && configValues.onFocusRequest) {
                callConsumer(configValues.onFocusRequest, {
                    index: index,
                    event: event,
                });
            }
        }
    }

    // Nested controls own their keys; the container and configured item roots remain eligible.
    function shouldIgnoreKeyboard(event: KeyboardEvent) {
        if (event.defaultPrevented) return true;

        const target = event.target as HTMLElement | null;

        if (!target || typeof target.closest !== "function") {
            return false;
        }

        if (target.isContentEditable) return true;

        const control = target.closest(interactiveControlSelector);

        if (!control || control === container || !container!.contains(control)) {
            return false;
        }

        const item = configValues.itemSelector ? target.closest(configValues.itemSelector) : null;

        // Checkboxes keep their native keys, but Escape can cancel the enclosing selection.
        if (event.key === "Escape" && item && control.matches("input[type='checkbox'], [role='checkbox']")) {
            return false;
        }

        // Editable item roots still need their native keyboard behavior.
        return control !== item || control.matches("input, textarea, select, option, [role='textbox'], [role='searchbox'], [role='combobox']");
    }

    // endregion

    // region --- Marquee ----------------------------------------------------------------------------------------------
    let marqueeing = false; // a marquee gesture is in progress
    let marqueeMoved = false; // has it dragged past the threshold (vs a bare click)?
    let marqueeRect: SelectionRect | null = null; // {x, y, width, height} in CONTENT space (scroll included), or null
    let marqueePointerId: number | null = null;
    let marqueeStartX = 0;
    let marqueeStartY = 0;
    let marqueeBase: Set<TKey> | null = null; // ids selected before an additive drag; null means no starting modifier
    let marqueeSnapshot: SelectionMarqueeSnapshot<TKey> | null = null; // selection, anchor, and pending changes before the gesture

    function isMarqueeActive() {
        return marqueeing;
    }

    // Pointer position in the container's CONTENT space, so off-screen items are covered by the box.
    function getContentPoint(event: Pick<MouseEvent, "clientX" | "clientY">) {
        const rect = container!.getBoundingClientRect();

        return {
            x: event.clientX - rect.left - container!.clientLeft + container!.scrollLeft,
            y: event.clientY - rect.top - container!.clientTop + container!.scrollTop,
        };
    }

    function handleMarqueeDown(event: PointerEvent) {
        if (destroyed || !configValues.marqueeEnabled || configValues.mode === "single" || event.button !== 0) {
            return;
        }

        if (marqueeing || event.defaultPrevented) return;

        let snapshot = marqueeSnapshot;

        try {
            const target = event.target as HTMLElement | null;

            if (!target || typeof target.closest !== "function") {
                return;
            }

            if (!configValues.itemSelector && target !== container) {
                return;
            }

            const item = configValues.itemSelector ? target.closest(configValues.itemSelector) : null;

            if (item && item !== container && container!.contains(item)) {
                return;
            }

            if (target.isContentEditable) return;

            const control = target.closest(interactiveControlSelector);

            if (control && control !== container && container!.contains(control)) {
                return;
            }

            const start = getContentPoint(event);

            if (destroyed) return;

            snapshot = marqueeSnapshot = {
                selected: new Set(selected),
                anchor: anchor,
                version: mutationVersion,
                pending: changePending,
            };
            marqueeing = true;
            marqueeMoved = false;
            marqueePointerId = event.pointerId;
            marqueeStartX = start.x;
            marqueeStartY = start.y;
            marqueeBase = event.metaKey || event.ctrlKey || event.shiftKey
                ? new Set(selected)
                : null;

            setChanged();
            container!.setPointerCapture(event.pointerId);
            event.preventDefault();
            notify();
        } catch (error) {
            handleSelectionError("marquee", error, snapshot);
        }
    }

    function handleMarqueeMove(event: PointerEvent) {
        if (destroyed || !marqueeing || event.pointerId !== marqueePointerId) {
            return;
        }

        const snapshot = marqueeSnapshot!;

        applySelectionUpdate(
            "marquee",
            function (next) {
                const point = getContentPoint(event);

                // Below the threshold it's still a click, not a marquee.
                if (!marqueeMoved && Math.abs(point.x - marqueeStartX) < 4 && Math.abs(point.y - marqueeStartY) < 4) {
                    return false;
                }

                next.marquee = {
                    x: Math.min(marqueeStartX, point.x),
                    y: Math.min(marqueeStartY, point.y),
                    width: Math.abs(point.x - marqueeStartX),
                    height: Math.abs(point.y - marqueeStartY),
                };
                const indices = collectResolvedIndicesInRect({
                    x: next.marquee.x,
                    y: next.marquee.y,
                    width: next.marquee.width,
                    height: next.marquee.height,
                });

                if (destroyed || !marqueeing || marqueeSnapshot !== snapshot) {
                    return false;
                }

                next.selected = new Set(marqueeBase);

                for (const index of indices) {
                    if (destroyed || !marqueeing || marqueeSnapshot !== snapshot) {
                        return false;
                    }

                    next.selected.add(configValues.getItemKey(index));
                }
            },
        );
    }

    function handleMarqueeUp(event: PointerEvent) {
        if (destroyed || !marqueeing || event.pointerId !== marqueePointerId) {
            return;
        }

        // A bare click on empty space (no drag, no modifier) clears the selection — Finder behavior.
        if (!marqueeMoved && marqueeBase === null && configValues.clearOnEmptyClick) {
            selected.clear();

            anchor = null;

            container?.ownerDocument
                ?.getSelection?.()
                ?.removeAllRanges();
        }

        resetMarquee(false);
        notify();
    }

    function handleMarqueeCancel(event: PointerEvent) {
        if (destroyed || !marqueeing || event.pointerId !== marqueePointerId) {
            return;
        }

        if (event.type === "lostpointercapture" && event.target !== container) {
            return;
        }

        resetSelection();
    }

    function resetMarquee(restoreSelection: boolean) {
        if (!marqueeing) return;

        const pointerId = marqueePointerId!;
        const snapshot = marqueeSnapshot!;
        const unpublished = changePending && mutationVersion === snapshot.version + 1
            && (restoreSelection || (anchor === snapshot.anchor && hasSameSelectionOrder(snapshot.selected)));

        // Preserve focus changes made through navigation or native DOM focus during the gesture.
        if (restoreSelection) {
            selected.clear();
            snapshot.selected.forEach(function (id: TKey) { selected.add(id); });

            anchor = snapshot.anchor;
        }

        // Clear the gesture before releasing capture, which can emit lostpointercapture.
        marqueeing = false;
        marqueeMoved = false;
        marqueeRect = null;
        marqueePointerId = null;
        marqueeStartX = 0;
        marqueeStartY = 0;
        marqueeBase = null;
        marqueeSnapshot = null;

        setChanged();

        // Capture callbacks can cancel a start before it was delivered. Preserve that net no-op,
        // before releasing capture or reporting errors can reenter and publish newer changes.
        if (unpublished) changePending = snapshot.pending;

        const version = mutationVersion;

        try {
            if (container!.hasPointerCapture(pointerId)) {
                container!.releasePointerCapture(pointerId);
            }
        } catch (error) {
            if (!restoreSelection && mutationVersion === version && (anchor !== snapshot.anchor || !hasSameSelectionOrder(snapshot.selected))) {
                selected.clear();
                snapshot.selected.forEach(function (id: TKey) { selected.add(id); });

                anchor = snapshot.anchor;

                setChanged();
            }

            handleSelectionError("pointer-capture", error);
        }
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // make future work and future destroy calls harmless

        resetMarquee(true);
        removeElementListeners();
        unregisterShortcuts?.();

        unregisterShortcuts = null;
        shortcutTarget = null;

        configCleanups.forEach(function (cleanup) {
            cleanup();
        });

        configCleanups.length = 0; // release references to the cleanup functions and their event targets

        notifier.destroy();
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        setFocused: setFocused,
        setElement: setElement,
        setCollection: setCollection,
        handleItemClick: handleItemClick,
        select: select,
        extendRange: selectExtendedRange,
        toggle: toggle,
        deselect: deselect,
        selectRange: selectRange,
        selectAll: selectAll,
        cancel: resetSelection,
        clear: clear,
        isSelected: isSelected,
        destroy: destroy,
    };
}

function getArrowDelta(key: string, columns: number) {
    if (key === "ArrowUp") {
        return -columns;
    }

    if (key === "ArrowDown") {
        return columns;
    }

    if (key === "ArrowLeft") {
        return -1;
    }

    if (key === "ArrowRight") {
        return 1;
    }

    return 0;
}

const configurationLayout = {
    count: {
        path: ["items", "count"],
    },
    getItemKey: {
        path: ["items", "getItemKey"],
    },
    mode: {
        path: ["mode"],
    },
    keyboardShortcutsEnabled: {
        path: ["shortcuts", "enabled"],
    },
    pageShortcutsEnabled: {
        path: ["shortcuts", "page", "enabled"],
    },
    defaultShortcutTarget: {
        path: ["shortcuts", "page", "defaultTarget"],
    },
    toggleOnClickWhenSelected: {
        path: ["click", "toggleWhenSelected"],
    },
    calculateColumnCount: {
        path: ["items", "calculateColumnCount"],
    },
    getVerticalTarget: {
        path: ["items", "getVerticalTarget"],
    },
    marqueeEnabled: {
        path: ["marquee", "enabled"],
    },
    delegateClicks: {
        path: ["click", "delegate"],
    },
    clearOnEmptyClick: {
        path: ["click", "clearOnEmpty"],
    },
    collectIndicesInRect: {
        path: ["marquee", "collectIndicesInRect"],
    },
    itemSelector: {
        path: ["items", "selector"],
    },
    getItemIndex: {
        path: ["items", "getItemIndex"],
    },
    onItemClick: {
        path: ["events", "onItemClick"],
        optional: true,
    },
    onEnter: {
        path: ["events", "onEnter"],
        optional: true,
    },
    onFocusRequest: {
        path: ["events", "onFocusRequest"],
        optional: true,
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;
