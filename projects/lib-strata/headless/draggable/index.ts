import { callConsumer, createNotifier, createErrorReporter, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { DraggableReactiveConfig, DraggableSnapTarget, DraggableSnapZone } from "#headless/draggable/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { DraggableConfigFields, DraggableSize, DraggableState, DraggableResizeSide, DraggableOptions, DraggableEngine } from "#headless/draggable/types.js";

export type { DraggableConfigSnapshot, DraggableReactiveConfig, DraggableAxis, DraggableBounds, DraggableResizeSide, DraggableSnapTarget, DraggableSnapZone, DraggableState, DraggableError, DraggableConfig, DraggableOptions, DraggableEngine } from "#headless/draggable/types.js";

export function createDraggable(options: DraggableOptions): DraggableEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: element, config: config } = options;
    const {
        position: initialPosition = {
            x: 0,
            y: 0,
        },
        size: initialSize,
        drag: {
            handle: handle = null,
            axis: axis = "both",
            bounds: bounds = "none",
            threshold: threshold = 5,
        } = {},
        enabled: disabled = true,
        snap: { enabled: snapEnabled = false } = {},
        resize: {
            enabled: resizeEnabled = false,
            handles: resizeHandles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as DraggableResizeSide[],
            limits: {
                minWidth: minWidth = 0,
                minHeight: minHeight = 0,
                maxWidth: maxWidth = Infinity,
                maxHeight: maxHeight = Infinity,
            } = {},
            aspectRatio: aspectRatio = null,
            edgeSize: resizeEdgeSize = 12,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createDraggable: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || typeof options.element.getBoundingClientRect !== "function" || !("ownerDocument" in options.element)) {
            throw new TypeError(`createDraggable: 'element' must be a DOM element.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createDraggable: 'config' must be an options object.`);
        }

        const rect = options.element.getBoundingClientRect();

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout, {
                size: {
                    width: rect.width,
                    height: rect.height,
                },
            }),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof DraggableConfigFields>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                onChange: configValues.onChange,
                onError: configValues.onError,
                position: configValues.position,
                size: configValues.size,
                handle: configValues.handle,
                axis: configValues.axis,
                bounds: configValues.bounds,
                threshold: configValues.threshold,
                disabled: configValues.disabled,
                resizeEnabled: configValues.resizeEnabled,
                snapEnabled: configValues.snapEnabled,
                resizeHandles: configValues.resizeHandles,
                minWidth: configValues.minWidth,
                minHeight: configValues.minHeight,
                maxWidth: configValues.maxWidth,
                maxHeight: configValues.maxHeight,
                aspectRatio: configValues.aspectRatio,
                resizeEdgeSize: configValues.resizeEdgeSize,
            }, update.values as Partial<DraggableConfigFields>, {
                [update.key]: update.value,
            });

            if (typeof values.snapEnabled !== "boolean") {
                throw new TypeError(`snap.enabled must be a boolean.`);
            }

            if (!values.position || typeof values.position !== "object" || Array.isArray(values.position) || !Number.isFinite(values.position.x) || !Number.isFinite(values.position.y)) {
                throw new TypeError(`position must contain finite x and y coordinates.`);
            }

            if (values.size === undefined || (!values.size || typeof values.size !== "object" || Array.isArray(values.size) || !Number.isFinite(values.size.width) || !Number.isFinite(values.size.height))) {
                throw new TypeError(`size must contain finite width and height values when provided.`);
            }

            if (values.handle !== null && typeof values.handle !== "string" && (!values.handle || typeof values.handle.addEventListener !== "function" || typeof values.handle.removeEventListener !== "function")) {
                throw new TypeError(`drag.handle must be null, a CSS selector string, or a DOM element.`);
            }

            if (!["both", "x", "y"].includes(values.axis)) {
                throw new TypeError(`drag.axis must be 'both', 'x', or 'y'.`);
            }

            if (!isValidBounds(values.bounds)) {
                throw new TypeError(`drag.bounds must be 'none', 'parent', 'viewport', a DOM element, or a rect.`);
            }

            if (typeof values.threshold !== "number" || !Number.isFinite(values.threshold) || values.threshold < 0) {
                throw new TypeError(`drag.threshold must be a number >= 0.`);
            }

            if (typeof values.disabled !== "boolean") {
                throw new TypeError(`enabled must be a boolean.`);
            }

            if (typeof values.resizeEnabled !== "boolean") {
                throw new TypeError(`resize.enabled must be a boolean.`);
            }

            if (!Array.isArray(values.resizeHandles) || !values.resizeHandles.every(function (side) { return ["nw", "n", "ne", "e", "se", "s", "sw", "w"].includes(side); })) {
                throw new TypeError(`resize.handles must be an array of 'nw','n','ne','e','se','s','sw','w'.`);
            }

            if (!Number.isFinite(values.minWidth) || values.minWidth < 0) {
                throw new TypeError(`resize.limits.minWidth must be a number >= 0.`);
            }

            if (!Number.isFinite(values.minHeight) || values.minHeight < 0) {
                throw new TypeError(`resize.limits.minHeight must be a number >= 0.`);
            }

            if (values.maxWidth !== Infinity && (!Number.isFinite(values.maxWidth) || values.maxWidth < 0)) {
                throw new TypeError(`resize.limits.maxWidth must be a number >= 0 (or Infinity).`);
            }

            if (values.maxHeight !== Infinity && (!Number.isFinite(values.maxHeight) || values.maxHeight < 0)) {
                throw new TypeError(`resize.limits.maxHeight must be a number >= 0 (or Infinity).`);
            }

            if (values.aspectRatio !== null && values.aspectRatio !== "auto" && (typeof values.aspectRatio !== "number" || !Number.isFinite(values.aspectRatio) || values.aspectRatio <= 0)) {
                throw new TypeError(`resize.aspectRatio must be null, 'auto', or a positive number.`);
            }

            if (!Number.isFinite(values.resizeEdgeSize) || values.resizeEdgeSize <= 0) {
                throw new TypeError(`resize.edgeSize must be a number > 0.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            if (values.minWidth > values.maxWidth || values.minHeight > values.maxHeight) {
                throw new TypeError(`createDraggable: 'resize.limits.minWidth'/'resize.limits.minHeight' cannot exceed 'resize.limits.maxWidth'/'resize.limits.maxHeight'.`);
            }

            if (update.key === "handle" && typeof values.handle === "string") {
                element.querySelector(values.handle);
            }

            return !destroyed;
        }

        if (typeof snapEnabled !== "boolean") {
            throw new TypeError(`snap.enabled must be a boolean.`);
        }

        if (!initialPosition || typeof initialPosition !== "object" || Array.isArray(initialPosition) || !Number.isFinite(initialPosition.x) || !Number.isFinite(initialPosition.y)) {
            throw new TypeError(`position must contain finite x and y coordinates.`);
        }

        if (initialSize !== undefined && (!initialSize || typeof initialSize !== "object" || Array.isArray(initialSize) || !Number.isFinite(initialSize.width) || !Number.isFinite(initialSize.height))) {
            throw new TypeError(`size must contain finite width and height values when provided.`);
        }

        if (handle !== null && typeof handle !== "string" && (typeof handle.addEventListener !== "function" || typeof handle.removeEventListener !== "function")) {
            throw new TypeError(`drag.handle must be null, a CSS selector string, or a DOM element.`);
        }

        if (!["both", "x", "y"].includes(axis)) {
            throw new TypeError(`drag.axis must be 'both', 'x', or 'y'.`);
        }

        if (!isValidBounds(bounds)) {
            throw new TypeError(`drag.bounds must be 'none', 'parent', 'viewport', a DOM element, or a rect.`);
        }

        if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 0) {
            throw new TypeError(`drag.threshold must be a number >= 0.`);
        }

        if (typeof disabled !== "boolean") {
            throw new TypeError(`enabled must be a boolean.`);
        }

        if (typeof resizeEnabled !== "boolean") {
            throw new TypeError(`resize.enabled must be a boolean.`);
        }

        if (!Array.isArray(resizeHandles) || !resizeHandles.every(function (side) { return ["nw", "n", "ne", "e", "se", "s", "sw", "w"].includes(side); })) {
            throw new TypeError(`resize.handles must be an array of 'nw','n','ne','e','se','s','sw','w'.`);
        }

        if (!Number.isFinite(minWidth) || minWidth < 0) {
            throw new TypeError(`resize.limits.minWidth must be a number >= 0.`);
        }

        if (!Number.isFinite(minHeight) || minHeight < 0) {
            throw new TypeError(`resize.limits.minHeight must be a number >= 0.`);
        }

        if (maxWidth !== Infinity && (!Number.isFinite(maxWidth) || maxWidth < 0)) {
            throw new TypeError(`resize.limits.maxWidth must be a number >= 0 (or Infinity).`);
        }

        if (maxHeight !== Infinity && (!Number.isFinite(maxHeight) || maxHeight < 0)) {
            throw new TypeError(`resize.limits.maxHeight must be a number >= 0 (or Infinity).`);
        }

        if (aspectRatio !== null && aspectRatio !== "auto" && (typeof aspectRatio !== "number" || !Number.isFinite(aspectRatio) || aspectRatio <= 0)) {
            throw new TypeError(`resize.aspectRatio must be null, 'auto', or a positive number.`);
        }

        if (!Number.isFinite(resizeEdgeSize) || resizeEdgeSize <= 0) {
            throw new TypeError(`resize.edgeSize must be a number > 0.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        if (minWidth > maxWidth || minHeight > maxHeight) {
            throw new TypeError(`createDraggable: 'resize.limits.minWidth'/'resize.limits.minHeight' cannot exceed 'resize.limits.maxWidth'/'resize.limits.maxHeight'.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const configValues: DraggableConfigFields = {
        position: {
            x: 0,
            y: 0,
        },
        size: {
            width: 0,
            height: 0,
        },
        handle: handle,
        axis: axis,
        bounds: (typeof bounds === "object" && !("getBoundingClientRect" in bounds)
            ? {
                    top: bounds.top,
                    left: bounds.left,
                    right: bounds.right,
                    bottom: bounds.bottom,
                }
            : bounds) as DraggableConfigFields["bounds"],
        threshold: threshold,
        disabled: !disabled,
        snapEnabled: snapEnabled,
        resizeEnabled: resizeEnabled,
        resizeHandles: resizeHandles.slice(),
        minWidth: minWidth,
        minHeight: minHeight,
        maxWidth: maxWidth,
        maxHeight: maxHeight,
        aspectRatio: aspectRatio,
        resizeEdgeSize: resizeEdgeSize,
        onChange: onChange,
        onError: onError,
    };
    const ownerDocument = element.ownerDocument; // the element's own document, so reads work across realms/iframes
    const defaultView = ownerDocument.defaultView!; // the window: for viewport bounds, RAF, and ResizeObserver later
    let handleElement = resolveHandle(); // the sub-element that starts a drag, or the element itself
    let initialized = false;
    let destroyed = false; // late pointer/RAF/resize events must not still fire callbacks after teardown

    function init() {

        // Wire up subscribers and listeners first, so nothing that follows goes unheard
        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });

        registerAllEventListeners();

        // When resizable, seed the size from the element's starting box so getState can report it
        if (configValues.resizeEnabled || configValues.snapEnabled) {
            readSize();
        }

        if (initialSize !== undefined) {
            reactiveConfig.size = initialSize;
        }

        setPosition(initialPosition.x ?? 0, initialPosition.y ?? 0);

        initialized = true;

        // Emit the initial state so the consumer can render the starting position
        notify();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = []; // teardown functions, collected so everything can be undone at once

    const handleCleanups: (() => void)[] = [];
    let handleRevision = 0;

    function registerEventListener<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) {
        const revision = handleRevision;

        function handleEvent(event: Event) {
            if (!destroyed && revision === handleRevision) {
                handler(event as HTMLElementEventMap[K]);
            }
        }

        target.addEventListener(type, handleEvent, options);
        cleanups.push(removeListener);
        handleCleanups.push(removeListener);

        function removeListener() { target.removeEventListener(type, handleEvent, options); }
    }

    function registerAllEventListeners() {
        registerHandleEventListeners();
    }

    function registerHandleEventListeners() {
        handleRevision++;

        for (const cleanup of handleCleanups.splice(0)) {
            cleanup();

            const index = cleanups.indexOf(cleanup);

            if (index !== -1) cleanups.splice(index, 1);
        }

        // Pointer drag — grab on the handle, then track globally via pointer capture
        registerEventListener(
            handleElement,
            "pointerdown",
            function (event) {
                handlePointerDown(event);
            },
        );
        registerEventListener(
            handleElement,
            "pointermove",
            function (event) {
                handlePointerMove(event);
            },
        );
        registerEventListener(
            handleElement,
            "pointerup",
            function (event) {
                handlePointerUp(event);
            },
        );
        registerEventListener(
            handleElement,
            "pointercancel",
            function (event) {
                handlePointerUp(event);
            },
        );

        if (configValues.snapEnabled) {

            // Finish the drag when the handle loses pointer capture.
            registerEventListener(
                handleElement,
                "lostpointercapture",
                function (event) {
                    if (event.target === handleElement) {
                        handlePointerUp(event);
                    }
                },
            );

            if (typeof defaultView.addEventListener === "function") {

                // Recalculate the snap position after a window resize.
                registerEventListener(defaultView, "resize", syncSnapPosition);
            }

            const bounds = configValues.bounds;
            let container;

            if (bounds === "parent") {
                container = element.parentElement;
            } else if (typeof bounds === "object" && "getBoundingClientRect" in bounds) {
                container = bounds;
            } else {
                container = null;
            }

            if (container && defaultView.ResizeObserver) {
                const observer = new defaultView.ResizeObserver(syncSnapPosition);

                observer.observe(container);

                function removeObserver() { observer.disconnect(); }

                cleanups.push(removeObserver);
                handleCleanups.push(removeObserver);
            }
        }

        if (handleElement !== element && configValues.resizeEnabled) {

            // Handle edge resizing separately from the drag handle.
            registerEventListener(
                element,
                "pointerdown",
                function (event) {
                    handlePointerDown(event, true);
                },
            );
            registerEventListener(
                element,
                "pointermove",
                function (event) {
                    if (activePointerId === null && !configValues.disabled) {
                        syncHoverCursor(event);
                    }
                },
            );
            registerEventListener(element, "pointerleave", clearHoverCursor);
        }

        // Hover cursor — clear the resize cursor when the pointer leaves the element
        registerEventListener(handleElement, "pointerleave", clearHoverCursor);
    }

    function clearHoverCursor() {
        if (hoverSide === null) return;

        hoverSide = null;
        if (!resizing) notify();
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier(getState);

    const subscriptions = new WeakMap<(state: DraggableState) => void, (state: DraggableState) => void>();

    let lastPublished: DraggableState | null = null;

    // Subscribe to drag changes. The listener gets state on every change (not immediately — read getState() for the first paint). Returns an unsubscribe function.
    function subscribe(listener: (state: DraggableState) => void): () => void {
        if (typeof listener !== "function") {
            throw new TypeError(`createNotifier: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        let wrapped = subscriptions.get(listener);

        if (!wrapped) {
            function callListener(state: DraggableState) {
                listener({
                    config: state.config,
                    x: state.x,
                    y: state.y,
                    dragging: state.dragging,
                    axis: state.axis,
                    disabled: state.disabled,
                    canDrag: state.canDrag,
                    boundsMode: state.boundsMode,
                    resizable: state.resizable,
                    resizing: state.resizing,
                    resizeSide: state.resizeSide,
                    width: state.width,
                    height: state.height,
                    canResize: state.canResize,
                    snapPreview: state.snapPreview,
                    snappedZone: state.snappedZone,
                    cursor: state.cursor,
                    transform: state.transform,
                });
            }

            wrapped = callListener;

            subscriptions.set(listener, wrapped);
        }

        // Stable wrappers preserve duplicate subscriptions while isolating each consumer's snapshot.
        return notifier.subscribe(wrapped);
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed || !initialized) return;

        configuration.sync();

        if (destroyed) return;

        const state = getState();

        if (lastPublished && (Object
            .keys(state) as Array<keyof DraggableState>)
            .every(function (key) { return Object.is(state[key], lastPublished![key]); })) {
            return;
        }

        lastPublished = {
            config: state.config,
            x: state.x,
            y: state.y,
            dragging: state.dragging,
            axis: state.axis,
            disabled: state.disabled,
            canDrag: state.canDrag,
            boundsMode: state.boundsMode,
            resizable: state.resizable,
            resizing: state.resizing,
            resizeSide: state.resizeSide,
            width: state.width,
            height: state.height,
            canResize: state.canResize,
            snapPreview: state.snapPreview,
            snappedZone: state.snappedZone,
            cursor: state.cursor,
            transform: state.transform,
        };

        notifier.notify();
    }

    function getState(): DraggableState {
        const cursorSide = resizing ? resizeSide : hoverSide;

        return {
            config: configuration.getSnapshot(),
            x: getRoundedValue(configValues.position.x, 2),
            y: getRoundedValue(configValues.position.y, 2),
            dragging: dragging,
            axis: configValues.axis,
            disabled: configValues.disabled,
            canDrag: !configValues.disabled,
            boundsMode: typeof configValues.bounds === "string" ? configValues.bounds : "custom",
            resizable: configValues.resizeEnabled,
            resizing: resizing,
            resizeSide: resizeSide,
            width: getRoundedValue(configValues.size.width, 2),
            height: getRoundedValue(configValues.size.height, 2),
            canResize: configValues.resizeEnabled && !configValues.disabled,
            snapPreview: snapPreview,
            snappedZone: snappedZone,
            cursor: cursorSide ? getResizeCursor(cursorSide) : "",
            transform: getTransform(),
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<DraggableConfigFields, DraggableReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        apply: {
            position: function (value) { setPosition(value.x, value.y); },

            size: function (value) { setSize(value.width, value.height); },

            handle: setHandle,

            bounds: function (value) {
                configValues.bounds = value;

                if (configValues.snapEnabled) {
                    registerHandleEventListeners();
                }

                syncConstraints();
            },

            disabled: setDisabled,
            resizeEnabled: setResizeEnabled,

            snapEnabled: function (value) {
                configValues.snapEnabled = value;

                if (!value) {
                    clearSnap();
                } else if (!configValues.resizeEnabled) {
                    readSize();
                }

                registerHandleEventListeners();
            },

            minWidth: function (value) {
                configValues.minWidth = value;

                syncConstraints();
            },

            minHeight: function (value) {
                configValues.minHeight = value;

                syncConstraints();
            },

            maxWidth: function (value) {
                configValues.maxWidth = value;

                syncConstraints();
            },

            maxHeight: function (value) {
                configValues.maxHeight = value;

                syncConstraints();
            },

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        blocked: {
            position: isGestureActive,
            handle: isGestureActive,
            axis: isGestureActive,
            bounds: isGestureActive,
            threshold: isGestureActive,
            snapEnabled: isGestureActive,
            resizeHandles: isGestureActive,
            minWidth: isGestureActive,
            minHeight: isGestureActive,
            maxWidth: isGestureActive,
            maxHeight: isGestureActive,
            aspectRatio: isGestureActive,
            resizeEdgeSize: isGestureActive,

            size: function () { return isGestureActive() || !(configValues.resizeEnabled || configValues.snapEnabled); },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (!destroyed) {
                reportError("config-update-failed", "A draggable setting could not be updated.", {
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
    function resolveHandle(value = configValues.handle) {
        if (value === null) return element;

        if (typeof value === "string") {
            return element.querySelector(value) || element;
        }

        return value;
    }

    function setHandle(value: DraggableConfigFields["handle"]) {
        const next = resolveHandle(value);
        const previous = configValues.handle;
        const target = handleElement;

        configValues.handle = value;
        if (target === next) return;

        handleElement = next;
        try { registerHandleEventListeners(); } catch (error) {
            configValues.handle = previous;
            handleElement = target;

            registerHandleEventListeners();

            throw error;
        }
    }

    function isGestureActive() { return activePointerId !== null; }

    function setResizeEnabled(value: boolean) {
        if (configValues.resizeEnabled === value) return;

        configValues.resizeEnabled = value;

        if (!value) {
            if (resizing) resetGesture();

            hoverSide = null;
        } else if (!configValues.size.width && !configValues.size.height) {
            readSize();
        }

        if (handleElement !== element) {
            registerHandleEventListeners();
        }

        notify();
    }

    function syncConstraints() {
        if (snappedZone) {
            const target = getSnapTarget(snappedZone, getSnapBounds());

            if (target) {
                applySnapTarget(target, getLayoutRect());
                notify();

                return;
            }

            clearSnap();
        }

        const layout = getLayoutRect();

        if (configValues.resizeEnabled || configValues.snapEnabled) {
            const bounds = configValues.snapEnabled ? getBoundsRect() : null;
            const maxWidth = Math.min(configValues.maxWidth, bounds ? bounds.right - bounds.left : Infinity);
            const maxHeight = Math.min(configValues.maxHeight, bounds ? bounds.bottom - bounds.top : Infinity);

            configValues.size.width = clamp(configValues.size.width, configValues.minWidth, Math.max(configValues.minWidth, maxWidth));
            configValues.size.height = clamp(configValues.size.height, configValues.minHeight, Math.max(configValues.minHeight, maxHeight));

            if (configValues.snapEnabled) {
                layout.right = layout.left + configValues.size.width;
                layout.bottom = layout.top + configValues.size.height;
            }
        }

        configValues.position = clampOffset(configValues.position.x, configValues.position.y, layout);

        notify();
    }

    // endregion

    // region --- Drag State -------------------------------------------------------------------------------------------
    let dragging = false; // true once a press has moved past the threshold

    function getTransform() {
        return "translate(" + getRoundedValue(configValues.position.x, 2) + "px, " + getRoundedValue(configValues.position.y, 2) + "px)";
    }

    function getBoundsRect() {
        if (configValues.bounds === "none") return null;

        if (configValues.bounds === "viewport") {
            return {
                top: 0,
                left: 0,
                right: defaultView.innerWidth,
                bottom: defaultView.innerHeight,
            };
        }

        if (configValues.bounds === "parent") {
            return element.parentElement ? element.parentElement.getBoundingClientRect() : null;
        }

        if ("getBoundingClientRect" in configValues.bounds && typeof configValues.bounds.getBoundingClientRect === "function") {
            return configValues.bounds.getBoundingClientRect();
        }

        return configValues.bounds as Pick<DOMRect, "left" | "right" | "top" | "bottom">; // an explicit {top, left, right, bottom} rect
    }

    // The element's layout box (where it sits with NO offset) — its current on-screen box minus the current offset.
    function getLayoutRect() {
        const rect = element.getBoundingClientRect();

        return {
            left: rect.left - configValues.position.x,
            top: rect.top - configValues.position.y,
            right: rect.right - configValues.position.x,
            bottom: rect.bottom - configValues.position.y,
        };
    }

    // Keep the element inside its bounds: given a layout box, cap the offset so no edge crosses the container.
    function clampOffset(nextX: number, nextY: number, layoutRect: Pick<DOMRect, "left" | "right" | "top" | "bottom">) {
        const boundsRect = getBoundsRect();

        if (!boundsRect) {
            return {
                x: nextX,
                y: nextY,
            };
        }

        const minX = boundsRect.left - layoutRect.left;
        const maxX = boundsRect.right - layoutRect.right;
        const minY = boundsRect.top - layoutRect.top;
        const maxY = boundsRect.bottom - layoutRect.bottom;

        return {
            x: minX <= maxX ? clamp(nextX, minX, maxX) : minX,
            y: minY <= maxY ? clamp(nextY, minY, maxY) : minY,
        };
    }

    // endregion

    // region --- Window Snapping --------------------------------------------------------------------------------------
    let snapPreview: Readonly<DraggableSnapTarget> | null = null;
    let snappedZone: DraggableSnapZone | null = null;
    let restoreSize: DraggableSize | null = null;

    function clearSnap() {
        snapPreview = null;
        snappedZone = null;
        restoreSize = null;
    }

    function getSnapBounds() {
        return getBoundsRect() ?? {
            left: 0,
            top: 0,
            right: defaultView.innerWidth,
            bottom: defaultView.innerHeight,
        };
    }

    function getSnapTarget(zone: DraggableSnapZone, bounds: ReturnType<typeof getSnapBounds>): DraggableSnapTarget | null {
        const halfHeight = zone !== "left" && zone !== "right";
        const width = (bounds.right - bounds.left) / 2;
        const height = (bounds.bottom - bounds.top) / (halfHeight ? 2 : 1);

        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0
            || width < configValues.minWidth || width > configValues.maxWidth || height < configValues.minHeight || height > configValues.maxHeight) {
            return null;
        }

        const ratio = configValues.aspectRatio === "auto" ? configValues.size.width / configValues.size.height : configValues.aspectRatio;

        if (ratio !== null && Math.abs(width - height * ratio) > 0.01) {
            return null;
        }

        return {
            zone: zone,
            width: width,
            height: height,
            left: zone.endsWith("right") ? bounds.right - width : bounds.left,
            top: zone.startsWith("bottom") ? bounds.bottom - height : bounds.top,
        };
    }

    function getPointerSnapTarget(event: PointerEvent): Readonly<DraggableSnapTarget> | null {
        if (!configValues.snapEnabled || configValues.axis !== "both") {
            return null;
        }

        const bounds = getSnapBounds();
        const { clientX: clientX, clientY: clientY } = event;

        if (clientX < bounds.left || clientX > bounds.right || clientY < bounds.top || clientY > bounds.bottom) {
            return null;
        }

        const edge = Math.min(24, (bounds.right - bounds.left) / 4, (bounds.bottom - bounds.top) / 4);
        let side: "left" | "right" | null;

        if (clientX <= bounds.left + edge) {
            side = "left";
        } else if (clientX >= bounds.right - edge) {
            side = "right";
        } else {
            side = null;
        }

        if (!side) return null;

        let zone: DraggableSnapZone;

        if (clientY <= bounds.top + edge) {
            zone = `top-${side}`;
        } else if (clientY >= bounds.bottom - edge) {
            zone = `bottom-${side}`;
        } else {
            zone = side;
        }

        const target = getSnapTarget(zone, bounds);

        if (!target) return null;

        if (snapPreview?.zone === zone && snapPreview.left === target.left && snapPreview.top === target.top
            && snapPreview.width === target.width && snapPreview.height === target.height) {
            return snapPreview;
        }

        return Object.freeze(target);
    }

    function applySnapTarget(target: DraggableSnapTarget, layout: ReturnType<typeof getLayoutRect>) {
        configValues.position = {
            x: target.left - layout.left,
            y: target.top - layout.top,
        };
        configValues.size = {
            width: target.width,
            height: target.height,
        };
        snappedZone = target.zone;

        if (restoreSize) {
            restoreSize.width = clamp(restoreSize.width, configValues.minWidth, configValues.maxWidth);
            restoreSize.height = clamp(restoreSize.height, configValues.minHeight, configValues.maxHeight);
        }
    }

    function syncSnapPosition() {
        if (!destroyed && configValues.snapEnabled && !isGestureActive()) {
            syncConstraints();
        }
    }

    // endregion

    // region --- Gesture Core -----------------------------------------------------------------------------------------
    let activePointerId: number | null = null; // the pointer currently driving a drag; others are ignored
    let startClientX = 0; // pointer position where the press began
    let startClientY = 0;
    let originX = 0; // the x/y offset at the moment of the press; deltas add to this
    let originY = 0;
    let grabLayout: { left: number, top: number, right: number, bottom: number } | null = null; // the element's layout box captured at grab, so clamping stays stable mid-drag

    function handlePointerDown(event: PointerEvent, resizeOnly = false) {
        if (destroyed || configValues.disabled) return;
        if (activePointerId !== null) return; // a gesture is already in progress

        if (configValues.snapEnabled) {
            if (event.button > 0 || event.defaultPrevented) {
                return;
            }

            const control = (event.target as Element | null)?.closest?.("button, a[href], input, textarea, select, [contenteditable=\"true\"], [role=\"button\"]");

            if (control && control !== handleElement) {
                return;
            }
        }

        // Near an edge and resizable? Start a resize. Otherwise, a drag.
        if (configValues.resizeEnabled) {
            const side = getResizeSide(element.getBoundingClientRect(), event.clientX, event.clientY, configValues.resizeEdgeSize, configValues.resizeHandles);

            if (side) {
                if (!configValues.size.width || !configValues.size.height) {
                    readSize();
                }

                resizing = true;
                resizeSide = side;
                activePointerId = event.pointerId;
                resizeStartClientX = event.clientX;
                resizeStartClientY = event.clientY;
                startWidth = configValues.size.width;
                startHeight = configValues.size.height;
                resizeStartX = configValues.position.x;
                resizeStartY = configValues.position.y;
                resizeLayout = getLayoutRect();

                handleElement.setPointerCapture(event.pointerId);
                notify();

                return;
            }
        }

        if (resizeOnly) return;

        if (configValues.snapEnabled && !snappedZone) {
            readSize();
        }

        activePointerId = event.pointerId;
        startClientX = event.clientX;
        startClientY = event.clientY;
        originX = configValues.position.x;
        originY = configValues.position.y;
        grabLayout = getLayoutRect();

        handleElement.setPointerCapture(event.pointerId); // keep receiving moves even off the element
    }

    function handlePointerMove(event: PointerEvent) {
        if (destroyed || configValues.disabled) return;

        // No active gesture: keep the resize cursor in sync while hovering (resizable only)
        if (activePointerId === null) {
            if (configValues.resizeEnabled) {
                syncHoverCursor(event);
            }

            return;
        }

        if (event.pointerId !== activePointerId) return;

        if (resizing) {
            handleResizeMove(event);

            return;
        }

        const deltaX = configValues.axis === "y" ? 0 : event.clientX - startClientX;
        const deltaY = configValues.axis === "x" ? 0 : event.clientY - startClientY;

        // Below the threshold it's still a click, not a drag
        if (!dragging && Math.hypot(deltaX, deltaY) < configValues.threshold) {
            return;
        }

        if (!dragging && snappedZone && restoreSize) {
            const layout = grabLayout!;
            const grabFraction = clamp((startClientX - layout.left - originX) / configValues.size.width, 0, 1);
            const grabHeight = clamp(startClientY - layout.top - originY, 0, restoreSize.height);

            configValues.size = {
                width: restoreSize.width,
                height: restoreSize.height,
            };
            originX = startClientX - layout.left - restoreSize.width * grabFraction;
            originY = startClientY - layout.top - grabHeight;
            layout.right = layout.left + restoreSize.width;
            layout.bottom = layout.top + restoreSize.height;

            clearSnap();
        }

        const previousPreview = snapPreview;

        snapPreview = getPointerSnapTarget(event);
        const clamped = clampOffset(originX + deltaX, originY + deltaY, grabLayout!);
        const changed = !dragging || getRoundedValue(configValues.position.x, 2) !== getRoundedValue(clamped.x, 2) || getRoundedValue(configValues.position.y, 2) !== getRoundedValue(clamped.y, 2);

        dragging = true;
        configValues.position.x = clamped.x;
        configValues.position.y = clamped.y;

        if (changed || previousPreview !== snapPreview) {
            notify();
        }
    }

    function handlePointerUp(event: PointerEvent) {
        if (destroyed || event.pointerId !== activePointerId) {
            return;
        }

        if (event.type === "pointerup" && dragging) {
            const target = getPointerSnapTarget(event);

            if (target) {
                restoreSize = {
                    width: configValues.size.width,
                    height: configValues.size.height,
                };

                applySnapTarget(target, grabLayout!);
            }
        }

        snapPreview = null;
        activePointerId = null;

        if (handleElement.hasPointerCapture(event.pointerId)) {
            handleElement.releasePointerCapture(event.pointerId);
        }

        grabLayout = null;

        if (resizing) {
            resizing = false;
            resizeSide = null;
            resizeLayout = null;

            notify();

            return;
        }

        if (dragging) {
            dragging = false;

            notify(); // emit the settled, not-dragging state
        }

        configuration.sync();
    }

    function resetGesture() {
        snapPreview = null;
        const pointerId = activePointerId;

        activePointerId = null;

        if (pointerId !== null && handleElement.hasPointerCapture(pointerId)) {
            handleElement.releasePointerCapture(pointerId);
        }

        dragging = false;
        resizing = false;
        resizeSide = null;
        hoverSide = null;
        resizeLayout = null;
        grabLayout = null;
    }

    // endregion

    // region --- Move Controls ----------------------------------------------------------------------------------------
    function setPosition(nextX: number, nextY: number): void {
        if (destroyed) return;

        if (typeof nextX !== "number" || !Number.isFinite(nextX) || typeof nextY !== "number" || !Number.isFinite(nextY)) {
            throw new TypeError(`setPosition: 'x' and 'y' must both be finite numbers.`);
        }

        const horizontal = configValues.axis === "y" ? configValues.position.x : nextX;
        const vertical = configValues.axis === "x" ? configValues.position.y : nextY;
        const clamped = clampOffset(horizontal, vertical, getLayoutRect());
        const changed = getRoundedValue(configValues.position.x, 2) !== getRoundedValue(clamped.x, 2) || getRoundedValue(configValues.position.y, 2) !== getRoundedValue(clamped.y, 2);

        if (changed) clearSnap();

        configValues.position.x = clamped.x;
        configValues.position.y = clamped.y;

        if (changed) notify();
    }

    function reset(): void {
        if (destroyed) return;

        if (!restoreSize) {
            setPosition(0, 0);

            return;
        }

        const layout = getLayoutRect();

        configValues.size = {
            width: restoreSize.width,
            height: restoreSize.height,
        };
        layout.right = layout.left + restoreSize.width;
        layout.bottom = layout.top + restoreSize.height;
        configValues.position = clampOffset(0, 0, layout);

        clearSnap();
        notify();
    }

    function setDisabled(value: boolean): void {
        if (destroyed) return;

        if (typeof value !== "boolean") {
            throw new TypeError(`setDisabled: the value must be a boolean.`);
        }

        const changed = configValues.disabled !== value || (value && (dragging || resizing || hoverSide !== null));

        configValues.disabled = value;

        if (configValues.disabled) {
            resetGesture();
        }

        if (changed) notify();
    }

    // endregion

    // region --- Resize Controls --------------------------------------------------------------------------------------
    let resizing = false; // true while a resize gesture is in progress
    let resizeSide: DraggableResizeSide | null = null; // the edge driving the resize ("se", "n", ...), or null
    let hoverSide: string | null = null; // the edge the idle pointer is over, for cursor feedback
    let resizeLayout: ReturnType<typeof getLayoutRect> | null = null; // layout box captured at resize start
    let resizeStartClientX = 0;
    let resizeStartClientY = 0;
    let startWidth = 0;
    let startHeight = 0;
    let resizeStartX = 0;
    let resizeStartY = 0;

    function readSize() {
        const rect = element.getBoundingClientRect();

        configValues.size.width = rect.width;
        configValues.size.height = rect.height;
    }

    function syncHoverCursor(event: PointerEvent) {
        const side = getResizeSide(element.getBoundingClientRect(), event.clientX, event.clientY, configValues.resizeEdgeSize, configValues.resizeHandles);

        if (side !== hoverSide) {
            const changed = getResizeCursor(side || "") !== getResizeCursor(hoverSide || "");

            hoverSide = side;
            if (changed) notify();
        }
    }

    function handleResizeMove(event: Pick<MouseEvent, "clientX" | "clientY">) {
        const deltaX = event.clientX - resizeStartClientX;
        const deltaY = event.clientY - resizeStartClientY;
        const movesEast = resizeSide!.includes("e");
        const movesWest = resizeSide!.includes("w");
        const movesSouth = resizeSide!.includes("s");
        const movesNorth = resizeSide!.includes("n");
        const horizontalDelta = movesEast ? deltaX : 0;
        const verticalDelta = movesSouth ? deltaY : 0;
        const width = movesWest ? startWidth - deltaX : startWidth + horizontalDelta;
        const height = movesNorth ? startHeight - deltaY : startHeight + verticalDelta;
        const resizedDimensions = applyAspectAndClamp(width, height);
        const nextX = movesWest ? resizeStartX + (startWidth - resizedDimensions.width) : resizeStartX;
        const nextY = movesNorth ? resizeStartY + (startHeight - resizedDimensions.height) : resizeStartY;
        const clamped = clampResizeToBounds(resizedDimensions.width, resizedDimensions.height, nextX, nextY);
        const changed = getRoundedValue(configValues.size.width, 2) !== getRoundedValue(clamped.width, 2) || getRoundedValue(configValues.size.height, 2) !== getRoundedValue(clamped.height, 2)
            || getRoundedValue(configValues.position.x, 2) !== getRoundedValue(clamped.x, 2) || getRoundedValue(configValues.position.y, 2) !== getRoundedValue(clamped.y, 2);

        if (changed) clearSnap();

        configValues.size.width = clamped.width;
        configValues.size.height = clamped.height;
        configValues.position.x = clamped.x;
        configValues.position.y = clamped.y;

        if (changed) notify();
    }

    function applyAspectAndClamp(nextWidth: number, nextHeight: number) {
        if (configValues.aspectRatio !== null) {
            const ratio = configValues.aspectRatio === "auto" ? startWidth / startHeight : configValues.aspectRatio;

            if (resizeSide === "n" || resizeSide === "s") {
                nextHeight = clamp(nextHeight, Math.max(configValues.minHeight, configValues.minWidth / ratio), Math.min(configValues.maxHeight, configValues.maxWidth / ratio));
                nextWidth = nextHeight * ratio;
            } else {
                nextWidth = clamp(nextWidth, Math.max(configValues.minWidth, configValues.minHeight * ratio), Math.min(configValues.maxWidth, configValues.maxHeight * ratio));
                nextHeight = nextWidth / ratio;
            }

            return {
                width: nextWidth,
                height: nextHeight,
            };
        }

        return {
            width: clamp(nextWidth, configValues.minWidth, configValues.maxWidth),
            height: clamp(nextHeight, configValues.minHeight, configValues.maxHeight),
        };
    }

    function clampResizeToBounds(nextWidth: number, nextHeight: number, nextX: number, nextY: number) {
        const boundsRect = getBoundsRect();

        if (!boundsRect || !resizeLayout) {
            return {
                width: nextWidth,
                height: nextHeight,
                x: nextX,
                y: nextY,
            };
        }

        const minX = boundsRect.left - resizeLayout.left;
        const maxRight = boundsRect.right - resizeLayout.left;
        const minY = boundsRect.top - resizeLayout.top;
        const maxBottom = boundsRect.bottom - resizeLayout.top;
        const clampedX = clamp(nextX, minX, maxRight - configValues.minWidth);
        const clampedY = clamp(nextY, minY, maxBottom - configValues.minHeight);
        const movesWest = resizeSide!.includes("w");
        const movesNorth = resizeSide!.includes("n");
        const fixedRight = Math.min(maxRight, resizeStartX + startWidth);
        const fixedBottom = Math.min(maxBottom, resizeStartY + startHeight);
        const availableWidth = movesWest ? fixedRight - minX : maxRight - clampedX;
        const availableHeight = movesNorth ? fixedBottom - minY : maxBottom - clampedY;
        let clampedWidth = clamp(nextWidth, configValues.minWidth, availableWidth);
        let clampedHeight = clamp(nextHeight, configValues.minHeight, availableHeight);

        // Bounds may limit either dimension; keep a feasible locked ratio after that limit.
        if (configValues.aspectRatio !== null) {
            const ratio = configValues.aspectRatio === "auto" ? startWidth / startHeight : configValues.aspectRatio;
            const ratioWidth = Math.min(clampedWidth, clampedHeight * ratio);
            const ratioHeight = ratioWidth / ratio;

            if (ratioWidth >= configValues.minWidth && ratioHeight >= configValues.minHeight) {
                clampedWidth = ratioWidth;
                clampedHeight = ratioHeight;
            }
        }

        // Derive moving origins from the final size so west/north keep their opposite edges fixed.
        return {
            width: clampedWidth,
            height: clampedHeight,
            x: movesWest ? clamp(fixedRight - clampedWidth, minX, maxRight - configValues.minWidth) : clampedX,
            y: movesNorth ? clamp(fixedBottom - clampedHeight, minY, maxBottom - configValues.minHeight) : clampedY,
        };
    }

    function setSize(nextWidth: number, nextHeight: number): void {
        if (destroyed || !(configValues.resizeEnabled || configValues.snapEnabled)) {
            return;
        }

        if (typeof nextWidth !== "number" || !Number.isFinite(nextWidth) || typeof nextHeight !== "number" || !Number.isFinite(nextHeight)) {
            throw new TypeError(`setSize: 'width' and 'height' must both be finite numbers.`);
        }

        const clampedWidth = clamp(nextWidth, configValues.minWidth, configValues.maxWidth);
        const clampedHeight = clamp(nextHeight, configValues.minHeight, configValues.maxHeight);
        const changed = getRoundedValue(configValues.size.width, 2) !== getRoundedValue(clampedWidth, 2) || getRoundedValue(configValues.size.height, 2) !== getRoundedValue(clampedHeight, 2);

        if (changed) clearSnap();

        configValues.size.width = clampedWidth;
        configValues.size.height = clampedHeight;

        if (changed) notify();
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true; // make future work and future destroy calls harmless

        resetGesture();

        cleanups.forEach(function (cleanup) {
            cleanup();
        });

        cleanups.length = 0; // release references to the cleanup functions and their event targets

        notifier.destroy();
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        reset: reset,
        destroy: destroy,
    };
}

function isValidBounds(value: unknown) {
    if (value === "none" || value === "parent" || value === "viewport") {
        return true;
    }

    if (value && typeof value === "object" && "getBoundingClientRect" in value && typeof value.getBoundingClientRect === "function") {
        return true;
    }

    if (value && typeof value === "object" && ["top", "left", "right", "bottom"].every(function (key) {
        return typeof (value as Record<string, unknown>)[key] === "number";
    })) {
        return true;
    }

    return false;
}

function getRoundedValue(value: number, places: number) {
    const factor = Math.pow(10, places);

    return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number) {
    return Math.min(Math.max(value, min), max);
}

function getResizeSide(rect: DOMRect, clientX: number, clientY: number, edge: number, allowed: DraggableResizeSide[]) {
    let vertical;

    if (clientY - rect.top <= edge) {
        vertical = "n";
    } else if (rect.bottom - clientY <= edge) {
        vertical = "s";
    } else {
        vertical = "";
    }

    let horizontal;

    if (clientX - rect.left <= edge) {
        horizontal = "w";
    } else if (rect.right - clientX <= edge) {
        horizontal = "e";
    } else {
        horizontal = "";
    }

    const side = (vertical + horizontal) as DraggableResizeSide;

    return side && allowed.includes(side) ? side : null;
}

function getResizeCursor(side: string) {
    if (side === "n" || side === "s") return "ns-resize";
    if (side === "e" || side === "w") return "ew-resize";

    if (side === "ne" || side === "sw") {
        return "nesw-resize";
    }

    if (side === "nw" || side === "se") {
        return "nwse-resize";
    }

    return "";
}

const configurationLayout = {
    position: {
        path: ["position"],
        keys: ["x", "y"],
        defaults: {
            x: 0,
            y: 0,
        },
    },
    size: {
        path: ["size"],
        keys: ["width", "height"],
    },
    handle: {
        path: ["drag", "handle"],
    },
    axis: {
        path: ["drag", "axis"],
    },
    bounds: {
        path: ["drag", "bounds"],
        keys: ["top", "left", "right", "bottom"],
        defaults: {
            top: -Infinity,
            left: -Infinity,
            right: Infinity,
            bottom: Infinity,
        },
    },
    threshold: {
        path: ["drag", "threshold"],
    },
    snapEnabled: {
        path: ["snap", "enabled"],
    },
    disabled: {
        path: ["enabled"],
        inverted: true,
    },
    resizeEnabled: {
        path: ["resize", "enabled"],
    },
    resizeHandles: {
        path: ["resize", "handles"],
    },
    minWidth: {
        path: ["resize", "limits", "minWidth"],
    },
    minHeight: {
        path: ["resize", "limits", "minHeight"],
    },
    maxWidth: {
        path: ["resize", "limits", "maxWidth"],
    },
    maxHeight: {
        path: ["resize", "limits", "maxHeight"],
    },
    aspectRatio: {
        path: ["resize", "aspectRatio"],
    },
    resizeEdgeSize: {
        path: ["resize", "edgeSize"],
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
