import { callConsumer, createNotifier, createErrorReporter, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { VirtualizerReactiveConfig } from "#headless/virtualize/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { VirtualizerItem, VirtualizerKeyItem, VirtualizerConfigFields, VirtualizerState, VirtualizerOptions, VirtualizerEngine, VirtualizerItemRect, VirtualizerRect } from "#headless/virtualize/types.js";

export type { VirtualizerConfigSnapshot, VirtualizerReactiveConfig, VirtualizerStrategy, VirtualizerItem, VirtualizerState, VirtualizerConfig, VirtualizerOptions, VirtualizerEngine, VirtualizerItemRect, VirtualizerRect } from "#headless/virtualize/types.js";

export function createVirtualizer<T = never>(options: VirtualizerOptions<T>): VirtualizerEngine<T> {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: gridElement, config: config } = options;
    const {
        items: {
            data: data,
            count: count = 0,
            getItemKey: getItemKey = function (_item: VirtualizerKeyItem<T>, index: number) { return index; },
        } = {},
        layout: {
            strategy: strategy = "auto",
            threshold: threshold = 1500,
        } = {},
        viewport: {
            scrollElement: scrollElement = gridElement,
            overscan: overscan = 3,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createVirtualizer: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.getBoundingClientRect !== "function" || !("ownerDocument" in options.element)) {
            throw new TypeError(`createVirtualizer: 'element' must be a DOM element.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createVirtualizer: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof VirtualizerConfigFields<T>>) {
        if (update) {
            if (destroyed) return false;

            const values = {
                threshold: configValues.threshold,
                count: configValues.count,
                getItemKey: configValues.getItemKey,
                strategy: configValues.strategy,
                scrollElement: configValues.scrollElement,
                overscan: configValues.overscan,
                data: configValues.data,
                onChange: configValues.onChange,
                onError: configValues.onError,
                ...(update.values as Partial<VirtualizerConfigFields<T>>),
                [update.key]: update.value,
            };

            if (values.data !== undefined && !Array.isArray(values.data)) {
                throw new TypeError(`items.data must be an array when provided.`);
            }

            if (!Number.isInteger(values.count) || values.count < 0) {
                throw new TypeError(`items.count must be a non-negative integer.`);
            }

            if (typeof values.getItemKey !== "function") {
                throw new TypeError(`items.getItemKey must be a function.`);
            }

            if (!["css", "virtual", "auto"].includes(values.strategy)) {
                throw new TypeError(`layout.strategy must be 'css', 'virtual', or 'auto'.`);
            }

            if (!Number.isInteger(values.threshold) || values.threshold < 0) {
                throw new TypeError(`layout.threshold must be a non-negative integer.`);
            }

            if (!values.scrollElement || typeof values.scrollElement.getBoundingClientRect !== "function" || typeof values.scrollElement.addEventListener !== "function" || typeof values.scrollElement.removeEventListener !== "function" || values.scrollElement.ownerDocument !== gridElement.ownerDocument) {
                throw new TypeError(`viewport.scrollElement must be a DOM element in the grid document.`);
            }

            if (!Number.isInteger(values.overscan) || values.overscan < 0) {
                throw new TypeError(`viewport.overscan must be a non-negative integer.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (data !== undefined && !Array.isArray(data)) {
            throw new TypeError(`items.data must be an array when provided.`);
        }

        if (!Number.isInteger(count) || count < 0) {
            throw new TypeError(`items.count must be a non-negative integer.`);
        }

        if (typeof getItemKey !== "function") {
            throw new TypeError(`items.getItemKey must be a function.`);
        }

        if (!["css", "virtual", "auto"].includes(strategy)) {
            throw new TypeError(`layout.strategy must be 'css', 'virtual', or 'auto'.`);
        }

        if (!Number.isInteger(threshold) || threshold < 0) {
            throw new TypeError(`layout.threshold must be a non-negative integer.`);
        }

        if (!scrollElement || typeof scrollElement.getBoundingClientRect !== "function" || typeof scrollElement.addEventListener !== "function" || typeof scrollElement.removeEventListener !== "function" || scrollElement.ownerDocument !== gridElement.ownerDocument) {
            throw new TypeError(`viewport.scrollElement must be a DOM element in the grid document.`);
        }

        if (!Number.isInteger(overscan) || overscan < 0) {
            throw new TypeError(`viewport.overscan must be a non-negative integer.`);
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
    const configValues: VirtualizerConfigFields<T> = {
        data: data,
        count: count,
        getItemKey: getItemKey,
        strategy: strategy,
        threshold: threshold,
        scrollElement: scrollElement,
        overscan: overscan,
        onChange: onChange,
        onError: onError,
    };
    const ownerDocument = gridElement.ownerDocument; // the grid's own document, so reads work across realms/iframes
    const defaultView = ownerDocument.defaultView!; // the window: for ResizeObserver + scroll reads later
    let destroyed = false; // late scroll/resize events must not still fire callbacks after teardown

    function init() {
        try {

            // Wire up subscribers and listeners first, so nothing that follows goes unheard
            subscribe(function (state) {
                if (configValues.onChange) {
                    callConsumer(configValues.onChange, state);
                }
            });

            registerAllEventListeners();

            // Read the grid's resolved geometry before the first emit
            readGeometry();

            // Emit the initial state so the consumer can render the first window
            notify();
        } catch (error) {
            destroy();

            throw error;
        }
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = []; // teardown functions, collected so everything can be undone at once

    let removeScrollListener: (() => void) | null = null;

    function registerEventListener<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) {
        target.addEventListener(type, handler as EventListener, options);

        cleanups.push(removeListener);

        function removeListener() { target.removeEventListener(type, handler as EventListener, options); }

        return removeListener;
    }

    function registerAllEventListeners() {

        // Grid geometry — re-derive columns + cell size when the container width changes
        if (typeof defaultView.ResizeObserver === "function") {
            resizeObserver = new defaultView.ResizeObserver(function () {
                handleResize();
            });

            cleanups.push(function () {
                resizeObserver!.disconnect();
            });

            resizeObserver.observe(gridElement);

            if (gridElement.parentElement) {
                resizeObserver.observe(gridElement.parentElement);
            }
        }

        // Column styles can change without resizing the container. Child changes also let us measure the initial item.
        if (typeof defaultView.MutationObserver === "function") {
            layoutObserver = new defaultView.MutationObserver(function (records) {
                if (!cellAspect || records.some(function (record) { return record.type === "attributes"; })) {
                    handleResize();
                }
            });

            layoutObserver.observe(gridElement, {
                childList: true,
                attributes: true,
                attributeFilter: ["style", "class"],
            });
            cleanups.push(function () {
                layoutObserver?.disconnect();
            });
        }

        registerScrollEventListeners();
    }

    function registerScrollEventListeners() {
        const previous = removeScrollListener;

        removeScrollListener = null;

        if (previous) {
            previous();

            const index = cleanups.indexOf(previous);

            if (index !== -1) cleanups.splice(index, 1);
        }

        const target = configValues.scrollElement;

        // Scroll — ignore callbacks retained from a replaced target.
        const remove = registerEventListener(
            target,
            "scroll",
            function () {
                if (configValues.scrollElement === target) {
                    handleScroll();
                }
            },
            {
                passive: true,
            },
        );

        removeScrollListener = remove;
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    let lastLayout: ReturnType<typeof getLayout> | null = null;

    let lastKeys: (string | number)[] = [];

    let preparationRevision = 0;

    const notifier = createNotifier(function () { return getSnapshot(lastLayout!, lastKeys); });

    const subscriptions = new WeakMap<(state: VirtualizerState<T>) => void, (state: VirtualizerState<T>) => void>();

    // Subscribe to changes. The listener gets state on every change (not immediately — read getState() for the first paint). Returns an unsubscribe function.
    function subscribe(listener: (state: VirtualizerState<T>) => void): () => void {
        if (typeof listener !== "function") {
            throw new TypeError(`createNotifier: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        let wrapped = subscriptions.get(listener);

        if (!wrapped) {
            function callListener(state: VirtualizerState<T>) {
                const copy: VirtualizerState<T> = {
                    config: state.config,
                    strategy: state.strategy,
                    totalSize: state.totalSize,
                    columns: state.columns,
                    cellWidth: state.cellWidth,
                    cellHeight: state.cellHeight,
                    count: state.count,
                    items: state.items.map(function (item) {
                        const entry: VirtualizerItem<never> & { item?: T } = {
                            key: item.key,
                            index: item.index,
                            start: item.start,
                            size: item.size,
                            style: {
                                ...item.style,
                            },
                        };

                        if ("item" in item) {
                            entry.item = item.item as T;
                        }

                        return entry as VirtualizerItem<T>;
                    }),
                    containerStyle: {
                        ...state.containerStyle,
                    },
                };

                if (state.range) {
                    copy.range = {
                        startIndex: state.range.startIndex,
                        endIndex: state.range.endIndex,
                    };
                }

                listener(copy);
            }

            wrapped = callListener;

            subscriptions.set(listener, wrapped);
        }

        // Stable wrappers retain duplicate subscription identity while isolating owned snapshots.
        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        if (destroyed) return;

        const revision = ++preparationRevision;
        const layout = getLayout();
        const keys = getKeys(layout, revision);

        if (destroyed || revision !== preparationRevision) {
            return;
        }

        applyLayoutSnapshot(layout, keys);
    }

    function getState(): VirtualizerState<T> {
        const layout = getLayout();

        return getSnapshot(layout, getKeys(layout));
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<VirtualizerConfigFields<T>, VirtualizerReactiveConfig<T>>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,

        isOpaque: function (_value, path) { return path.length === 1 && path[0] === "data"; },

        read: {
            count: function () { return getCount(); },
        },
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        apply: {
            data: function (value, update) { setLayoutConfig("data", value, update); },

            count: function (value, update) { setLayoutConfig("count", value, update); },

            getItemKey: function (value, update) { setLayoutConfig("getItemKey", value, update); },

            strategy: function (value, update) { setLayoutConfig("strategy", value, update); },

            threshold: function (value, update) { setLayoutConfig("threshold", value, update); },

            overscan: function (value, update) { setLayoutConfig("overscan", value, update); },

            scrollElement: setScrollElement,

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (!destroyed) {
                reportError("config-update-failed", "A virtualizer setting could not be updated.", {
                    key: update.key,
                    error: error,
                });
            }
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function setLayoutConfig<K extends "data" | "count" | "getItemKey" | "strategy" | "threshold" | "overscan">(key: K, value: VirtualizerConfigFields<T>[K], update: ConfigUpdate<keyof VirtualizerConfigFields<T>>) {
        if (Object.is(configValues[key], value)) {
            return;
        }

        const revision = ++preparationRevision;
        const values = {
            threshold: configValues.threshold,
            count: configValues.count,
            getItemKey: configValues.getItemKey,
            strategy: configValues.strategy,
            scrollElement: configValues.scrollElement,
            overscan: configValues.overscan,
            data: configValues.data,
            onChange: configValues.onChange,
            onError: configValues.onError,
            ...(update.values as Partial<VirtualizerConfigFields<T>>),
            [key]: value,
        };
        const layout = getLayout(values);
        const keys = getKeys(layout, revision, values);

        if (destroyed || revision !== preparationRevision) {
            return;
        }

        configValues.data = values.data;
        configValues.count = values.count;
        configValues.getItemKey = values.getItemKey;
        configValues.strategy = values.strategy;
        configValues.threshold = values.threshold;
        configValues.overscan = values.overscan;

        applyLayoutSnapshot(layout, keys);
    }

    function setScrollElement(value: HTMLElement) {
        if (configValues.scrollElement === value) return;

        const previous = configValues.scrollElement;
        const previousTop = scrollTop;

        if (scrollFrame !== null) {
            defaultView.cancelAnimationFrame(scrollFrame);
        }

        scrollFrameRevision++;
        scrollFrame = null;
        configValues.scrollElement = value;
        scrollTop = value.scrollTop;
        try {
            registerScrollEventListeners();
            notify();
        } catch (error) {
            configValues.scrollElement = previous;
            scrollTop = previousTop;

            registerScrollEventListeners();

            throw error;
        }
    }

    // endregion

    // region --- Snapshots --------------------------------------------------------------------------------------------
    function getKeys(layout: ReturnType<typeof getLayout>, revision?: number, values = configValues) {
        const keys = [];

        for (let index = layout.startIndex; index <= layout.endIndex; index++) {
            if (revision !== undefined && (destroyed || revision !== preparationRevision)) {
                break;
            }

            const item = values.data === undefined ? index : values.data[index];

            keys.push(values.getItemKey(item as VirtualizerKeyItem<T>, index));
        }

        return keys;
    }

    function createItem(key: string | number, index: number, style: Record<string, string | number>): VirtualizerItem<T> {
        const entry = {
            key: key,
            index: index,
            start: null,
            size: null,
            style: style,
        };

        if (configValues.data === undefined) {
            return entry as VirtualizerItem<T>;
        }

        return {
            key: key,
            index: index,
            start: null,
            size: null,
            style: style,
            item: configValues.data[index],
        } as VirtualizerItem<T>;
    }

    function getSnapshot(layout: ReturnType<typeof getLayout>, keys: (string | number)[]): VirtualizerState<T> {
        return layout.strategy === "virtual" ? createVirtualState(layout, keys) : createCssState(layout, keys);
    }

    function applyLayoutSnapshot(layout: ReturnType<typeof getLayout>, keys: (string | number)[]) {
        if (configuration.isApplying()) return;

        const previous = lastLayout;
        const changed = configuration.hasChanges() || !previous || layout.strategy !== previous.strategy || layout.count !== previous.count
            || layout.columns !== previous.columns
            || layout.cellWidth !== previous.cellWidth || layout.cellHeight !== previous.cellHeight
            || layout.measuring !== previous.measuring || layout.hasIntrinsicSize !== previous.hasIntrinsicSize || layout.hasAutoRows !== previous.hasAutoRows
            || layout.startIndex !== previous.startIndex || layout.endIndex !== previous.endIndex
            || layout.totalSize !== previous.totalSize
            || layout.paddingTop !== previous.paddingTop || layout.paddingBottom !== previous.paddingBottom
            || keys.length !== lastKeys.length || keys.some(function (key, index) { return !Object.is(key, lastKeys[index]); });

        if (!changed) return;

        lastLayout = layout;
        lastKeys = keys;

        notifier.notify();
    }

    // endregion

    // region --- Geometry ---------------------------------------------------------------------------------------------
    let columns = 1; // how many columns the grid resolved to (1 = a plain list)
    let cellWidth = 0; // a cell's current width, from the resolved track (responsive)
    let cellHeight = 0; // a cell's current height, derived from width × the measured aspect
    let cellAspect = 0; // a cell's height/width ratio, measured once before the rows are pinned
    let rowGap = 0; // the gap between rows
    let colGap = 0; // the gap between columns
    let scrollTop = configValues.scrollElement.scrollTop; // include an already-scrolled container in the initial window
    let scrollFrame: number | null = null; // coalesces scroll events and owns the pending frame for teardown
    let scrollFrameRevision = 0;
    let resizeObserver: ResizeObserver | null = null; // re-reads geometry when the container width changes
    let layoutObserver: MutationObserver | null = null;
    let measurementCell: Element | null = null;

    function getGridOffset(scrollElement: HTMLElement): number {
        if (gridElement === scrollElement || !scrollElement.contains?.(gridElement)) {
            return 0;
        }

        return scrollElement.scrollTop + gridElement.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top - scrollElement.clientTop;
    }

    // Read the browser's RESOLVED grid: columns + track width from computed style; cell aspect measured once.
    function readGeometry() {
        const computed = defaultView.getComputedStyle(gridElement);
        const tracks = computed.gridTemplateColumns
            .split(" ")
            .filter(function (token) { return token.indexOf("px") !== -1; });

        columns = Math.max(1, tracks.length);
        rowGap = parseFloat(computed.rowGap) || 0;
        colGap = parseFloat(computed.columnGap) || 0;

        const firstCell = gridElement.firstElementChild;

        // Track width is reliable even under size containment; fall back to measuring for a non-grid list.
        cellWidth = parseFloat(tracks[0]) || (firstCell ? firstCell.getBoundingClientRect().width : 0);

        // Measure the cell's aspect ratio ONCE, before we pin the rows, then derive height from the width.
        if (!cellAspect && firstCell) {
            if (configValues.data !== undefined && measurementCell !== firstCell) {
                if (measurementCell) {
                    resizeObserver?.unobserve(measurementCell);
                }

                measurementCell = firstCell;

                resizeObserver?.observe(firstCell);
            }

            const rect = firstCell.getBoundingClientRect();

            if (rect.width > 0 && rect.height > 0) {
                cellAspect = rect.height / rect.width;

                if (measurementCell) {
                    resizeObserver?.unobserve(measurementCell);
                }

                measurementCell = null;
            }
        }

        cellHeight = cellAspect ? cellWidth * cellAspect : cellWidth;
    }

    function handleResize() {
        if (destroyed) return;

        readGeometry();

        scrollTop = configValues.scrollElement.scrollTop;

        notify();
    }

    function handleScroll() {
        if (destroyed || scrollFrame !== null) return;

        const revision = ++scrollFrameRevision;

        scrollFrame = defaultView.requestAnimationFrame(function () {
            if (destroyed || revision !== scrollFrameRevision) {
                return;
            }

            scrollFrame = null;

            scrollTop = configValues.scrollElement.scrollTop;

            notify();
        });
    }

    // endregion

    // region --- CSS Strategy -----------------------------------------------------------------------------------------
    function createCssState(layout: ReturnType<typeof getLayout>, keys: (string | number)[]): VirtualizerState<T> {

        // Pin the grid's row height so off-screen (size-contained) rows can't collapse and overlap.
        const containerStyle: Record<string, string | number> = layout.hasAutoRows
            ? {
                    gridAutoRows: layout.cellHeight + "px",
                }
            : {};
        const items = keys.map(function (key, index) {
            const style: Record<string, string | number> = {};

            if (!layout.measuring) {
                style.contentVisibility = "auto";

                if (layout.hasIntrinsicSize) {
                    style.containIntrinsicSize = layout.cellWidth + "px " + layout.cellHeight + "px";
                }
            }

            return createItem(key, index, style);
        });

        return {
            config: configuration.getSnapshot(),
            strategy: "css",
            items: items,
            totalSize: null,
            containerStyle: containerStyle,
            columns: layout.columns,
            cellWidth: layout.cellWidth,
            cellHeight: layout.cellHeight,
            count: layout.count,
        };
    }

    // endregion

    // region --- Virtual Strategy -------------------------------------------------------------------------------------
    function resolveStrategy(values = configValues) {
        if (values.strategy !== "auto") {
            return values.strategy;
        }

        return getCount(values) > values.threshold ? "virtual" : "css";
    }

    function getCount(values = configValues): number {
        return values.data?.length ?? values.count;
    }

    function getLayout(values = configValues) {
        const count = getCount(values);
        const measuring = values.data !== undefined && count > 0 && !cellAspect;
        const currentStrategy = resolveStrategy(values);
        const rowHeight = cellHeight + rowGap;
        const totalRows = Math.ceil(count / columns);
        const viewportHeight = values.scrollElement.clientHeight;
        const gridScrollTop = scrollTop - getGridOffset(values.scrollElement);
        const firstRow = rowHeight > 0 ? Math.max(0, Math.min(totalRows - 1, Math.floor(gridScrollTop / rowHeight))) : 0;
        const visibleRows = rowHeight > 0 ? Math.ceil(Math.max(0, viewportHeight + Math.min(0, gridScrollTop)) / rowHeight) : 0;
        const startRow = Math.max(0, firstRow - values.overscan);
        const endRow = Math.min(totalRows - 1, firstRow + visibleRows + values.overscan);
        const totalHeight = totalRows ? totalRows * rowHeight - rowGap : 0;
        const layout = {
            measuring: measuring,
            strategy: currentStrategy,
            count: count,
            columns: columns,
            cellWidth: getRoundedValue(cellWidth, 2),
            cellHeight: getRoundedValue(cellHeight, 2),
            hasIntrinsicSize: currentStrategy === "css" && count > 0 && !!(cellWidth && cellHeight),
            hasAutoRows: currentStrategy === "virtual" || !!(cellAspect && cellHeight),
            startIndex: currentStrategy === "virtual" ? startRow * columns : 0,
            endIndex: currentStrategy === "virtual" ? Math.min(count - 1, (endRow + 1) * columns - 1) : count - 1,
            totalSize: currentStrategy === "virtual" ? getRoundedValue(totalHeight, 2) : null,
            paddingTop: currentStrategy === "virtual" ? getRoundedValue(startRow * rowHeight, 2) : 0,
            paddingBottom: currentStrategy === "virtual" ? getRoundedValue(Math.max(0, totalRows - 1 - endRow) * rowHeight, 2) : 0,
        };

        if (measuring) {
            layout.startIndex = 0;
            layout.endIndex = 0;
            layout.hasIntrinsicSize = false;
            layout.hasAutoRows = false;
            layout.totalSize = null;
            layout.paddingTop = 0;
            layout.paddingBottom = 0;
        }

        return layout;
    }

    function createVirtualState(layout: ReturnType<typeof getLayout>, keys: (string | number)[]): VirtualizerState<T> {
        const items = keys.map(function (key, index) { return createItem(key, layout.startIndex + index, {}); });

        return {
            config: configuration.getSnapshot(),
            strategy: "virtual",
            items: items,
            totalSize: layout.totalSize,
            containerStyle: layout.measuring
                ? {}
                : {
                        gridAutoRows: layout.cellHeight + "px",
                        paddingTop: layout.paddingTop + "px",
                        paddingBottom: layout.paddingBottom + "px",
                    },
            columns: layout.columns,
            cellWidth: layout.cellWidth,
            cellHeight: layout.cellHeight,
            count: layout.count,
            range: {
                startIndex: layout.startIndex,
                endIndex: layout.endIndex,
            },
        };
    }

    // endregion

    // region --- Scroll Controls --------------------------------------------------------------------------------------
    function scrollToOffset(offset: number): void {
        if (destroyed) return;

        if (typeof offset !== "number" || !Number.isFinite(offset)) {
            throw new TypeError(`scrollToOffset: 'offset' must be a finite number.`);
        }

        configValues.scrollElement.scrollTop = Math.max(0, offset); // the browser clamps the upper bound
    }

    function scrollToIndex(index: number): void {
        if (destroyed) return;

        if (!Number.isInteger(index) || index < 0) {
            throw new TypeError(`scrollToIndex: 'index' must be a non-negative integer.`);
        }

        const rowHeight = cellHeight + rowGap;

        scrollToOffset(getGridOffset(configValues.scrollElement) + Math.floor(index / columns) * rowHeight);
    }

    // endregion

    // region --- Positioning ------------------------------------------------------------------------------------------
    function getItemRect(index: number): VirtualizerItemRect {
        const rowHeight = cellHeight + rowGap;
        const colWidth = cellWidth + colGap;

        return {
            top: Math.floor(index / columns) * rowHeight,
            left: (index % columns) * colWidth,
            width: cellWidth,
            height: cellHeight,
        };
    }

    function getIndicesInRect(rect: VirtualizerRect): number[] {
        if (cellWidth <= 0 || cellHeight <= 0 || rect.width < 0 || rect.height < 0) {
            return [];
        }

        const rowHeight = cellHeight + rowGap;
        const colWidth = cellWidth + colGap;

        const bottom = rect.y + rect.height;
        const right = rect.x + rect.width;
        const startRow = Math.max(0, Math.floor(rect.y / rowHeight));
        const endRow = Math.min(Math.ceil(getCount() / columns) - 1, Math.floor(bottom / rowHeight));
        const startCol = Math.max(0, Math.floor(rect.x / colWidth));
        const endCol = Math.min(columns - 1, Math.floor(right / colWidth));
        const indices = [];

        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const index = row * columns + col;

                if (index >= getCount()) break;

                const item = getItemRect(index);

                if (right > item.left && rect.x < item.left + item.width
                    && bottom > item.top && rect.y < item.top + item.height) {
                    indices.push(index);
                }
            }
        }

        return indices;
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // make future work and future destroy calls harmless

        notifier.destroy();

        if (scrollFrame !== null) {
            defaultView.cancelAnimationFrame(scrollFrame);
        }

        scrollFrame = null;

        cleanups.forEach(function (cleanup) {
            cleanup();
        });

        cleanups.length = 0; // release references to the cleanup functions and their event targets
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        scrollToIndex: scrollToIndex,
        scrollToOffset: scrollToOffset,
        getItemRect: getItemRect,
        getIndicesInRect: getIndicesInRect,
        destroy: destroy,
    };
}

function getRoundedValue(value: number, places: number) {
    const factor = Math.pow(10, places);

    return Math.round(value * factor) / factor;
}

const configurationLayout = {
    data: {
        path: ["items", "data"],
        optional: true,
    },
    count: {
        path: ["items", "count"],
    },
    getItemKey: {
        path: ["items", "getItemKey"],
    },
    strategy: {
        path: ["layout", "strategy"],
    },
    threshold: {
        path: ["layout", "threshold"],
    },
    scrollElement: {
        path: ["viewport", "scrollElement"],
    },
    overscan: {
        path: ["viewport", "overscan"],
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
