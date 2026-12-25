import { callConsumer, createNotifier, createErrorReporter, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { ImageReactiveConfig } from "#headless/image/types.js";
import type { ConfigUpdate, EngineConfigController } from "lib-strata/headless/core";
import type { ImageConfigFields, ImageConfigValues, ImageFitMode, ImageLayerPaintOperation, ImageSelection, ImageLayerTransform, ImageLayerPerspective, ImageLayerMaskOperation, ImageLayerAdjustmentValues, ImageLayerAdjustments, ImageLayerLiquifyOperation, ImageLayerPaintFillOperation, ImageLayerRetouchOperation, ImageLayerConfig, ImageLassoSelection, ImageCrop, ImageSerializedLayerMask, ImageSerializedLayerLiquify, ImageSerializedLayerPaint, ImageSerializedLayerRetouch, ImageSerializedDocument, ImageState, ImageExportOptions, ImageOptions, ImageEngine } from "#headless/image/types.js";
import type * as ImageTypes from "#headless/image/types.js";

export type { ImageConfigSnapshot, ImageReactiveConfig, ImageFitMode, ImageMinZoom, ImagePanBounds, ImageLayerSource, ImageLayerPaintOperation, ImageSelection, ImageLayerTransform, ImageLayerPerspective, ImageLayerMaskOperation, ImageLayerMask, ImageLayerAdjustmentValues, ImageLayerAdjustments, ImageLayerLiquifyOperation, ImageLayerLiquify, ImageLayerPaintBrushOperation, ImageLayerPaintPencilOperation, ImageLayerPaintFillOperation, ImageLayerPaintGradientOperation, ImageLayerPaint, ImageLayerRetouchOperation, ImageLayerRetouch, ImageLayer, ImageLayerConfig, ImageRectangleSelection, ImageLassoSelection, ImageCrop, ImageSerializedLayerMask, ImageSerializedLayerLiquify, ImageSerializedLayerPaint, ImageSerializedLayerRetouch, ImageSerializedLayer, ImageSerializedDocument, ImageState, ImageError, ImageShortcut, ImageExportOptions, ImageConfig, ImageOptions, ImageEngine } from "#headless/image/types.js";

export function createImage(options: ImageOptions): ImageEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: image, config: config } = options;
    const {
        viewport: {
            element: viewport = image.parentElement as ImageTypes.FullscreenViewport,
            fit: fitMode = "contain",
            zoom: {
                value: initialZoom,
                min: minZoom = "fit",
                max: maxZoom = 8,
                step: zoomStep = 1.25,
                wheel: {
                    enabled: wheelZoomEnabled = true,
                } = {},
                pinch: {
                    enabled: pinchZoomEnabled = true,
                } = {},
                doubleClick: {
                    enabled: doubleClickZoomEnabled = true,
                } = {},
            } = {},
            pan: {
                offset: initialPan = {
                    x: 0,
                    y: 0,
                },
                bounds: panBounds = "contain",
                dragPan: {
                    enabled: dragPanEnabled = true,
                } = {},
            } = {},
            rotation: {
                value: initialRotation = 0,
                step: rotationStep = 90,
            } = {},
            flip: {
                horizontal: {
                    enabled: flipHorizontalEnabled = false,
                } = {},
                vertical: {
                    enabled: flipVerticalEnabled = false,
                } = {},
            } = {},
        } = {},
        src: initialSrc,
        document: {
            width: initialCanvasWidth,
            height: initialCanvasHeight,
            background: canvasBackgroundColor = "transparent",
        } = {},
        shortcuts: {
            enabled: keyboardShortcutsEnabled = true,
        } = {},
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createImage: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || !options.element.ownerDocument || typeof options.element.getBoundingClientRect !== "function" || !("naturalWidth" in options.element)) {
            throw new TypeError(`createImage: 'element' must be an <img> element.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createImage: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof ImageConfigFields>) {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                onChange: configValues.onChange,
                onError: configValues.onError,
                keyboardShortcutsEnabled: configValues.keyboardShortcutsEnabled,
                viewport: configValues.viewport,
                rotation: configValues.rotation,
                canvasWidth: configValues.canvasWidth,
                canvasHeight: configValues.canvasHeight,
                canvasBackgroundColor: configValues.canvasBackgroundColor,
                fitMode: configValues.fitMode,
                zoom: configValues.zoom,
                pan: configValues.pan,
                flipHorizontalEnabled: configValues.flipHorizontalEnabled,
                flipVerticalEnabled: configValues.flipVerticalEnabled,
                minZoom: configValues.minZoom,
                maxZoom: configValues.maxZoom,
                zoomStep: configValues.zoomStep,
                panBounds: configValues.panBounds,
                rotationStep: configValues.rotationStep,
                wheelZoomEnabled: configValues.wheelZoomEnabled,
                dragPanEnabled: configValues.dragPanEnabled,
                pinchZoomEnabled: configValues.pinchZoomEnabled,
                doubleClickZoomEnabled: configValues.doubleClickZoomEnabled,
                src: getSource(),
            }, update.values as Partial<ImageConfigFields>, {
                [update.key]: update.value,
            });

            if (!values.viewport || typeof values.viewport.addEventListener !== "function" || typeof values.viewport.removeEventListener !== "function" || typeof values.viewport.getBoundingClientRect !== "function" || values.viewport.ownerDocument !== image.ownerDocument) {
                throw new TypeError(`viewport.element must be a DOM element in the image's document.`);
            }

            if (typeof values.src !== "string") {
                throw new TypeError(`src must be a string when provided.`);
            }

            if ((update.key === "canvasWidth" || values.canvasWidth !== 0) && (typeof values.canvasWidth !== "number" || !Number.isFinite(values.canvasWidth) || values.canvasWidth <= 0)) {
                throw new TypeError(`document.width must be a positive number when provided.`);
            }

            if ((update.key === "canvasHeight" || values.canvasHeight !== 0) && (typeof values.canvasHeight !== "number" || !Number.isFinite(values.canvasHeight) || values.canvasHeight <= 0)) {
                throw new TypeError(`document.height must be a positive number when provided.`);
            }

            if (typeof values.canvasBackgroundColor !== "string") {
                throw new TypeError(`document.background must be a string.`);
            }

            if (!["contain", "cover", "actual"].includes(values.fitMode)) {
                throw new TypeError(`viewport.fit must be 'contain', 'cover', or 'actual'.`);
            }

            if ((typeof values.zoom !== "number" || !Number.isFinite(values.zoom) || values.zoom <= 0)) {
                throw new TypeError(`viewport.zoom.value must be a positive number when provided.`);
            }

            if (!values.pan || typeof values.pan !== "object" || Array.isArray(values.pan) || typeof values.pan.x !== "number" || !Number.isFinite(values.pan.x) || typeof values.pan.y !== "number" || !Number.isFinite(values.pan.y)) {
                throw new TypeError(`viewport.pan.offset must contain finite x and y offsets.`);
            }

            if (typeof values.rotation !== "number" || !Number.isFinite(values.rotation)) {
                throw new TypeError(`viewport.rotation.value must be a finite number of degrees.`);
            }

            if (typeof values.flipHorizontalEnabled !== "boolean") {
                throw new TypeError(`viewport.flip.horizontal.enabled must be a boolean.`);
            }

            if (typeof values.flipVerticalEnabled !== "boolean") {
                throw new TypeError(`viewport.flip.vertical.enabled must be a boolean.`);
            }

            if (values.minZoom !== "fit" && (typeof values.minZoom !== "number" || !Number.isFinite(values.minZoom) || values.minZoom <= 0)) {
                throw new TypeError(`viewport.zoom.min must be 'fit' or a positive number.`);
            }

            if (typeof values.maxZoom !== "number" || !Number.isFinite(values.maxZoom) || values.maxZoom <= 0) {
                throw new TypeError(`viewport.zoom.max must be a positive number.`);
            }

            if (typeof values.zoomStep !== "number" || !Number.isFinite(values.zoomStep) || values.zoomStep <= 1) {
                throw new TypeError(`viewport.zoom.step must be a number greater than 1.`);
            }

            if (!["contain", "free"].includes(values.panBounds)) {
                throw new TypeError(`viewport.pan.bounds must be 'contain' or 'free'.`);
            }

            if (typeof values.rotationStep !== "number" || !Number.isFinite(values.rotationStep) || values.rotationStep <= 0) {
                throw new TypeError(`viewport.rotation.step must be a positive number of degrees.`);
            }

            if (typeof values.wheelZoomEnabled !== "boolean") {
                throw new TypeError(`viewport.zoom.wheel.enabled must be a boolean.`);
            }

            if (typeof values.dragPanEnabled !== "boolean") {
                throw new TypeError(`viewport.pan.dragPan.enabled must be a boolean.`);
            }

            if (typeof values.pinchZoomEnabled !== "boolean") {
                throw new TypeError(`viewport.zoom.pinch.enabled must be a boolean.`);
            }

            if (typeof values.doubleClickZoomEnabled !== "boolean") {
                throw new TypeError(`viewport.zoom.doubleClick.enabled must be a boolean.`);
            }

            if (typeof values.keyboardShortcutsEnabled !== "boolean") {
                throw new TypeError(`shortcuts.enabled must be a boolean.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (!viewport || typeof viewport.addEventListener !== "function" || typeof viewport.removeEventListener !== "function" || typeof viewport.getBoundingClientRect !== "function" || viewport.ownerDocument !== image.ownerDocument) {
            throw new TypeError(`viewport.element must be a DOM element in the image's document.`);
        }

        if (initialSrc !== undefined && typeof initialSrc !== "string") {
            throw new TypeError(`src must be a string when provided.`);
        }

        if (initialCanvasWidth !== undefined && (typeof initialCanvasWidth !== "number" || !Number.isFinite(initialCanvasWidth) || initialCanvasWidth <= 0)) {
            throw new TypeError(`document.width must be a positive number when provided.`);
        }

        if (initialCanvasHeight !== undefined && (typeof initialCanvasHeight !== "number" || !Number.isFinite(initialCanvasHeight) || initialCanvasHeight <= 0)) {
            throw new TypeError(`document.height must be a positive number when provided.`);
        }

        if (typeof canvasBackgroundColor !== "string") {
            throw new TypeError(`document.background must be a string.`);
        }

        if (!["contain", "cover", "actual"].includes(fitMode)) {
            throw new TypeError(`viewport.fit must be 'contain', 'cover', or 'actual'.`);
        }

        if (initialZoom !== undefined && (typeof initialZoom !== "number" || !Number.isFinite(initialZoom) || initialZoom <= 0)) {
            throw new TypeError(`viewport.zoom.value must be a positive number when provided.`);
        }

        if (!initialPan || typeof initialPan !== "object" || Array.isArray(initialPan) || typeof initialPan.x !== "number" || !Number.isFinite(initialPan.x) || typeof initialPan.y !== "number" || !Number.isFinite(initialPan.y)) {
            throw new TypeError(`viewport.pan.offset must contain finite x and y offsets.`);
        }

        if (typeof initialRotation !== "number" || !Number.isFinite(initialRotation)) {
            throw new TypeError(`viewport.rotation.value must be a finite number of degrees.`);
        }

        if (typeof flipHorizontalEnabled !== "boolean") {
            throw new TypeError(`viewport.flip.horizontal.enabled must be a boolean.`);
        }

        if (typeof flipVerticalEnabled !== "boolean") {
            throw new TypeError(`viewport.flip.vertical.enabled must be a boolean.`);
        }

        if (minZoom !== "fit" && (typeof minZoom !== "number" || !Number.isFinite(minZoom) || minZoom <= 0)) {
            throw new TypeError(`viewport.zoom.min must be 'fit' or a positive number.`);
        }

        if (typeof maxZoom !== "number" || !Number.isFinite(maxZoom) || maxZoom <= 0) {
            throw new TypeError(`viewport.zoom.max must be a positive number.`);
        }

        if (typeof zoomStep !== "number" || !Number.isFinite(zoomStep) || zoomStep <= 1) {
            throw new TypeError(`viewport.zoom.step must be a number greater than 1.`);
        }

        if (!["contain", "free"].includes(panBounds)) {
            throw new TypeError(`viewport.pan.bounds must be 'contain' or 'free'.`);
        }

        if (typeof rotationStep !== "number" || !Number.isFinite(rotationStep) || rotationStep <= 0) {
            throw new TypeError(`viewport.rotation.step must be a positive number of degrees.`);
        }

        if (typeof wheelZoomEnabled !== "boolean") {
            throw new TypeError(`viewport.zoom.wheel.enabled must be a boolean.`);
        }

        if (typeof dragPanEnabled !== "boolean") {
            throw new TypeError(`viewport.pan.dragPan.enabled must be a boolean.`);
        }

        if (typeof pinchZoomEnabled !== "boolean") {
            throw new TypeError(`viewport.zoom.pinch.enabled must be a boolean.`);
        }

        if (typeof doubleClickZoomEnabled !== "boolean") {
            throw new TypeError(`viewport.zoom.doubleClick.enabled must be a boolean.`);
        }

        if (typeof keyboardShortcutsEnabled !== "boolean") {
            throw new TypeError(`shortcuts.enabled must be a boolean.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        if ((initialCanvasWidth === undefined) !== (initialCanvasHeight === undefined)) {
            throw new TypeError(`createImage: the 'document.width' and 'document.height' options must be provided together.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument: ImageTypes.ImageDocument = image.ownerDocument; // the image's own document, so reads work across realms/iframes
    const hasStartupView = initialZoom !== undefined || initialPan.x !== 0 || initialPan.y !== 0;
    const configValues: ImageConfigValues = {
        viewport: viewport,
        canvasWidth: initialCanvasWidth || 0,
        canvasHeight: initialCanvasHeight || 0,
        canvasBackgroundColor: canvasBackgroundColor,
        fitMode: fitMode,
        zoom: 1,
        pan: {
            x: 0,
            y: 0,
        },
        rotation: ((initialRotation % 360) + 360) % 360,
        flipHorizontalEnabled: flipHorizontalEnabled,
        flipVerticalEnabled: flipVerticalEnabled,
        minZoom: minZoom,
        maxZoom: maxZoom,
        zoomStep: zoomStep,
        panBounds: panBounds,
        rotationStep: rotationStep,
        wheelZoomEnabled: wheelZoomEnabled,
        dragPanEnabled: dragPanEnabled,
        pinchZoomEnabled: pinchZoomEnabled,
        doubleClickZoomEnabled: doubleClickZoomEnabled,
        keyboardShortcutsEnabled: keyboardShortcutsEnabled,
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false; // late load/resize events must not still fire callbacks after teardown

    function init() {
        cleanups.push(function () {
            for (const id of layerProxies.keys()) clearLayerProxy(id);
        });

        registerAllEventListeners();

        // Apply the configured source (if any); the load event then sets the initial fitted view
        if (initialSrc !== undefined) {
            applySource(initialSrc);
        }

        // An already-cached image won't fire load, so fit it now
        if (image.complete && image.naturalWidth) {
            loaded = true;
            loadedSource = getSource();
            loadedWidth = getNaturalWidth();
            loadedHeight = getNaturalHeight();

            if (!configValues.canvasWidth && !configValues.canvasHeight) {
                configValues.canvasWidth = getNaturalWidth();
                configValues.canvasHeight = getNaturalHeight();

                setDocumentChanged();
            }

            applyFit();
        } else if (!initialSrc && image.complete && getSource()) {

            // A failure before initialization has no new error event to update the loading state.
            hasError = true;
            errorMessage = "The image could not be loaded.";
        }

        if (initialZoom !== undefined) {
            setZoom(initialZoom);

            fitted = false;
        }

        setPan(initialPan.x ?? 0, initialPan.y ?? 0);

        // Subscriptions start from the initialized snapshot; the consumer reads it for the first paint.
        lastNotificationState = getStateSnapshot(getCachedDocumentSnapshot());

        subscribe(function (state) {
            if (configValues.onChange) {
                callConsumer(configValues.onChange, state);
            }
        });
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = []; // teardown functions, collected so everything can be undone at once
    const viewportCleanups: Array<() => void> = [];
    let viewportRevision = 0;

    function registerEventListener<K extends keyof HTMLElementEventMap | "webkitfullscreenchange">(target: EventTarget, type: K, handler: (event: K extends keyof HTMLElementEventMap ? HTMLElementEventMap[K] : Event) => void, options?: AddEventListenerOptions) {
        function handleEvent(event: Event) {
            if (!destroyed) {
                handler(event as K extends keyof HTMLElementEventMap ? HTMLElementEventMap[K] : Event);
            }
        }

        target.addEventListener(type, handleEvent, options);
        cleanups.push(removeEventListener);

        function removeEventListener() {
            target.removeEventListener(type, handleEvent, options);
        }

        return removeEventListener;
    }

    function registerAllEventListeners() {

        // Source Loading
        registerEventListener(
            image,
            "load",
            function () {
                const nextSource = getSource();
                const nextWidth = getNaturalWidth();
                const nextHeight = getNaturalHeight();
                const canvasSizeChanged = !configValues.canvasWidth && !configValues.canvasHeight && (configValues.canvasWidth !== nextWidth || configValues.canvasHeight !== nextHeight);
                const changed = !loaded || hasError || loadedSource !== nextSource || loadedWidth !== nextWidth || loadedHeight !== nextHeight || canvasSizeChanged;
                const previousScale = configValues.zoom;
                const previousX = configValues.pan.x;
                const previousY = configValues.pan.y;

                loaded = true;
                hasError = false;
                errorMessage = "";
                loadedSource = nextSource;
                loadedWidth = nextWidth;
                loadedHeight = nextHeight;

                if (!configValues.canvasWidth && !configValues.canvasHeight) {
                    configValues.canvasWidth = getNaturalWidth();
                    configValues.canvasHeight = getNaturalHeight();

                    if (canvasSizeChanged) {
                        setDocumentChanged();
                    }
                }

                if (canvasSizeChanged && !hasStartupView) {
                    applyFit(); // first intrinsic dimensions establish the initial view
                } else {
                    applyFitIfFitted();
                }

                if (changed || configValues.zoom !== previousScale || configValues.pan.x !== previousX || configValues.pan.y !== previousY) {
                    notify();
                }
            },
        );
        registerEventListener(
            image,
            "error",
            function () {
                reportImageError();
            },
        );

        // Fullscreen — external exits (Esc) must re-emit so the consumer's fullscreen state stays in sync
        registerEventListener(
            ownerDocument,
            "fullscreenchange",
            function () {
                handleFullscreenChange();
            },
        );
        registerEventListener(
            ownerDocument,
            "webkitfullscreenchange",
            function () {
                handleFullscreenChange();
            },
        );

        // Native Image Dragging
        registerEventListener(image, "dragstart", handleImageDragStart);
        registerViewportEventListeners();
    }

    function clearViewportEventListeners() {
        viewportRevision++;

        for (const cleanup of viewportCleanups) {
            cleanup();

            const index = cleanups.indexOf(cleanup);

            if (index !== -1) cleanups.splice(index, 1);
        }

        viewportCleanups.length = 0;
    }

    function registerViewportEventListeners() {
        clearViewportEventListeners();

        const revision = viewportRevision;
        const target = configValues.viewport;

        if (typeof ownerDocument.defaultView?.ResizeObserver === "function") {
            const observer = new ownerDocument.defaultView.ResizeObserver(function () {
                if (!destroyed && revision === viewportRevision) {
                    handleViewportResize();
                }
            });

            function removeResizeObserver() {
                observer.disconnect();
            }

            cleanups.push(removeResizeObserver);
            viewportCleanups.push(removeResizeObserver);
            observer.observe(target);
        }

        // Pointer Start
        const removeDown = registerEventListener(target, "pointerdown", handlePointerDown);

        viewportCleanups.push(removeDown);

        // Pointer Movement
        const removeMove = registerEventListener(target, "pointermove", handlePointerMove);

        viewportCleanups.push(removeMove);

        // Pointer End
        const removeUp = registerEventListener(target, "pointerup", handlePointerUp);

        viewportCleanups.push(removeUp);

        // Pointer Cancellation
        const removeCancel = registerEventListener(target, "pointercancel", handlePointerUp);

        viewportCleanups.push(removeCancel);

        // Pointer Capture
        const removeLostCapture = registerEventListener(target, "lostpointercapture", handlePointerUp);

        viewportCleanups.push(removeLostCapture);

        // Wheel Zoom
        const removeWheel = registerEventListener(target, "wheel", handleWheel, {
            passive: false,
        });

        viewportCleanups.push(removeWheel);

        // Keyboard Shortcuts
        const removeKeyboard = registerEventListener(target, "keydown", handleKeyboardShortcut);

        viewportCleanups.push(removeKeyboard);
    }

    function handleViewportResize() {
        if (destroyed) return;

        applyFitIfFitted();

        const state = getStateSnapshot(getCachedDocumentSnapshot());
        const previous = lastNotificationState;

        if (!previous || ((Object
            .keys(state)) as Array<keyof ImageState>)
            .some(function (key) {
                return !Object.is(state[key], previous[key]);
            })) {
            notify();
        }
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    let documentRevision = 0;
    let cachedDocumentRevision = -1;
    let cachedDocumentSnapshot: ImageTypes.DocumentSnapshot | null = null;
    let cachedOperationSnapshots: WeakMap<object, object> = new WeakMap();
    let lastNotificationState: ImageState | null = null;

    const notifier = createNotifier(getNotificationState, {
        requestFrame: typeof ownerDocument.defaultView?.requestAnimationFrame === "function" ? ownerDocument.defaultView.requestAnimationFrame.bind(ownerDocument.defaultView) : undefined,
        cancelFrame: typeof ownerDocument.defaultView?.cancelAnimationFrame === "function" ? ownerDocument.defaultView.cancelAnimationFrame.bind(ownerDocument.defaultView) : undefined,
    });

    const subscriptions: Map<(state: ImageState) => void, () => void> = new Map();

    // Compare per listener so a reentrant change cannot starve subscribers still awaiting this snapshot.
    function subscribe(listener: (state: ImageState) => void) {
        if (typeof listener !== "function") {
            throw new TypeError(`createImage: 'listener' must be a function.`);
        }

        if (destroyed) return function unsubscribe() {};

        const existing = subscriptions.get(listener);

        if (existing) return existing;

        let previous = getStateSnapshot(getCachedDocumentSnapshot());
        const detach = notifier.subscribe(function (state) {
            if (((Object
                .keys(state)) as Array<keyof ImageState>)
                .every(function (key) {
                    return Object.is(state[key], previous[key]);
                })) {
                return;
            }

            previous = {
                config: state.config,
                src: state.src,
                loading: state.loading,
                loaded: state.loaded,
                error: state.error,
                naturalWidth: state.naturalWidth,
                naturalHeight: state.naturalHeight,
                canvasWidth: state.canvasWidth,
                canvasHeight: state.canvasHeight,
                canvasBackground: state.canvasBackground,
                layers: state.layers,
                selection: state.selection,
                crop: state.crop,
                straighten: state.straighten,
                viewportWidth: state.viewportWidth,
                viewportHeight: state.viewportHeight,
                scale: state.scale,
                fitScale: state.fitScale,
                fillScale: state.fillScale,
                minScale: state.minScale,
                maxScale: state.maxScale,
                zoomPercent: state.zoomPercent,
                offsetX: state.offsetX,
                offsetY: state.offsetY,
                rotation: state.rotation,
                flipX: state.flipX,
                flipY: state.flipY,
                fitMode: state.fitMode,
                transform: state.transform,
                isFitted: state.isFitted,
                isActualSize: state.isActualSize,
                isZoomed: state.isZoomed,
                canUndo: state.canUndo,
                canRedo: state.canRedo,
                canZoomIn: state.canZoomIn,
                canZoomOut: state.canZoomOut,
                canPan: state.canPan,
                isFullscreen: state.isFullscreen,
                fullscreenSupported: state.fullscreenSupported,
            };

            listener({
                config: state.config,
                src: state.src,
                loading: state.loading,
                loaded: state.loaded,
                error: state.error,
                naturalWidth: state.naturalWidth,
                naturalHeight: state.naturalHeight,
                canvasWidth: state.canvasWidth,
                canvasHeight: state.canvasHeight,
                canvasBackground: state.canvasBackground,
                layers: state.layers,
                selection: state.selection,
                crop: state.crop,
                straighten: state.straighten,
                viewportWidth: state.viewportWidth,
                viewportHeight: state.viewportHeight,
                scale: state.scale,
                fitScale: state.fitScale,
                fillScale: state.fillScale,
                minScale: state.minScale,
                maxScale: state.maxScale,
                zoomPercent: state.zoomPercent,
                offsetX: state.offsetX,
                offsetY: state.offsetY,
                rotation: state.rotation,
                flipX: state.flipX,
                flipY: state.flipY,
                fitMode: state.fitMode,
                transform: state.transform,
                isFitted: state.isFitted,
                isActualSize: state.isActualSize,
                isZoomed: state.isZoomed,
                canUndo: state.canUndo,
                canRedo: state.canRedo,
                canZoomIn: state.canZoomIn,
                canZoomOut: state.canZoomOut,
                canPan: state.canPan,
                isFullscreen: state.isFullscreen,
                fullscreenSupported: state.fullscreenSupported,
            });
        });

        function unsubscribe() {
            if (subscriptions.get(listener) === unsubscribe) {
                subscriptions.delete(listener);
            }

            detach();
        }

        subscriptions.set(listener, unsubscribe);

        return unsubscribe;
    }

    function notify() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        if (!destroyed) notifier.notify();
    }

    function getState() {
        return getStateSnapshot(getDocumentSnapshot());
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration: EngineConfigController<ImageReactiveConfig> = createEngineConfig<ImageConfigFields, ImageReactiveConfig>({
        layout: configurationLayout,
        applyOrder: ["viewport", "minZoom", "maxZoom", "rotation", "flipHorizontalEnabled", "flipVerticalEnabled", "panBounds", "fitMode", "zoom", "pan"],
        applyTogether: [
            ["canvasWidth", "canvasHeight"],
        ],
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        read: {
            src: function () { return image.getAttribute("src") ?? ""; },
        },
        apply: {
            viewport: setViewport,
            src: setSource,

            canvasWidth: function (value, update) { setCanvasSize(value, update.values?.canvasHeight as number ?? configValues.canvasHeight); },

            canvasHeight: function (value, update) { setCanvasSize(update.values?.canvasWidth as number ?? configValues.canvasWidth, value); },

            canvasBackgroundColor: setCanvasBackground,
            fitMode: setFitMode,
            zoom: setZoom,

            pan: function (value) { setPan(value.x, value.y); },

            rotation: setRotation,
            flipHorizontalEnabled: setFlipHorizontal,
            flipVerticalEnabled: setFlipVertical,

            minZoom: function (value, update) { setZoomBounds(value, update.values?.maxZoom as number ?? configValues.maxZoom); },

            maxZoom: function (value, update) { setZoomBounds(update.values?.minZoom as ImageTypes.ImageMinZoom ?? configValues.minZoom, value); },

            panBounds: function (value) {
                configValues.panBounds = value;

                clampPan();
                notify();
            },

            dragPanEnabled: function (value) {
                if (configValues.dragPanEnabled === value) {
                    return;
                }

                configValues.dragPanEnabled = value;
                if (!value) clearPointerGesture();

                configuration.sync();
            },

            pinchZoomEnabled: function (value) {
                if (configValues.pinchZoomEnabled === value) {
                    return;
                }

                configValues.pinchZoomEnabled = value;
                if (!value) clearPointerGesture();

                configuration.sync();
            },

            doubleClickZoomEnabled: function (value) {
                configValues.doubleClickZoomEnabled = value;
                if (!value) lastTap = null;
            },

            keyboardShortcutsEnabled: setKeyboardShortcuts,

            onChange: function (value) { configValues.onChange = value; },

            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter(value);
            },
        },
        blocked: {
            viewport: function () { return activePointers.size > 0 || fullscreenPending > 0 || isFullscreenActive(); },

            src: function () { return activePointers.size > 0 || transactionState !== null; },

            canvasWidth: function () { return !configValues.canvasHeight && !configuration.config.document.height; },

            canvasHeight: function () { return !configValues.canvasWidth && !configuration.config.document.width; },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (!destroyed) {
                reportError("config-update-failed", "An image setting could not be updated.", {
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

    function reportImageError() {
        if (destroyed) return;

        const changed = !hasError || loaded;
        const message = "The image could not be loaded.";

        hasError = true;
        loaded = false;
        errorMessage = message;
        if (changed) notify();
        if (destroyed) return;

        reportError("image-load-failed", message);
    }

    // endregion

    // region --- State Snapshots --------------------------------------------------------------------------------------
    function notifyFrame() {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        if (!destroyed) notifier.notifyFrame();
    }

    function isPanAvailable(canvasWidth: number, canvasHeight: number, viewportSize: ImageTypes.ViewportSize) {
        if (configValues.panBounds === "free") {
            return canvasWidth > 0 && canvasHeight > 0;
        }

        const bounds = getContainPanBounds(canvasWidth, canvasHeight, viewportSize);

        return bounds.maxX > 0.25 || bounds.maxY > 0.25;
    }

    function setDocumentChanged() {
        documentRevision++;
    }

    function getCachedDocumentSnapshot() {
        if (!cachedDocumentSnapshot || cachedDocumentRevision !== documentRevision) {
            cachedDocumentSnapshot = applyDocumentSnapshotFreeze(getDocumentSnapshot(true));
            cachedDocumentRevision = documentRevision;
        }

        return cachedDocumentSnapshot;
    }

    function getCachedOperationSnapshot<T extends object>(operation: T, getSnapshot: (operation: T) => T): T {
        let snapshot = cachedOperationSnapshots.get(operation);

        if (!snapshot) {
            snapshot = applyDocumentSnapshotFreeze(getSnapshot(operation));

            cachedOperationSnapshots.set(operation, snapshot);
        }

        return (snapshot as T);
    }

    function applyDocumentSnapshotFreeze<T extends object>(snapshot: T): T {
        if (Object.isFrozen(snapshot)) return snapshot;

        // Sources remain runtime references; only copied document data is frozen.
        for (const name of Object.keys(snapshot)) {
            const value = (snapshot as Record<string, unknown>)[name];

            if (name !== "source" && value && typeof value === "object") {
                applyDocumentSnapshotFreeze(value);
            }
        }

        return Object.freeze(snapshot);
    }

    function getDocumentSnapshot(cacheOperations: boolean = false): ImageTypes.DocumentSnapshot {
        return {
            canvasWidth: getCanvasWidth(),
            canvasHeight: getCanvasHeight(),
            canvasBackground: getCanvasBackground(),
            layers: layers.map(function (layer) {
                return {
                    id: layer.id,
                    source: layer.source,
                    sourceReference: layer.sourceReference,
                    name: layer.name,
                    visible: layer.visible,
                    opacity: layer.opacity,
                    transform: {
                        x: layer.transform.x,
                        y: layer.transform.y,
                        scaleX: layer.transform.scaleX,
                        scaleY: layer.transform.scaleY,
                        rotation: layer.transform.rotation,
                        flipX: layer.transform.flipX,
                        flipY: layer.transform.flipY,
                        perspective: getLayerPerspectiveState(layer.transform.perspective),
                    },
                    mask: layer.mask
                        ? {
                                enabled: layer.mask.enabled,
                                operations: layer.mask.operations
                                    .slice(0, layer.mask.operationIndex)
                                    .map(function (operation) {
                                        if (cacheOperations) {
                                            return getCachedOperationSnapshot(operation, getLayerMaskOperationState);
                                        }

                                        return getLayerMaskOperationState(operation);
                                    }),
                                canUndo: hasPreviousLayerMask(layer.id),
                                canRedo: hasNextLayerMask(layer.id),
                            }
                        : null,
                    adjustments: layer.adjustments ? getLayerAdjustmentsState(layer.adjustments) : null,
                    liquify: layer.liquify
                        ? {
                                enabled: layer.liquify.enabled,
                                operations: layer.liquify.operations
                                    .slice(0, layer.liquify.historyIndex)
                                    .map(function (operation) {
                                        if (cacheOperations) {
                                            return getCachedOperationSnapshot(operation, getLayerLiquifyOperationState);
                                        }

                                        return getLayerLiquifyOperationState(operation);
                                    }),
                                canUndo: hasPreviousLayerLiquify(layer.id),
                                canRedo: hasNextLayerLiquify(layer.id),
                            }
                        : null,
                    paint: layer.paint
                        ? {
                                enabled: layer.paint.enabled,
                                operations: layer.paint.operations
                                    .slice(0, layer.paint.historyIndex)
                                    .map(function (operation) {
                                        if (cacheOperations) {
                                            return getCachedOperationSnapshot(operation, getLayerPaintOperationState);
                                        }

                                        return getLayerPaintOperationState(operation);
                                    }),
                                canUndo: hasPreviousLayerPaint(layer.id),
                                canRedo: hasNextLayerPaint(layer.id),
                            }
                        : null,
                    retouch: layer.retouch
                        ? {
                                enabled: layer.retouch.enabled,
                                operations: layer.retouch.operations
                                    .slice(0, layer.retouch.historyIndex)
                                    .map(function (operation) {
                                        if (cacheOperations) {
                                            return getCachedOperationSnapshot(operation, getLayerRetouchOperationState);
                                        }

                                        return getLayerRetouchOperationState(operation);
                                    }),
                                canUndo: hasPreviousLayerRetouch(layer.id),
                                canRedo: hasNextLayerRetouch(layer.id),
                            }
                        : null,
                };
            }),
            selection: getSelectionState(selection),
            crop: getCropState(crop),
            straighten: straighten,
        };
    }

    function getNotificationState() {
        const state = getStateSnapshot(getCachedDocumentSnapshot());

        lastNotificationState = {
            config: state.config,
            src: state.src,
            loading: state.loading,
            loaded: state.loaded,
            error: state.error,
            naturalWidth: state.naturalWidth,
            naturalHeight: state.naturalHeight,
            canvasWidth: state.canvasWidth,
            canvasHeight: state.canvasHeight,
            canvasBackground: state.canvasBackground,
            layers: state.layers,
            selection: state.selection,
            crop: state.crop,
            straighten: state.straighten,
            viewportWidth: state.viewportWidth,
            viewportHeight: state.viewportHeight,
            scale: state.scale,
            fitScale: state.fitScale,
            fillScale: state.fillScale,
            minScale: state.minScale,
            maxScale: state.maxScale,
            zoomPercent: state.zoomPercent,
            offsetX: state.offsetX,
            offsetY: state.offsetY,
            rotation: state.rotation,
            flipX: state.flipX,
            flipY: state.flipY,
            fitMode: state.fitMode,
            transform: state.transform,
            isFitted: state.isFitted,
            isActualSize: state.isActualSize,
            isZoomed: state.isZoomed,
            canUndo: state.canUndo,
            canRedo: state.canRedo,
            canZoomIn: state.canZoomIn,
            canZoomOut: state.canZoomOut,
            canPan: state.canPan,
            isFullscreen: state.isFullscreen,
            fullscreenSupported: state.fullscreenSupported,
        };
        return state;
    }

    function getStateSnapshot(document: ImageTypes.DocumentSnapshot): ImageState {
        const naturalWidth = getNaturalWidth();
        const naturalHeight = getNaturalHeight();
        const viewportSize = getViewportSize();
        const fitScale = getFitScale(getCanvasWidth(), getCanvasHeight(), viewportSize);
        const fillScale = getFillScale(getCanvasWidth(), getCanvasHeight(), viewportSize);
        const minScale = getMinScale(fitScale);
        const maxScale = getMaxScale(fitScale);

        return {
            config: configuration.getSnapshot(),
            src: getSource(),
            loading: isLoading(),
            loaded: isLoaded(),
            error: hasError ? errorMessage : null,
            naturalWidth: naturalWidth,
            naturalHeight: naturalHeight,
            canvasWidth: document.canvasWidth,
            canvasHeight: document.canvasHeight,
            canvasBackground: document.canvasBackground,
            layers: document.layers,
            selection: document.selection,
            crop: document.crop,
            straighten: document.straighten,
            viewportWidth: getRoundedValue(viewportSize.width, 1),
            viewportHeight: getRoundedValue(viewportSize.height, 1),
            scale: getRoundedValue(configValues.zoom, 4),
            fitScale: getRoundedValue(fitScale, 4),
            fillScale: getRoundedValue(fillScale, 4),
            minScale: getRoundedValue(minScale, 4),
            maxScale: getRoundedValue(maxScale, 4),
            zoomPercent: Math.round(configValues.zoom * 100),
            offsetX: getRoundedValue(configValues.pan.x, 1),
            offsetY: getRoundedValue(configValues.pan.y, 1),
            rotation: getRoundedValue(configValues.rotation, 2),
            flipX: configValues.flipHorizontalEnabled,
            flipY: configValues.flipVerticalEnabled,
            fitMode: getFitMode(),
            transform: getTransform(),
            isFitted: isFitted(),
            isActualSize: isActualSize(),
            isZoomed: isZoomed(),
            canUndo: hasPreviousDocumentState(),
            canRedo: hasNextDocumentState(),
            canZoomIn: configValues.zoom < maxScale - 0.0001,
            canZoomOut: configValues.zoom > minScale + 0.0001,
            canPan: isPanAvailable(getCanvasWidth(), getCanvasHeight(), viewportSize),
            isFullscreen: isFullscreenActive(),
            fullscreenSupported: isFullscreenSupported(),
        };
    }

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function setViewport(value: ImageTypes.FullscreenViewport) {
        if (configValues.viewport === value) return;

        clearPointerGesture();

        const previous = configValues.viewport;

        configValues.viewport = value;

        try {
            registerViewportEventListeners();
        } catch (error) {
            configValues.viewport = previous;

            registerViewportEventListeners();

            throw error;
        }

        fullscreenActive = isFullscreenActive();

        applyFitIfFitted();
        notify();
    }

    // endregion

    // region --- Canvas Controls --------------------------------------------------------------------------------------
    function getCanvasWidth() {
        return configValues.canvasWidth;
    }

    function getCanvasHeight() {
        return configValues.canvasHeight;
    }

    function getCanvasBackground() {
        return configValues.canvasBackgroundColor;
    }

    function setCanvasSize(width: number, height: number) {
        if (destroyed) return false;

        const nextWidth = Number(width);
        const nextHeight = Number(height);

        if (!Number.isFinite(nextWidth) || nextWidth <= 0 || !Number.isFinite(nextHeight) || nextHeight <= 0) {
            throw new TypeError(`createImage: canvas dimensions must be positive numbers.`);
        }

        const canvasSizeChanged = configValues.canvasWidth !== nextWidth || configValues.canvasHeight !== nextHeight;

        if (!canvasSizeChanged) return true;

        saveHistory();

        configValues.canvasWidth = nextWidth;
        configValues.canvasHeight = nextHeight;

        applyFitIfFitted();
        setDocumentChanged();
        notify();

        return true;
    }

    function setDocumentSize(width: number, height: number) {
        if (destroyed) return false;

        if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
            throw new TypeError(`createImage: canvas dimensions must be positive numbers.`);
        }

        const canvasWidth = getCanvasWidth();
        const canvasHeight = getCanvasHeight();

        if (!canvasWidth || !canvasHeight) return false;

        if (canvasWidth === width && canvasHeight === height) {
            return true;
        }

        const scaleX = width / canvasWidth;
        const scaleY = height / canvasHeight;

        if (!Number.isFinite(scaleX) || scaleX <= 0 || !Number.isFinite(scaleY) || scaleY <= 0) {
            throw new TypeError(`createImage: document resize scales must be positive numbers.`);
        }

        const next = getDocumentState();

        next.canvasWidth = width;
        next.canvasHeight = height;

        for (const layer of next.layers) {
            const transform = layer.transform;
            const quarterTurn = transform.rotation === 90 || transform.rotation === 270;
            const layerScaleX = quarterTurn ? scaleY : scaleX;
            const layerScaleY = quarterTurn ? scaleX : scaleY;

            if (scaleX !== scaleY && transform.rotation % 90 !== 0) {
                if (!transform.perspective) {
                    const source = layer.source;

                    if (typeof source === "string") {
                        return false;
                    }

                    let sourceWidth = "width" in source && typeof source.width === "number" ? source.width : NaN;
                    let sourceHeight = "height" in source && typeof source.height === "number" ? source.height : NaN;

                    if ("naturalWidth" in source) {
                        sourceWidth = source.naturalWidth;
                        sourceHeight = source.naturalHeight;
                    }

                    if (!Number.isFinite(sourceWidth) || sourceWidth <= 0 || !Number.isFinite(sourceHeight) || sourceHeight <= 0) {
                        return false;
                    }

                    transform.perspective = {
                        topLeft: {
                            x: 0,
                            y: 0,
                        },
                        topRight: {
                            x: sourceWidth,
                            y: 0,
                        },
                        bottomRight: {
                            x: sourceWidth,
                            y: sourceHeight,
                        },
                        bottomLeft: {
                            x: 0,
                            y: sourceHeight,
                        },
                    };
                }

                const radians = transform.rotation * Math.PI / 180;
                const cos = Math.cos(radians);
                const sin = Math.sin(radians);
                const signedScaleX = transform.flipX ? -transform.scaleX : transform.scaleX;
                const signedScaleY = transform.flipY ? -transform.scaleY : transform.scaleY;

                // Resize in canvas axes, then express the remaining shear in the existing local corners.
                for (const point of Object.values(transform.perspective)) {
                    const x = point.x * signedScaleX;
                    const y = point.y * signedScaleY;
                    const resizedX = (x * cos - y * sin) * scaleX;
                    const resizedY = (x * sin + y * cos) * scaleY;

                    point.x = (resizedX * cos + resizedY * sin) / (signedScaleX * layerScaleX);
                    point.y = (resizedY * cos - resizedX * sin) / (signedScaleY * layerScaleY);

                    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
                        throw new TypeError(`createImage: layer perspective corners must contain finite coordinates.`);
                    }
                }
            }

            transform.x *= scaleX;
            transform.y *= scaleY;
            transform.scaleX *= layerScaleX;
            transform.scaleY *= layerScaleY;

            if (!Number.isFinite(transform.x) || !Number.isFinite(transform.y)) {
                throw new TypeError(`createImage: layer coordinates must be finite numbers.`);
            }

            if (!Number.isFinite(transform.scaleX) || transform.scaleX <= 0 || !Number.isFinite(transform.scaleY) || transform.scaleY <= 0) {
                throw new TypeError(`createImage: layer scales must be positive numbers.`);
            }
        }

        if (next.crop) {
            next.crop.x *= scaleX;
            next.crop.y *= scaleY;
            next.crop.width *= scaleX;
            next.crop.height *= scaleY;

            if (!Number.isFinite(next.crop.x) || !Number.isFinite(next.crop.y)) {
                throw new TypeError(`createImage: crop coordinates must be finite numbers.`);
            }

            if (!Number.isFinite(next.crop.width) || next.crop.width <= 0 || !Number.isFinite(next.crop.height) || next.crop.height <= 0) {
                throw new TypeError(`createImage: crop dimensions must be positive numbers.`);
            }
        }

        next.selection = getResizedSelectionState(selection, scaleX, scaleY);

        saveHistory();

        applyDocumentState(next);
        notify();

        return true;
    }

    function setCanvasBackground(background: string) {
        if (destroyed) return false;

        if (typeof background !== "string") {
            throw new TypeError(`createImage: canvas background must be a string.`);
        }

        if (configValues.canvasBackgroundColor === background) {
            return true;
        }

        saveHistory();

        configValues.canvasBackgroundColor = background;

        setDocumentChanged();
        notify();

        return true;
    }

    // endregion

    // region --- Layer Controls ---------------------------------------------------------------------------------------
    const layers: ImageTypes.LayerState[] = [];
    let nextLayerId = 1;

    function addLayer(layer: ImageLayerConfig) {
        if (destroyed) return false;

        if (!layer || typeof layer !== "object" || Array.isArray(layer)) {
            throw new TypeError(`createImage: layer must be an object.`);
        }

        while (layers.some(function (layer) {
            return layer.id === "layer-" + nextLayerId;
        })) {
            nextLayerId++;
        }

        const {
            source: source,
            sourceReference: sourceReference,
            name: name = "Layer " + nextLayerId,
            visible: visible = true,
            opacity: opacity = 1,
        } = layer;

        if (typeof source !== "string" && (!source || typeof source !== "object" || Array.isArray(source))) {
            throw new TypeError(`createImage: layer source must be a string or an image object.`);
        }

        if (typeof source !== "string" && ("videoWidth" in source || "displayWidth" in source)) {
            throw new TypeError(`createImage: video elements and video frames are not supported.`);
        }

        if (typeof source !== "string" && "namespaceURI" in source && source.namespaceURI === "http://www.w3.org/2000/svg" && source.localName === "image") {
            throw new TypeError(`createImage: SVG <image> layer sources are unsupported; load the SVG through an HTML <img> instead.`);
        }

        if (sourceReference !== undefined && typeof sourceReference !== "string") {
            throw new TypeError(`createImage: layer source reference must be a string when provided.`);
        }

        if (typeof name !== "string") {
            throw new TypeError(`createImage: layer name must be a string.`);
        }

        if (typeof visible !== "boolean") {
            throw new TypeError(`createImage: layer visibility must be a boolean.`);
        }

        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
            throw new TypeError(`createImage: layer opacity must be a number between 0 and 1.`);
        }

        saveHistory();

        const id = "layer-" + nextLayerId++;

        layers.push({
            id: id,
            source: source,
            sourceReference: resolveSourceReference(sourceReference, source),
            name: name,
            visible: visible,
            opacity: opacity,
            transform: {
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                rotation: 0,
                flipX: false,
                flipY: false,
                perspective: null,
            },
            mask: null,
            adjustments: null,
            liquify: null,
            paint: null,
            retouch: null,
        });
        setDocumentChanged();
        notify();

        return id;
    }

    function resolveLayerSource(id: string, source: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || typeof layer.source !== "string") {
            return false;
        }

        if (!source || typeof source !== "object" || Array.isArray(source)) {
            throw new TypeError(`createImage: layer source must be a drawable image object.`);
        }

        if ("videoWidth" in source || "displayWidth" in source) {
            throw new TypeError(`createImage: video elements and video frames are not supported.`);
        }

        if ("namespaceURI" in source && source.namespaceURI === "http://www.w3.org/2000/svg" && source.localName === "image") {
            throw new TypeError(`createImage: SVG <image> layer sources are unsupported; load the SVG through an HTML <img> instead.`);
        }

        if ("naturalWidth" in source && (!source.complete || !source.naturalWidth || !source.naturalHeight)) {
            throw new TypeError(`createImage: layer source must be a drawable image object.`);
        }

        const target = ownerDocument.createElement("canvas");

        target.width = 1;
        target.height = 1;

        try {
            const context = target.getContext("2d");

            if (!context) return false;

            context.drawImage(source, 0, 0, 1, 1);
        } catch {
            throw new TypeError(`createImage: layer source must be a drawable image object.`);
        } finally {
            target.width = 0;
            target.height = 0;
        }

        // Resolving the same asset is a runtime change, including snapshots taken before it was available.
        for (const stack of [undoStack, redoStack, transactionState ? [transactionState] : []]) {
            for (const state of stack) {
                for (const previous of state.layers) {
                    if (previous.id === id && previous.source === layer.source && previous.sourceReference === layer.sourceReference) {
                        previous.source = source;
                    }
                }
            }
        }

        clearLayerProxy(id);

        layer.source = source;

        setDocumentChanged();
        notify();

        return true;
    }

    function removeLayer(id: string) {
        if (destroyed) return false;

        const index = layers.findIndex(function (layer) {
            return layer.id === id;
        });

        if (index === -1) return false;

        saveHistory();

        clearLayerProxy(id);
        layers.splice(index, 1);
        setDocumentChanged();
        notify();

        return true;
    }

    function applyLayerRasterization(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (typeof layer.source === "string") return false;

        if ("naturalWidth" in layer.source && (!layer.source.complete || !layer.source.naturalWidth || !layer.source.naturalHeight)) {
            return false;
        }

        let target = null;
        let sourceReference = null;

        try {
            const source = getRenderedLayerSource(layer);

            if (!source) return false;

            let width = "width" in source && typeof source.width === "number" ? source.width : 0;
            let height = "height" in source && typeof source.height === "number" ? source.height : 0;

            if ("naturalWidth" in source) {
                width = source.naturalWidth;
                height = source.naturalHeight;
            }

            if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
                return false;
            }

            target = ownerDocument.createElement("canvas");
            target.width = width;
            target.height = height;

            const context = target.getContext("2d");

            if (!context) return false;

            context.drawImage(source, 0, 0);

            const encodedSource = target.toDataURL("image/png");
            const prefix = "data:image/png;base64,";

            if (!encodedSource.startsWith(prefix) || encodedSource.length === prefix.length) {
                return false;
            }

            sourceReference = encodedSource;
        } catch {
            return false;
        } finally {
            if (target && sourceReference === null) {
                target.width = 0;
                target.height = 0;
            }
        }

        saveHistory();

        clearLayerProxy(id);

        layer.source = target;
        layer.sourceReference = sourceReference;
        layer.adjustments = null;
        layer.liquify = null;
        layer.paint = null;
        layer.retouch = null;
        layer.mask = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerVisibility(id: string, visible: boolean) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (typeof visible !== "boolean") {
            throw new TypeError(`createImage: layer visibility must be a boolean.`);
        }

        if (layer.visible === visible) return true;

        saveHistory();

        layer.visible = visible;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerOpacity(id: string, opacity: number) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
            throw new TypeError(`createImage: layer opacity must be a number between 0 and 1.`);
        }

        if (layer.opacity === opacity) return true;

        saveHistory();

        layer.opacity = opacity;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerTransform(id: string, transform: Partial<ImageLayerTransform>) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (!transform || typeof transform !== "object" || Array.isArray(transform)) {
            throw new TypeError(`createImage: layer transform must be an object.`);
        }

        for (const key of Reflect.ownKeys(transform)) {
            if (typeof key !== "string" || !["x", "y", "scaleX", "scaleY", "rotation", "flipX", "flipY", "perspective"].includes(key)) {
                throw new TypeError(`createImage: layer transform contains an unknown property.`);
            }
        }

        const {
            x: x = layer.transform.x,
            y: y = layer.transform.y,
            scaleX: scaleX = layer.transform.scaleX,
            scaleY: scaleY = layer.transform.scaleY,
            rotation: rotation = layer.transform.rotation,
            flipX: flipX = layer.transform.flipX,
            flipY: flipY = layer.transform.flipY,
            perspective: perspective = layer.transform.perspective,
        } = transform;

        if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
            throw new TypeError(`createImage: layer coordinates must be finite numbers.`);
        }

        if (typeof scaleX !== "number" || !Number.isFinite(scaleX) || scaleX <= 0 || typeof scaleY !== "number" || !Number.isFinite(scaleY) || scaleY <= 0) {
            throw new TypeError(`createImage: layer scales must be positive numbers.`);
        }

        if (typeof rotation !== "number" || !Number.isFinite(rotation)) {
            throw new TypeError(`createImage: layer viewport.rotation.value must be a finite number of degrees.`);
        }

        if (typeof flipX !== "boolean" || typeof flipY !== "boolean") {
            throw new TypeError(`createImage: layer flips must be booleans.`);
        }

        if (perspective !== null) {
            if (!perspective || typeof perspective !== "object" || Array.isArray(perspective)) {
                throw new TypeError(`createImage: layer perspective must be an object or null.`);
            }

            for (const name of ((["topLeft", "topRight", "bottomRight", "bottomLeft"]) as const)) {
                const point = perspective[name];

                if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                    throw new TypeError(`createImage: layer perspective corners must contain finite coordinates.`);
                }
            }
        }

        const next = {
            x: x,
            y: y,
            scaleX: scaleX,
            scaleY: scaleY,
            rotation: ((rotation % 360) + 360) % 360,
            flipX: flipX,
            flipY: flipY,
            perspective: getLayerPerspectiveState(perspective),
        };

        if (isLayerTransformEqual(layer.transform, next)) {
            return true;
        }

        saveHistory();

        layer.transform = next;

        setDocumentChanged();
        notify();

        return true;
    }

    function isLayerTransformEqual(transform: ImageLayerTransform, previous: ImageLayerTransform): boolean {
        return transform.x === previous.x && transform.y === previous.y && transform.scaleX === previous.scaleX && transform.scaleY === previous.scaleY && transform.rotation === previous.rotation && transform.flipX === previous.flipX && transform.flipY === previous.flipY && isLayerPerspectiveEqual(transform.perspective, previous.perspective);
    }

    function setLayerSize(id: string, width: number, height: number, preserveAspectRatio: boolean | undefined = false) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
            throw new TypeError(`createImage: layer dimensions must be positive numbers.`);
        }

        if (typeof preserveAspectRatio !== "boolean") {
            throw new TypeError(`createImage: preserveAspectRatio must be a boolean.`);
        }

        const source = layer.source;

        if (typeof source === "string") return false;

        let sourceWidth = "width" in source && typeof source.width === "number" ? source.width : 0;
        let sourceHeight = "height" in source && typeof source.height === "number" ? source.height : 0;

        if ("naturalWidth" in source) {
            sourceWidth = source.naturalWidth;
            sourceHeight = source.naturalHeight;
        }

        if (!Number.isFinite(sourceWidth) || sourceWidth <= 0 || !Number.isFinite(sourceHeight) || sourceHeight <= 0) {
            return false;
        }

        const scaleX = width / sourceWidth;
        const scaleY = height / sourceHeight;

        return setLayerTransform(id, {
            scaleX: preserveAspectRatio ? Math.min(scaleX, scaleY) : scaleX,
            scaleY: preserveAspectRatio ? Math.min(scaleX, scaleY) : scaleY,
        });
    }

    function setLayerPerspective(id: string, perspective: ImageLayerPerspective) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (!perspective || typeof perspective !== "object" || Array.isArray(perspective)) {
            throw new TypeError(`createImage: layer perspective must be an object.`);
        }

        for (const name of ((["topLeft", "topRight", "bottomRight", "bottomLeft"]) as const)) {
            const point = perspective[name];

            if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                throw new TypeError(`createImage: layer perspective corners must contain finite coordinates.`);
            }
        }

        if (isLayerPerspectiveEqual(perspective, layer.transform.perspective)) {
            return true;
        }

        saveHistory();

        layer.transform.perspective = getLayerPerspectiveState(perspective);

        setDocumentChanged();
        notify();

        return true;
    }

    function clearLayerPerspective(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.transform.perspective) {
            return false;
        }

        saveHistory();

        layer.transform.perspective = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function getLayerPerspectiveState(perspective: ImageLayerPerspective | null | undefined): ImageLayerPerspective | null {
        if (!perspective) return null;

        return {
            topLeft: {
                x: perspective.topLeft.x,
                y: perspective.topLeft.y,
            },
            topRight: {
                x: perspective.topRight.x,
                y: perspective.topRight.y,
            },
            bottomRight: {
                x: perspective.bottomRight.x,
                y: perspective.bottomRight.y,
            },
            bottomLeft: {
                x: perspective.bottomLeft.x,
                y: perspective.bottomLeft.y,
            },
        };
    }

    function isLayerPerspectiveEqual(perspective: ImageLayerPerspective | null | undefined, previous: ImageLayerPerspective | null | undefined): boolean {
        if (!perspective || !previous) {
            return perspective === previous;
        }

        return ((["topLeft", "topRight", "bottomRight", "bottomLeft"]) as const).every(function (name) {
            return perspective[name].x === previous[name].x && perspective[name].y === previous[name].y;
        });
    }

    function createLayerMask(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || layer.mask) return false;

        saveHistory();

        layer.mask = {
            enabled: true,
            operations: [],
            operationIndex: 0,
        };

        setDocumentChanged();
        notify();

        return true;
    }

    function removeLayerMask(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.mask) return false;

        saveHistory();

        layer.mask = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerMaskEnabled(id: string, enabled: boolean) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.mask) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: layer mask enabled must be a boolean.`);
        }

        if (layer.mask.enabled === enabled) return true;

        saveHistory();

        layer.mask.enabled = enabled;

        setDocumentChanged();
        notify();

        return true;
    }

    function isLayerMaskEqual(mask: ImageSerializedLayerMask | null, previous: ImageSerializedLayerMask | null, activeOnly: boolean = false): boolean {
        if (!mask || !previous) return mask === previous;

        return mask.enabled === previous.enabled && mask.operationIndex === previous.operationIndex && (activeOnly ? (mask.operationIndex < mask.operations.length) === (previous.operationIndex < previous.operations.length) : mask.operations.length === previous.operations.length) && mask.operations.every(function (operation, index) {
            return (activeOnly && index >= mask.operationIndex) || operation === previous.operations[index] || isLayerMaskOperationEqual(operation, previous.operations[index]);
        });
    }

    function addLayerMaskOperation(id: string, operation: ImageLayerMaskOperation) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.mask) return false;

        if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
            throw new TypeError(`createImage: layer mask operation must be an object.`);
        }

        const { type: type, points: points, size: size, hardness: hardness, opacity: opacity } = operation;

        if (!["erase", "restore"].includes(type)) {
            throw new TypeError(`createImage: layer mask operation type must be 'erase' or 'restore'.`);
        }

        if (!Array.isArray(points) || !points.length) {
            throw new TypeError(`createImage: layer mask operation points must be a non-empty array.`);
        }

        for (const point of points) {
            if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                throw new TypeError(`createImage: layer mask operation points must contain finite coordinates.`);
            }
        }

        if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
            throw new TypeError(`createImage: layer mask operation size must be a positive number.`);
        }

        if (typeof hardness !== "number" || !Number.isFinite(hardness) || hardness < 0 || hardness > 1) {
            throw new TypeError(`createImage: layer mask operation hardness must be a number between 0 and 1.`);
        }

        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
            throw new TypeError(`createImage: layer mask operation opacity must be a number between 0 and 1.`);
        }

        const next = {
            type: type,
            points: points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: size,
            hardness: hardness,
            opacity: opacity,
            selection: getOperationSelectionState(id, operation.selection),
        };

        if (next.selection === false) return false;

        layer.mask.operations = layer.mask.operations
            .slice(0, layer.mask.operationIndex)
            .concat((next as ImageLayerMaskOperation));
        layer.mask.operationIndex = layer.mask.operations.length;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyPreviousLayerMask(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.mask || !layer.mask.operationIndex) {
            return false;
        }

        layer.mask.operationIndex--;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyNextLayerMask(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.mask || layer.mask.operationIndex === layer.mask.operations.length) {
            return false;
        }

        layer.mask.operationIndex++;

        setDocumentChanged();
        notify();

        return true;
    }

    function hasPreviousLayerMask(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.mask && layer.mask.operationIndex > 0);
    }

    function hasNextLayerMask(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.mask && layer.mask.operationIndex < layer.mask.operations.length);
    }

    function getLayerMaskOperationState(operation: ImageLayerMaskOperation): ImageLayerMaskOperation {
        return {
            type: operation.type,
            points: operation.points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: operation.size,
            hardness: operation.hardness,
            opacity: operation.opacity,
            selection: getSelectionState(operation.selection),
        };
    }

    function isLayerMaskOperationEqual(operation: ImageLayerMaskOperation, previous: ImageLayerMaskOperation): boolean {
        if (!isSelectionEqual(operation.selection, previous.selection)) {
            return false;
        }

        return operation.type === previous.type && operation.size === previous.size && operation.hardness === previous.hardness && operation.opacity === previous.opacity && operation.points.length === previous.points.length && operation.points.every(function (point, index) {
            return point.x === previous.points[index].x && point.y === previous.points[index].y;
        });
    }

    function createLayerAdjustments(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || layer.adjustments) return false;

        saveHistory();

        layer.adjustments = {
            enabled: true,
            values: {
                exposure: 0,
                brightness: 0,
                contrast: 0,
                highlights: 0,
                shadows: 0,
                temperature: 0,
                tint: 0,
                saturation: 0,
                vibrance: 0,
                clarity: 0,
                sharpness: 0,
            },
        };

        setDocumentChanged();
        notify();

        return true;
    }

    function removeLayerAdjustments(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.adjustments) return false;

        saveHistory();

        layer.adjustments = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerAdjustment(id: string, name: keyof ImageLayerAdjustmentValues, value: number) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (!["exposure", "brightness", "contrast", "highlights", "shadows", "temperature", "tint", "saturation", "vibrance", "clarity", "sharpness"].includes(name)) {
            throw new TypeError(`createImage: layer adjustment name is not supported.`);
        }

        if (typeof value !== "number" || !Number.isFinite(value)) {
            throw new TypeError(`createImage: layer adjustment value must be a finite number.`);
        }

        if (layer.adjustments && layer.adjustments.values[name] === value) {
            return true;
        }

        saveHistory();

        if (!layer.adjustments) {
            layer.adjustments = {
                enabled: true,
                values: {
                    exposure: 0,
                    brightness: 0,
                    contrast: 0,
                    highlights: 0,
                    shadows: 0,
                    temperature: 0,
                    tint: 0,
                    saturation: 0,
                    vibrance: 0,
                    clarity: 0,
                    sharpness: 0,
                },
            };
        }

        layer.adjustments.values[name] = value;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerAdjustmentsEnabled(id: string, enabled: boolean) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.adjustments) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: layer adjustments enabled must be a boolean.`);
        }

        if (layer.adjustments.enabled === enabled) {
            return true;
        }

        saveHistory();

        layer.adjustments.enabled = enabled;

        setDocumentChanged();
        notify();

        return true;
    }

    function getLayerAdjustmentsState(adjustments: ImageLayerAdjustments): ImageLayerAdjustments {
        return {
            enabled: adjustments.enabled,
            values: {
                exposure: adjustments.values.exposure,
                brightness: adjustments.values.brightness,
                contrast: adjustments.values.contrast,
                highlights: adjustments.values.highlights,
                shadows: adjustments.values.shadows,
                temperature: adjustments.values.temperature,
                tint: adjustments.values.tint,
                saturation: adjustments.values.saturation,
                vibrance: adjustments.values.vibrance,
                clarity: adjustments.values.clarity,
                sharpness: adjustments.values.sharpness,
            },
        };
    }

    function isLayerAdjustmentsEqual(adjustments: ImageLayerAdjustments | null, previous: ImageLayerAdjustments | null): boolean {
        if (!adjustments || !previous) {
            return adjustments === previous;
        }

        return adjustments.enabled === previous.enabled && ((Object
            .keys(adjustments.values)) as (keyof ImageLayerAdjustmentValues)[])
            .every(function (name) {
                return adjustments.values[name] === previous.values[name];
            });
    }

    function createLayerLiquify(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || layer.liquify) return false;

        saveHistory();

        layer.liquify = {
            enabled: true,
            operations: [],
            historyIndex: 0,
        };

        setDocumentChanged();
        notify();

        return true;
    }

    function removeLayerLiquify(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.liquify) return false;

        saveHistory();

        layer.liquify = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerLiquifyEnabled(id: string, enabled: boolean) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.liquify) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: layer liquify enabled must be a boolean.`);
        }

        if (layer.liquify.enabled === enabled) return true;

        saveHistory();

        layer.liquify.enabled = enabled;

        setDocumentChanged();
        notify();

        return true;
    }

    function isLayerLiquifyEqual(liquify: ImageSerializedLayerLiquify | null, previous: ImageSerializedLayerLiquify | null, activeOnly: boolean = false): boolean {
        if (!liquify || !previous) {
            return liquify === previous;
        }

        return liquify.enabled === previous.enabled && liquify.historyIndex === previous.historyIndex && (activeOnly ? (liquify.historyIndex < liquify.operations.length) === (previous.historyIndex < previous.operations.length) : liquify.operations.length === previous.operations.length) && liquify.operations.every(function (operation, index) {
            return (activeOnly && index >= liquify.historyIndex) || operation === previous.operations[index] || isLayerLiquifyOperationEqual(operation, previous.operations[index]);
        });
    }

    function addLayerLiquifyOperation(id: string, operation: ImageLayerLiquifyOperation) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
            throw new TypeError(`createImage: layer liquify operation must be an object.`);
        }

        const { type: type, points: points, size: size, strength: strength, density: density, rate: rate } = operation;

        if (!["push", "restore", "shrink", "bloat", "twirl"].includes(type)) {
            throw new TypeError(`createImage: layer liquify operation type must be 'push', 'restore', 'shrink', 'bloat', or 'twirl'.`);
        }

        if (!Array.isArray(points) || !points.length) {
            throw new TypeError(`createImage: layer liquify operation points must be a non-empty array.`);
        }

        for (const point of points) {
            if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                throw new TypeError(`createImage: layer liquify operation points must contain finite coordinates.`);
            }
        }

        if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
            throw new TypeError(`createImage: layer liquify operation size must be a positive number.`);
        }

        if (typeof strength !== "number" || !Number.isFinite(strength)) {
            throw new TypeError(`createImage: layer liquify operation strength must be a finite number.`);
        }

        if (typeof density !== "number" || !Number.isFinite(density)) {
            throw new TypeError(`createImage: layer liquify operation density must be a finite number.`);
        }

        if (typeof rate !== "number" || !Number.isFinite(rate)) {
            throw new TypeError(`createImage: layer liquify operation rate must be a finite number.`);
        }

        const next = {
            type: type,
            points: points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: size,
            strength: strength,
            density: density,
            rate: rate,
            selection: getOperationSelectionState(id, operation.selection),
        };

        if (next.selection === false) return false;

        if (!layer.liquify) {
            layer.liquify = {
                enabled: true,
                operations: [],
                historyIndex: 0,
            };
        }

        layer.liquify.operations = layer.liquify.operations
            .slice(0, layer.liquify.historyIndex)
            .concat((next as ImageLayerLiquifyOperation));
        layer.liquify.historyIndex = layer.liquify.operations.length;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyPreviousLayerLiquify(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.liquify || !layer.liquify.historyIndex) {
            return false;
        }

        layer.liquify.historyIndex--;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyNextLayerLiquify(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.liquify || layer.liquify.historyIndex === layer.liquify.operations.length) {
            return false;
        }

        layer.liquify.historyIndex++;

        setDocumentChanged();
        notify();

        return true;
    }

    function hasPreviousLayerLiquify(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.liquify && layer.liquify.historyIndex > 0);
    }

    function hasNextLayerLiquify(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.liquify && layer.liquify.historyIndex < layer.liquify.operations.length);
    }

    function getLayerLiquifyOperationState(operation: ImageLayerLiquifyOperation): ImageLayerLiquifyOperation {
        return {
            type: operation.type,
            points: operation.points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: operation.size,
            strength: operation.strength,
            density: operation.density,
            rate: operation.rate,
            selection: getSelectionState(operation.selection),
        };
    }

    function isLayerLiquifyOperationEqual(operation: ImageLayerLiquifyOperation, previous: ImageLayerLiquifyOperation): boolean {
        if (!isSelectionEqual(operation.selection, previous.selection)) {
            return false;
        }

        return operation.type === previous.type && operation.size === previous.size && operation.strength === previous.strength && operation.density === previous.density && operation.rate === previous.rate && operation.points.length === previous.points.length && operation.points.every(function (point, index) {
            return point.x === previous.points[index].x && point.y === previous.points[index].y;
        });
    }

    function createLayerPaint(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || layer.paint) return false;

        saveHistory();

        layer.paint = {
            enabled: true,
            operations: [],
            historyIndex: 0,
        };

        setDocumentChanged();
        notify();

        return true;
    }

    function removeLayerPaint(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.paint) return false;

        saveHistory();

        layer.paint = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerPaintEnabled(id: string, enabled: boolean) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.paint) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: layer paint enabled must be a boolean.`);
        }

        if (layer.paint.enabled === enabled) return true;

        saveHistory();

        layer.paint.enabled = enabled;

        setDocumentChanged();
        notify();

        return true;
    }

    function isLayerPaintEqual(paint: ImageSerializedLayerPaint | null, previous: ImageSerializedLayerPaint | null, activeOnly: boolean = false): boolean {
        if (!paint || !previous) return paint === previous;

        return paint.enabled === previous.enabled && paint.historyIndex === previous.historyIndex && (activeOnly ? (paint.historyIndex < paint.operations.length) === (previous.historyIndex < previous.operations.length) : paint.operations.length === previous.operations.length) && paint.operations.every(function (operation, index) {
            return (activeOnly && index >= paint.historyIndex) || operation === previous.operations[index] || isLayerPaintOperationEqual(operation, previous.operations[index]);
        });
    }

    function addLayerPaintOperation(id: string, operation: ImageLayerPaintOperation) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
            throw new TypeError(`createImage: layer paint operation must be an object.`);
        }

        const { type: type } = operation;

        if (!["brush", "pencil", "fill", "gradient"].includes(type)) {
            throw new TypeError(`createImage: layer paint operation type must be 'brush', 'pencil', 'fill', or 'gradient'.`);
        }

        let next: ImageLayerPaintOperation | null = null;

        if (type === "brush") {
            const { points: points, size: size, hardness: hardness, opacity: opacity, color: color } = operation;

            if (!Array.isArray(points) || !points.length) {
                throw new TypeError(`createImage: layer paint operation points must be a non-empty array.`);
            }

            for (const point of points) {
                if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                    throw new TypeError(`createImage: layer paint operation points must contain finite coordinates.`);
                }
            }

            if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                throw new TypeError(`createImage: layer paint operation size must be a positive number.`);
            }

            if (typeof hardness !== "number" || !Number.isFinite(hardness) || hardness < 0 || hardness > 1) {
                throw new TypeError(`createImage: layer paint operation hardness must be a number between 0 and 1.`);
            }

            if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
            }

            if (typeof color !== "string") {
                throw new TypeError(`createImage: layer paint operation color must be a string.`);
            }

            next = {
                type: type,
                points: points.map(function (point) {
                    return {
                        x: point.x,
                        y: point.y,
                    };
                }),
                size: size,
                hardness: hardness,
                opacity: opacity,
                color: color,
            };
        } else if (type === "pencil") {
            const { points: points, size: size, opacity: opacity, color: color } = operation;

            if (!Array.isArray(points) || !points.length) {
                throw new TypeError(`createImage: layer paint operation points must be a non-empty array.`);
            }

            for (const point of points) {
                if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                    throw new TypeError(`createImage: layer paint operation points must contain finite coordinates.`);
                }
            }

            if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                throw new TypeError(`createImage: layer paint operation size must be a positive number.`);
            }

            if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
            }

            if (typeof color !== "string") {
                throw new TypeError(`createImage: layer paint operation color must be a string.`);
            }

            next = {
                type: type,
                points: points.map(function (point) {
                    return {
                        x: point.x,
                        y: point.y,
                    };
                }),
                size: size,
                opacity: opacity,
                color: color,
            };
        } else if (type === "fill") {
            const { x: x, y: y, color: color, opacity: opacity, tolerance: tolerance } = operation;

            if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                throw new TypeError(`createImage: layer paint fill coordinates must be finite numbers.`);
            }

            if (typeof color !== "string") {
                throw new TypeError(`createImage: layer paint operation color must be a string.`);
            }

            if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
            }

            if (typeof tolerance !== "number" || !Number.isFinite(tolerance) || tolerance < 0 || tolerance > 1) {
                throw new TypeError(`createImage: layer paint fill tolerance must be a number between 0 and 1.`);
            }

            next = {
                type: type,
                x: x,
                y: y,
                color: color,
                opacity: opacity,
                tolerance: tolerance,
            };
        } else {
            const { startX: startX, startY: startY, endX: endX, endY: endY, startColor: startColor, endColor: endColor, opacity: opacity } = operation;

            if (typeof startX !== "number" || !Number.isFinite(startX) || typeof startY !== "number" || !Number.isFinite(startY) || typeof endX !== "number" || !Number.isFinite(endX) || typeof endY !== "number" || !Number.isFinite(endY)) {
                throw new TypeError(`createImage: layer paint gradient coordinates must be finite numbers.`);
            }

            if (startX === endX && startY === endY) {
                throw new TypeError(`createImage: layer paint gradient start and end positions must be different.`);
            }

            if (typeof startColor !== "string" || typeof endColor !== "string") {
                throw new TypeError(`createImage: layer paint gradient colors must be strings.`);
            }

            if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
            }

            next = {
                type: type,
                startX: startX,
                startY: startY,
                endX: endX,
                endY: endY,
                startColor: startColor,
                endColor: endColor,
                opacity: opacity,
            };
        }

        const operationSelection = getOperationSelectionState(id, operation.selection);

        if (operationSelection === false) return false;

        next.selection = operationSelection;

        if (!layer.paint) {
            layer.paint = {
                enabled: true,
                operations: [],
                historyIndex: 0,
            };
        }

        layer.paint.operations = layer.paint.operations
            .slice(0, layer.paint.historyIndex)
            .concat(next);
        layer.paint.historyIndex = layer.paint.operations.length;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyPreviousLayerPaint(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.paint || !layer.paint.historyIndex) {
            return false;
        }

        layer.paint.historyIndex--;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyNextLayerPaint(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.paint || layer.paint.historyIndex === layer.paint.operations.length) {
            return false;
        }

        layer.paint.historyIndex++;

        setDocumentChanged();
        notify();

        return true;
    }

    function hasPreviousLayerPaint(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.paint && layer.paint.historyIndex > 0);
    }

    function hasNextLayerPaint(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.paint && layer.paint.historyIndex < layer.paint.operations.length);
    }

    function getLayerPaintOperationState(operation: ImageLayerPaintOperation): ImageLayerPaintOperation {
        if (operation.type === "pencil") {
            return {
                type: operation.type,
                points: operation.points.map(function (point) {
                    return {
                        x: point.x,
                        y: point.y,
                    };
                }),
                size: operation.size,
                opacity: operation.opacity,
                color: operation.color,
                selection: getSelectionState(operation.selection),
            };
        }

        if (operation.type === "fill") {
            return {
                type: operation.type,
                x: operation.x,
                y: operation.y,
                color: operation.color,
                opacity: operation.opacity,
                tolerance: operation.tolerance,
                selection: getSelectionState(operation.selection),
            };
        }

        if (operation.type === "gradient") {
            return {
                type: operation.type,
                startX: operation.startX,
                startY: operation.startY,
                endX: operation.endX,
                endY: operation.endY,
                startColor: operation.startColor,
                endColor: operation.endColor,
                opacity: operation.opacity,
                selection: getSelectionState(operation.selection),
            };
        }

        return {
            type: operation.type,
            points: operation.points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: operation.size,
            hardness: operation.hardness,
            opacity: operation.opacity,
            color: operation.color,
            selection: getSelectionState(operation.selection),
        };
    }

    function isLayerPaintOperationEqual(operation: ImageLayerPaintOperation, previous: ImageLayerPaintOperation): boolean {
        if (!isSelectionEqual(operation.selection, previous.selection)) {
            return false;
        }

        if (operation.type === "pencil") {
            return operation.type === previous.type && operation.size === previous.size && operation.opacity === previous.opacity && operation.color === previous.color && operation.points.length === previous.points.length && operation.points.every(function (point, index) {
                return point.x === previous.points[index].x && point.y === previous.points[index].y;
            });
        }

        if (operation.type === "fill") {
            return operation.type === previous.type && operation.x === previous.x && operation.y === previous.y && operation.color === previous.color && operation.opacity === previous.opacity && operation.tolerance === previous.tolerance;
        }

        if (operation.type === "gradient") {
            return operation.type === previous.type && operation.startX === previous.startX && operation.startY === previous.startY && operation.endX === previous.endX && operation.endY === previous.endY && operation.startColor === previous.startColor && operation.endColor === previous.endColor && operation.opacity === previous.opacity;
        }

        return operation.type === previous.type && operation.size === previous.size && operation.hardness === previous.hardness && operation.opacity === previous.opacity && operation.color === previous.color && operation.points.length === previous.points.length && operation.points.every(function (point, index) {
            return point.x === previous.points[index].x && point.y === previous.points[index].y;
        });
    }

    function createLayerRetouch(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || layer.retouch) return false;

        saveHistory();

        layer.retouch = {
            enabled: true,
            operations: [],
            historyIndex: 0,
        };

        setDocumentChanged();
        notify();

        return true;
    }

    function removeLayerRetouch(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.retouch) return false;

        saveHistory();

        layer.retouch = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function setLayerRetouchEnabled(id: string, enabled: boolean) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.retouch) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: layer retouch enabled must be a boolean.`);
        }

        if (layer.retouch.enabled === enabled) return true;

        saveHistory();

        layer.retouch.enabled = enabled;

        setDocumentChanged();
        notify();

        return true;
    }

    function isLayerRetouchEqual(retouch: ImageSerializedLayerRetouch | null, previous: ImageSerializedLayerRetouch | null, activeOnly: boolean = false): boolean {
        if (!retouch || !previous) {
            return retouch === previous;
        }

        return retouch.enabled === previous.enabled && retouch.historyIndex === previous.historyIndex && (activeOnly ? (retouch.historyIndex < retouch.operations.length) === (previous.historyIndex < previous.operations.length) : retouch.operations.length === previous.operations.length) && retouch.operations.every(function (operation, index) {
            return (activeOnly && index >= retouch.historyIndex) || operation === previous.operations[index] || isLayerRetouchOperationEqual(operation, previous.operations[index]);
        });
    }

    function addLayerRetouchOperation(id: string, operation: ImageLayerRetouchOperation) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
            throw new TypeError(`createImage: layer retouch operation must be an object.`);
        }

        const { type: type, sourceX: sourceX, sourceY: sourceY, points: points, size: size, hardness: hardness, opacity: opacity } = operation;

        if (!["clone", "heal"].includes(type)) {
            throw new TypeError(`createImage: layer retouch operation type must be 'clone' or 'heal'.`);
        }

        if (typeof sourceX !== "number" || !Number.isFinite(sourceX) || typeof sourceY !== "number" || !Number.isFinite(sourceY)) {
            throw new TypeError(`createImage: layer retouch source coordinates must be finite numbers.`);
        }

        if (!Array.isArray(points) || !points.length) {
            throw new TypeError(`createImage: layer retouch operation points must be a non-empty array.`);
        }

        for (const point of points) {
            if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                throw new TypeError(`createImage: layer retouch operation points must contain finite coordinates.`);
            }
        }

        if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
            throw new TypeError(`createImage: layer retouch operation size must be a positive number.`);
        }

        if (typeof hardness !== "number" || !Number.isFinite(hardness) || hardness < 0 || hardness > 1) {
            throw new TypeError(`createImage: layer retouch operation hardness must be a number between 0 and 1.`);
        }

        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
            throw new TypeError(`createImage: layer retouch operation opacity must be a number between 0 and 1.`);
        }

        const next = {
            type: type,
            sourceX: sourceX,
            sourceY: sourceY,
            points: points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: size,
            hardness: hardness,
            opacity: opacity,
            selection: getOperationSelectionState(id, operation.selection),
        };

        if (next.selection === false) return false;

        if (!layer.retouch) {
            layer.retouch = {
                enabled: true,
                operations: [],
                historyIndex: 0,
            };
        }

        layer.retouch.operations = layer.retouch.operations
            .slice(0, layer.retouch.historyIndex)
            .concat((next as ImageLayerRetouchOperation));
        layer.retouch.historyIndex = layer.retouch.operations.length;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyPreviousLayerRetouch(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.retouch || !layer.retouch.historyIndex) {
            return false;
        }

        layer.retouch.historyIndex--;

        setDocumentChanged();
        notify();

        return true;
    }

    function applyNextLayerRetouch(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer || !layer.retouch || layer.retouch.historyIndex === layer.retouch.operations.length) {
            return false;
        }

        layer.retouch.historyIndex++;

        setDocumentChanged();
        notify();

        return true;
    }

    function hasPreviousLayerRetouch(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.retouch && layer.retouch.historyIndex > 0);
    }

    function hasNextLayerRetouch(id: string) {
        if (destroyed) return false;

        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        return Boolean(layer && layer.retouch && layer.retouch.historyIndex < layer.retouch.operations.length);
    }

    function getLayerRetouchOperationState(operation: ImageLayerRetouchOperation): ImageLayerRetouchOperation {
        return {
            type: operation.type,
            sourceX: operation.sourceX,
            sourceY: operation.sourceY,
            points: operation.points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
            size: operation.size,
            hardness: operation.hardness,
            opacity: operation.opacity,
            selection: getSelectionState(operation.selection),
        };
    }

    function isLayerRetouchOperationEqual(operation: ImageLayerRetouchOperation, previous: ImageLayerRetouchOperation): boolean {
        if (!isSelectionEqual(operation.selection, previous.selection)) {
            return false;
        }

        return operation.type === previous.type && operation.sourceX === previous.sourceX && operation.sourceY === previous.sourceY && operation.size === previous.size && operation.hardness === previous.hardness && operation.opacity === previous.opacity && operation.points.length === previous.points.length && operation.points.every(function (point, index) {
            return point.x === previous.points[index].x && point.y === previous.points[index].y;
        });
    }

    function setLayerIndex(id: string, index: number) {
        if (destroyed) return false;

        const currentIndex = layers.findIndex(function (layer) {
            return layer.id === id;
        });

        if (currentIndex === -1) return false;

        if (!Number.isInteger(index) || index < 0 || index >= layers.length) {
            throw new TypeError(`createImage: layer index must be an integer within the layer stack.`);
        }

        if (currentIndex === index) return true;

        saveHistory();

        const layer = layers.splice(currentIndex, 1)[0];

        layers.splice(index, 0, layer);
        setDocumentChanged();
        notify();

        return true;
    }

    // endregion

    // region --- Selection Controls -----------------------------------------------------------------------------------
    let selection: ImageSelection | null = null;

    function setSelection(value: ImageSelection) {
        if (destroyed) return false;

        if (!value || typeof value !== "object" || Array.isArray(value)) {
            throw new TypeError(`createImage: selection must be an object.`);
        }

        const { type: type } = value;

        if (!["rectangle", "lasso"].includes(type)) {
            throw new TypeError(`createImage: selection type must be 'rectangle' or 'lasso'.`);
        }

        let next = null;

        if (type === "rectangle") {
            const { x: x, y: y, width: width, height: height } = value;

            if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                throw new TypeError(`createImage: selection coordinates must be finite numbers.`);
            }

            if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
                throw new TypeError(`createImage: selection dimensions must be positive numbers.`);
            }

            next = {
                type: type,
                x: x,
                y: y,
                width: width,
                height: height,
            };
        } else {
            const { points: points } = value;

            if (!Array.isArray(points) || !points.length) {
                throw new TypeError(`createImage: selection points must be a non-empty array.`);
            }

            for (const point of points) {
                if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                    throw new TypeError(`createImage: selection points must contain finite coordinates.`);
                }
            }

            next = {
                type: type,
                points: points.map(function (point) {
                    return {
                        x: point.x,
                        y: point.y,
                    };
                }),
            };
        }

        if (isSelectionEqual(next, selection)) return true;

        saveHistory();

        selection = next;

        setDocumentChanged();
        notify();

        return true;
    }

    function clearSelection() {
        if (destroyed) return false;
        if (!selection) return false;

        saveHistory();

        selection = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function getSelectionState(selection: ImageSelection | null | undefined): ImageSelection | null {
        if (!selection) return null;

        if (selection.type === "rectangle") {
            return {
                type: selection.type,
                x: selection.x,
                y: selection.y,
                width: selection.width,
                height: selection.height,
            };
        }

        return {
            type: selection.type,
            points: selection.points.map(function (point) {
                return {
                    x: point.x,
                    y: point.y,
                };
            }),
        };
    }

    function getResizedSelectionState(selection: ImageSelection | null | undefined, scaleX: number, scaleY: number): ImageSelection | null {
        const next = getSelectionState(selection);

        if (!next) return null;

        if (next.type === "rectangle") {
            next.x *= scaleX;
            next.y *= scaleY;
            next.width *= scaleX;
            next.height *= scaleY;

            if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) {
                throw new TypeError(`createImage: selection coordinates must be finite numbers.`);
            }

            if (!Number.isFinite(next.width) || next.width <= 0 || !Number.isFinite(next.height) || next.height <= 0) {
                throw new TypeError(`createImage: selection dimensions must be positive numbers.`);
            }
        } else {
            for (const point of next.points) {
                point.x *= scaleX;
                point.y *= scaleY;

                if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
                    throw new TypeError(`createImage: selection points must contain finite coordinates.`);
                }
            }
        }

        return next;
    }

    function getOperationSelectionState(id: string, value: ImageSelection | null | undefined): ImageSelection | null | false {
        if (value === undefined) {
            return getLayerSelectionState(id, selection);
        }

        validateOperationSelection(value);

        return getSelectionState(value);
    }

    function getLayerSelectionState(id: string, selection: ImageSelection | null): ImageLassoSelection | null | false {
        if (!selection) return null;

        const points = selection.type === "rectangle"
            ? [
                    {
                        x: selection.x,
                        y: selection.y,
                    },
                    {
                        x: selection.x + selection.width,
                        y: selection.y,
                    },
                    {
                        x: selection.x + selection.width,
                        y: selection.y + selection.height,
                    },
                    {
                        x: selection.x,
                        y: selection.y + selection.height,
                    },
                ]
            : selection.points;
        const next: ImageLassoSelection = {
            type: "lasso",
            points: [],
        };

        for (const point of points) {
            const local = getLayerPoint(id, point.x, point.y);

            if (!local || !Number.isFinite(local.x) || !Number.isFinite(local.y)) {
                return false;
            }

            next.points.push(local);
        }

        return next;
    }

    function isSelectionEqual(selection: ImageSelection | null | undefined, previous: ImageSelection | null | undefined): boolean {
        if (!selection || !previous) {
            return selection === previous;
        }

        if (selection.type === "rectangle") {
            return previous.type === "rectangle" && selection.x === previous.x && selection.y === previous.y && selection.width === previous.width && selection.height === previous.height;
        }

        return previous.type === "lasso" && selection.points.length === previous.points.length && selection.points.every(function (point, index) {
            return point.x === previous.points[index].x && point.y === previous.points[index].y;
        });
    }

    function isSelectionPoint(selection: ImageSelection | null | undefined, x: number, y: number): boolean {
        if (!selection) return true;

        if (selection.type === "rectangle") {
            return x >= selection.x && y >= selection.y && x < selection.x + selection.width && y < selection.y + selection.height;
        }

        let inside = false;
        let previous = selection.points[selection.points.length - 1];

        for (const point of selection.points) {
            if ((point.y > y) !== (previous.y > y) && x < point.x + (y - point.y) * (previous.x - point.x) / (previous.y - point.y)) {
                inside = !inside;
            }

            previous = point;
        }

        return inside;
    }

    function validateOperationSelection(selection: ImageSelection | null | undefined): void {
        if (selection === undefined || selection === null) {
            return;
        }

        if (!selection || typeof selection !== "object" || Array.isArray(selection)) {
            throw new TypeError(`createImage: layer operation selection must be an object or null.`);
        }

        const { type: type } = selection;

        if (!["rectangle", "lasso"].includes(type)) {
            throw new TypeError(`createImage: layer operation selection type must be 'rectangle' or 'lasso'.`);
        }

        if (type === "rectangle") {
            const { x: x, y: y, width: width, height: height } = selection;

            if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                throw new TypeError(`createImage: layer operation selection coordinates must be finite numbers.`);
            }

            if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
                throw new TypeError(`createImage: layer operation selection dimensions must be positive numbers.`);
            }
        } else {
            const { points: points } = selection;

            if (!Array.isArray(points) || !points.length) {
                throw new TypeError(`createImage: layer operation selection points must be a non-empty array.`);
            }

            for (const point of points) {
                if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                    throw new TypeError(`createImage: layer operation selection points must contain finite coordinates.`);
                }
            }
        }
    }

    // endregion

    // region --- Crop Controls ----------------------------------------------------------------------------------------
    let crop: ImageCrop | null = null;

    function setCrop(value: ImageCrop) {
        if (destroyed) return false;

        if (!value || typeof value !== "object" || Array.isArray(value)) {
            throw new TypeError(`createImage: crop must be an object.`);
        }

        const { x: x, y: y, width: width, height: height } = value;

        if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
            throw new TypeError(`createImage: crop coordinates must be finite numbers.`);
        }

        if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
            throw new TypeError(`createImage: crop dimensions must be positive numbers.`);
        }

        const next = {
            x: x,
            y: y,
            width: width,
            height: height,
        };

        if (isCropEqual(next, crop)) return true;

        saveHistory();

        crop = next;

        setDocumentChanged();
        notify();

        return true;
    }

    function clearCrop() {
        if (destroyed) return false;
        if (!crop) return false;

        saveHistory();

        crop = null;

        setDocumentChanged();
        notify();

        return true;
    }

    function getCropState(crop: ImageCrop | null): ImageCrop | null {
        if (!crop) return null;

        return {
            x: crop.x,
            y: crop.y,
            width: crop.width,
            height: crop.height,
        };
    }

    function isCropEqual(crop: ImageCrop | null, previous: ImageCrop | null): boolean {
        if (!crop || !previous) return crop === previous;

        return crop.x === previous.x && crop.y === previous.y && crop.width === previous.width && crop.height === previous.height;
    }

    // endregion

    // region --- Straighten Controls ----------------------------------------------------------------------------------
    let straighten = 0;

    function setStraighten(degrees: number) {
        if (destroyed) return false;

        if (typeof degrees !== "number" || !Number.isFinite(degrees)) {
            throw new TypeError(`createImage: straighten must be a finite number of degrees.`);
        }

        if (straighten === degrees) return true;

        saveHistory();

        straighten = degrees;

        setDocumentChanged();
        notify();

        return true;
    }

    function resetStraighten() {
        if (destroyed) return false;
        if (straighten === 0) return false;

        saveHistory();

        straighten = 0;

        setDocumentChanged();
        notify();

        return true;
    }

    // endregion

    // region --- History Controls -------------------------------------------------------------------------------------
    const undoStack: ImageTypes.DocumentState[] = [];
    const redoStack: ImageTypes.DocumentState[] = [];
    let transactionState: ImageTypes.DocumentState | null = null;

    function resolveSourceReference(reference: string | null | undefined, source: unknown) {
        if (reference !== undefined) return reference;

        return typeof source === "string" ? source : null;
    }

    function getDocumentState(copyOperations: boolean = false): ImageTypes.DocumentState {
        function getOperations<T>(operations: T[], copy: (operation: T) => T): T[] {
            return copyOperations ? operations.map(copy) : operations;
        }


        // Internal snapshots share immutable operations; serialization receives independent copies.
        return {
            canvasWidth: getCanvasWidth(),
            canvasHeight: getCanvasHeight(),
            canvasBackground: getCanvasBackground(),
            layers: layers.map(function (layer) {
                return {
                    id: layer.id,
                    source: layer.source,
                    sourceReference: layer.sourceReference,
                    name: layer.name,
                    visible: layer.visible,
                    opacity: layer.opacity,
                    transform: {
                        x: layer.transform.x,
                        y: layer.transform.y,
                        scaleX: layer.transform.scaleX,
                        scaleY: layer.transform.scaleY,
                        rotation: layer.transform.rotation,
                        flipX: layer.transform.flipX,
                        flipY: layer.transform.flipY,
                        perspective: getLayerPerspectiveState(layer.transform.perspective),
                    },
                    mask: layer.mask
                        ? {
                                enabled: layer.mask.enabled,
                                operations: getOperations(layer.mask.operations, getLayerMaskOperationState),
                                operationIndex: layer.mask.operationIndex,
                            }
                        : null,
                    adjustments: layer.adjustments ? getLayerAdjustmentsState(layer.adjustments) : null,
                    liquify: layer.liquify
                        ? {
                                enabled: layer.liquify.enabled,
                                operations: getOperations(layer.liquify.operations, getLayerLiquifyOperationState),
                                historyIndex: layer.liquify.historyIndex,
                            }
                        : null,
                    paint: layer.paint
                        ? {
                                enabled: layer.paint.enabled,
                                operations: getOperations(layer.paint.operations, getLayerPaintOperationState),
                                historyIndex: layer.paint.historyIndex,
                            }
                        : null,
                    retouch: layer.retouch
                        ? {
                                enabled: layer.retouch.enabled,
                                operations: getOperations(layer.retouch.operations, getLayerRetouchOperationState),
                                historyIndex: layer.retouch.historyIndex,
                            }
                        : null,
                };
            }),
            selection: getSelectionState(selection),
            crop: getCropState(crop),
            straighten: straighten,
        };
    }

    function applyDocumentState(state: ImageTypes.DocumentState) {
        const changed = !isDocumentStateEqual(state, true);

        const canvasSizeChanged = configValues.canvasWidth !== state.canvasWidth || configValues.canvasHeight !== state.canvasHeight;

        configValues.canvasWidth = state.canvasWidth;
        configValues.canvasHeight = state.canvasHeight;
        configValues.canvasBackgroundColor = state.canvasBackground;
        selection = getSelectionState(state.selection);
        crop = getCropState(state.crop);
        straighten = state.straighten;

        for (const layer of layers) {
            if (!state.layers.some(function (next) {
                return next.id === layer.id && next.source === layer.source;
            })) {
                clearLayerProxy(layer.id);
            }
        }

        layers.length = 0;

        state.layers.forEach(function (layer) {
            layers.push({
                id: layer.id,
                source: layer.source,
                sourceReference: layer.sourceReference,
                name: layer.name,
                visible: layer.visible,
                opacity: layer.opacity,
                transform: {
                    x: layer.transform.x,
                    y: layer.transform.y,
                    scaleX: layer.transform.scaleX,
                    scaleY: layer.transform.scaleY,
                    rotation: layer.transform.rotation,
                    flipX: layer.transform.flipX,
                    flipY: layer.transform.flipY,
                    perspective: getLayerPerspectiveState(layer.transform.perspective),
                },
                mask: layer.mask
                    ? {
                            enabled: layer.mask.enabled,
                            operations: layer.mask.operations,
                            operationIndex: layer.mask.operationIndex,
                        }
                    : null,
                adjustments: layer.adjustments ? getLayerAdjustmentsState(layer.adjustments) : null,
                liquify: layer.liquify
                    ? {
                            enabled: layer.liquify.enabled,
                            operations: layer.liquify.operations,
                            historyIndex: layer.liquify.historyIndex,
                        }
                    : null,
                paint: layer.paint
                    ? {
                            enabled: layer.paint.enabled,
                            operations: layer.paint.operations,
                            historyIndex: layer.paint.historyIndex,
                        }
                    : null,
                retouch: layer.retouch
                    ? {
                            enabled: layer.retouch.enabled,
                            operations: layer.retouch.operations,
                            historyIndex: layer.retouch.historyIndex,
                        }
                    : null,
            });
        });

        if (canvasSizeChanged) applyFitIfFitted();
        if (changed) setDocumentChanged();

        return changed;
    }

    function isDocumentStateEqual(state: ImageTypes.DocumentState, activeOnly: boolean = false) {
        if (configValues.canvasWidth !== state.canvasWidth || configValues.canvasHeight !== state.canvasHeight || configValues.canvasBackgroundColor !== state.canvasBackground || layers.length !== state.layers.length || !isSelectionEqual(selection, state.selection) || !isCropEqual(crop, state.crop) || straighten !== state.straighten) {
            return false;
        }

        return layers.every(function (layer, index) {
            const previous = state.layers[index];

            return layer.id === previous.id && layer.source === previous.source && layer.sourceReference === previous.sourceReference && layer.name === previous.name && layer.visible === previous.visible && layer.opacity === previous.opacity && isLayerTransformEqual(layer.transform, previous.transform) && isLayerMaskEqual(layer.mask, previous.mask, activeOnly) && isLayerAdjustmentsEqual(layer.adjustments, previous.adjustments) && isLayerLiquifyEqual(layer.liquify, previous.liquify, activeOnly) && isLayerPaintEqual(layer.paint, previous.paint, activeOnly) && isLayerRetouchEqual(layer.retouch, previous.retouch, activeOnly);
        });
    }

    function saveHistory() {
        if (transactionState) return;

        undoStack.push(getDocumentState());

        redoStack.length = 0;
    }

    function applyPreviousDocumentState() {
        if (destroyed) return false;
        if (!hasPreviousDocumentState()) return false;

        const couldUndo = hasPreviousDocumentState();
        const couldRedo = hasNextDocumentState();

        redoStack.push(getDocumentState());

        const changed = applyDocumentState(((undoStack.pop()) as ImageTypes.DocumentState));

        if (changed || couldUndo !== hasPreviousDocumentState() || couldRedo !== hasNextDocumentState()) {
            notify();
        }

        return true;
    }

    function applyNextDocumentState() {
        if (destroyed) return false;
        if (!hasNextDocumentState()) return false;

        const couldUndo = hasPreviousDocumentState();
        const couldRedo = hasNextDocumentState();

        undoStack.push(getDocumentState());

        const changed = applyDocumentState(((redoStack.pop()) as ImageTypes.DocumentState));

        if (changed || couldUndo !== hasPreviousDocumentState() || couldRedo !== hasNextDocumentState()) {
            notify();
        }

        return true;
    }

    function hasPreviousDocumentState() {
        return !destroyed && !transactionState && undoStack.length > 0;
    }

    function hasNextDocumentState() {
        return !destroyed && !transactionState && redoStack.length > 0;
    }

    function startTransaction() {
        if (destroyed) return false;
        if (transactionState) return false;

        const changed = hasPreviousDocumentState() || hasNextDocumentState();

        transactionState = getDocumentState();
        if (changed) notify();

        return true;
    }

    function applyTransaction() {
        if (destroyed) return false;
        if (!transactionState) return false;

        const state = transactionState;

        transactionState = null;

        if (!isDocumentStateEqual(state)) {
            undoStack.push(state);

            redoStack.length = 0;
        }

        if (hasPreviousDocumentState() || hasNextDocumentState()) {
            notify();
        }

        configuration.sync();

        return true;
    }

    function revokeTransaction() {
        if (destroyed) return false;
        if (!transactionState) return false;

        const state = transactionState;

        transactionState = null;
        const changed = applyDocumentState(state);

        if (changed || hasPreviousDocumentState() || hasNextDocumentState()) {
            notify();
        }

        configuration.sync();

        return true;
    }

    // endregion

    // region --- Persistence ------------------------------------------------------------------------------------------
    function getSerializedDocument() {
        const state = getDocumentState(true);

        const serializedLayers = state.layers.map(function (layer) {
            const { sourceReference: sourceReference, ...serializedLayer } = layer;

            if (typeof sourceReference !== "string") {
                throw new TypeError(`createImage: layer source reference must be a string to serialize the document.`);
            }

            return {
                mask: serializedLayer.mask,
                liquify: serializedLayer.liquify,
                paint: serializedLayer.paint,
                retouch: serializedLayer.retouch,
                id: serializedLayer.id,
                opacity: serializedLayer.opacity,
                visible: serializedLayer.visible,
                name: serializedLayer.name,
                transform: serializedLayer.transform,
                adjustments: serializedLayer.adjustments,
                source: sourceReference,
            };
        });

        return {
            selection: state.selection,
            canvasWidth: state.canvasWidth,
            canvasHeight: state.canvasHeight,
            canvasBackground: state.canvasBackground,
            crop: state.crop,
            straighten: state.straighten,
            layers: serializedLayers,
        };
    }

    function load(serialized: ImageSerializedDocument) {
        if (destroyed) return false;

        if (!serialized || typeof serialized !== "object" || Array.isArray(serialized)) {
            throw new TypeError(`createImage: serialized document must be an object.`);
        }

        const { canvasWidth: canvasWidth, canvasHeight: canvasHeight, canvasBackground: canvasBackground, layers: layers, selection: selection, crop: crop, straighten: straighten = 0 } = serialized;

        if (typeof canvasWidth !== "number" || !Number.isFinite(canvasWidth) || canvasWidth < 0 || typeof canvasHeight !== "number" || !Number.isFinite(canvasHeight) || canvasHeight < 0 || (canvasWidth === 0) !== (canvasHeight === 0)) {
            throw new TypeError(`createImage: serialized canvas dimensions must be positive numbers or both zero.`);
        }

        if (typeof canvasBackground !== "string") {
            throw new TypeError(`createImage: canvas background must be a string.`);
        }

        if (!Array.isArray(layers)) {
            throw new TypeError(`createImage: serialized layers must be an array.`);
        }

        if (typeof straighten !== "number" || !Number.isFinite(straighten)) {
            throw new TypeError(`createImage: straighten must be a finite number of degrees.`);
        }

        const next: ImageTypes.DocumentState = {
            canvasWidth: canvasWidth,
            canvasHeight: canvasHeight,
            canvasBackground: canvasBackground,
            layers: [],
            selection: null,
            crop: null,
            straighten: straighten,
        };
        const ids = new Set();

        for (const layer of layers) {
            if (!layer || typeof layer !== "object" || Array.isArray(layer)) {
                throw new TypeError(`createImage: layer must be an object.`);
            }

            const { id: id, source: source, name: name, visible: visible, opacity: opacity, transform: transform, mask: mask, adjustments: adjustments, liquify: liquify, paint: paint, retouch: retouch } = layer;

            if (typeof id !== "string" || !id.length || ids.has(id)) {
                throw new TypeError(`createImage: serialized layer IDs must be unique non-empty strings.`);
            }

            ids.add(id);

            if (typeof source !== "string") {
                throw new TypeError(`createImage: serialized layer source must be a string.`);
            }

            if (typeof name !== "string") {
                throw new TypeError(`createImage: layer name must be a string.`);
            }

            if (typeof visible !== "boolean") {
                throw new TypeError(`createImage: layer visibility must be a boolean.`);
            }

            if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                throw new TypeError(`createImage: layer opacity must be a number between 0 and 1.`);
            }

            if (!transform || typeof transform !== "object" || Array.isArray(transform)) {
                throw new TypeError(`createImage: layer transform must be an object.`);
            }

            for (const key of Reflect.ownKeys(transform)) {
                if (typeof key !== "string" || !["x", "y", "scaleX", "scaleY", "rotation", "flipX", "flipY", "perspective"].includes(key)) {
                    throw new TypeError(`createImage: layer transform contains an unknown property.`);
                }
            }

            const { x: x, y: y, scaleX: scaleX, scaleY: scaleY, rotation: rotation, flipX: flipX, flipY: flipY, perspective: perspective = null } = transform;

            if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                throw new TypeError(`createImage: layer coordinates must be finite numbers.`);
            }

            if (typeof scaleX !== "number" || !Number.isFinite(scaleX) || scaleX <= 0 || typeof scaleY !== "number" || !Number.isFinite(scaleY) || scaleY <= 0) {
                throw new TypeError(`createImage: layer scales must be positive numbers.`);
            }

            if (typeof rotation !== "number" || !Number.isFinite(rotation)) {
                throw new TypeError(`createImage: layer viewport.rotation.value must be a finite number of degrees.`);
            }

            if (typeof flipX !== "boolean" || typeof flipY !== "boolean") {
                throw new TypeError(`createImage: layer flips must be booleans.`);
            }

            if (perspective !== null) {
                if (!perspective || typeof perspective !== "object" || Array.isArray(perspective)) {
                    throw new TypeError(`createImage: layer perspective must be an object or null.`);
                }

                for (const name of ((["topLeft", "topRight", "bottomRight", "bottomLeft"]) as const)) {
                    const point = perspective[name];

                    if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                        throw new TypeError(`createImage: layer perspective corners must contain finite coordinates.`);
                    }
                }
            }

            if (mask !== null) {
                if (!mask || typeof mask !== "object" || Array.isArray(mask)) {
                    throw new TypeError(`createImage: layer mask must be an object or null.`);
                }

                if (typeof mask.enabled !== "boolean") {
                    throw new TypeError(`createImage: layer mask enabled must be a boolean.`);
                }

                if (!Array.isArray(mask.operations)) {
                    throw new TypeError(`createImage: layer mask operations must be an array.`);
                }

                if (!Number.isInteger(mask.operationIndex) || mask.operationIndex < 0 || mask.operationIndex > mask.operations.length) {
                    throw new TypeError(`createImage: layer mask operation index must be an integer within its history.`);
                }

                for (const operation of mask.operations) {
                    if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
                        throw new TypeError(`createImage: layer mask operation must be an object.`);
                    }

                    validateOperationSelection(operation.selection);

                    const { type: type, points: points, size: size, hardness: hardness, opacity: opacity } = operation;

                    if (!["erase", "restore"].includes(type)) {
                        throw new TypeError(`createImage: layer mask operation type must be 'erase' or 'restore'.`);
                    }

                    if (!Array.isArray(points) || !points.length) {
                        throw new TypeError(`createImage: layer mask operation points must be a non-empty array.`);
                    }

                    for (const point of points) {
                        if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                            throw new TypeError(`createImage: layer mask operation points must contain finite coordinates.`);
                        }
                    }

                    if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                        throw new TypeError(`createImage: layer mask operation size must be a positive number.`);
                    }

                    if (typeof hardness !== "number" || !Number.isFinite(hardness) || hardness < 0 || hardness > 1) {
                        throw new TypeError(`createImage: layer mask operation hardness must be a number between 0 and 1.`);
                    }

                    if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                        throw new TypeError(`createImage: layer mask operation opacity must be a number between 0 and 1.`);
                    }
                }
            }

            if (adjustments !== null) {
                if (!adjustments || typeof adjustments !== "object" || Array.isArray(adjustments)) {
                    throw new TypeError(`createImage: layer adjustments must be an object or null.`);
                }

                if (typeof adjustments.enabled !== "boolean") {
                    throw new TypeError(`createImage: layer adjustments enabled must be a boolean.`);
                }

                const { values: values } = adjustments;

                if (!values || typeof values !== "object" || Array.isArray(values)) {
                    throw new TypeError(`createImage: layer adjustment values must be an object.`);
                }

                const names = (["exposure", "brightness", "contrast", "highlights", "shadows", "temperature", "tint", "saturation", "vibrance", "clarity", "sharpness"]) as const;

                for (const name of Reflect.ownKeys(values)) {
                    if (!names.some(function (key) { return key === name; })) {
                        throw new TypeError(`createImage: layer adjustment name is not supported.`);
                    }
                }

                for (const name of names) {
                    if (typeof values[name] !== "number" || !Number.isFinite(values[name])) {
                        throw new TypeError(`createImage: layer adjustment value must be a finite number.`);
                    }
                }
            }

            if (liquify !== null) {
                if (!liquify || typeof liquify !== "object" || Array.isArray(liquify)) {
                    throw new TypeError(`createImage: layer liquify must be an object or null.`);
                }

                if (typeof liquify.enabled !== "boolean") {
                    throw new TypeError(`createImage: layer liquify enabled must be a boolean.`);
                }

                if (!Array.isArray(liquify.operations)) {
                    throw new TypeError(`createImage: layer liquify operations must be an array.`);
                }

                if (!Number.isInteger(liquify.historyIndex) || liquify.historyIndex < 0 || liquify.historyIndex > liquify.operations.length) {
                    throw new TypeError(`createImage: layer liquify history index must be an integer within its history.`);
                }

                for (const operation of liquify.operations) {
                    if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
                        throw new TypeError(`createImage: layer liquify operation must be an object.`);
                    }

                    validateOperationSelection(operation.selection);

                    const { type: type, points: points, size: size, strength: strength, density: density, rate: rate } = operation;

                    if (!["push", "restore", "shrink", "bloat", "twirl"].includes(type)) {
                        throw new TypeError(`createImage: layer liquify operation type must be 'push', 'restore', 'shrink', 'bloat', or 'twirl'.`);
                    }

                    if (!Array.isArray(points) || !points.length) {
                        throw new TypeError(`createImage: layer liquify operation points must be a non-empty array.`);
                    }

                    for (const point of points) {
                        if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                            throw new TypeError(`createImage: layer liquify operation points must contain finite coordinates.`);
                        }
                    }

                    if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                        throw new TypeError(`createImage: layer liquify operation size must be a positive number.`);
                    }

                    if (typeof strength !== "number" || !Number.isFinite(strength)) {
                        throw new TypeError(`createImage: layer liquify operation strength must be a finite number.`);
                    }

                    if (typeof density !== "number" || !Number.isFinite(density)) {
                        throw new TypeError(`createImage: layer liquify operation density must be a finite number.`);
                    }

                    if (typeof rate !== "number" || !Number.isFinite(rate)) {
                        throw new TypeError(`createImage: layer liquify operation rate must be a finite number.`);
                    }
                }
            }

            if (paint !== null) {
                if (!paint || typeof paint !== "object" || Array.isArray(paint)) {
                    throw new TypeError(`createImage: layer paint must be an object or null.`);
                }

                if (typeof paint.enabled !== "boolean") {
                    throw new TypeError(`createImage: layer paint enabled must be a boolean.`);
                }

                if (!Array.isArray(paint.operations)) {
                    throw new TypeError(`createImage: layer paint operations must be an array.`);
                }

                if (!Number.isInteger(paint.historyIndex) || paint.historyIndex < 0 || paint.historyIndex > paint.operations.length) {
                    throw new TypeError(`createImage: layer paint history index must be an integer within its history.`);
                }

                for (const operation of paint.operations) {
                    if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
                        throw new TypeError(`createImage: layer paint operation must be an object.`);
                    }

                    validateOperationSelection(operation.selection);

                    const { type: type } = operation;

                    if (!["brush", "pencil", "fill", "gradient"].includes(type)) {
                        throw new TypeError(`createImage: layer paint operation type must be 'brush', 'pencil', 'fill', or 'gradient'.`);
                    }

                    if (type === "brush") {
                        const { points: points, size: size, hardness: hardness, opacity: opacity, color: color } = operation;

                        if (!Array.isArray(points) || !points.length) {
                            throw new TypeError(`createImage: layer paint operation points must be a non-empty array.`);
                        }

                        for (const point of points) {
                            if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                                throw new TypeError(`createImage: layer paint operation points must contain finite coordinates.`);
                            }
                        }

                        if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                            throw new TypeError(`createImage: layer paint operation size must be a positive number.`);
                        }

                        if (typeof hardness !== "number" || !Number.isFinite(hardness) || hardness < 0 || hardness > 1) {
                            throw new TypeError(`createImage: layer paint operation hardness must be a number between 0 and 1.`);
                        }

                        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                            throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
                        }

                        if (typeof color !== "string") {
                            throw new TypeError(`createImage: layer paint operation color must be a string.`);
                        }
                    } else if (type === "pencil") {
                        const { points: points, size: size, opacity: opacity, color: color } = operation;

                        if (!Array.isArray(points) || !points.length) {
                            throw new TypeError(`createImage: layer paint operation points must be a non-empty array.`);
                        }

                        for (const point of points) {
                            if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                                throw new TypeError(`createImage: layer paint operation points must contain finite coordinates.`);
                            }
                        }

                        if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                            throw new TypeError(`createImage: layer paint operation size must be a positive number.`);
                        }

                        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                            throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
                        }

                        if (typeof color !== "string") {
                            throw new TypeError(`createImage: layer paint operation color must be a string.`);
                        }
                    } else if (type === "fill") {
                        const { x: x, y: y, color: color, opacity: opacity, tolerance: tolerance } = operation;

                        if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                            throw new TypeError(`createImage: layer paint fill coordinates must be finite numbers.`);
                        }

                        if (typeof color !== "string") {
                            throw new TypeError(`createImage: layer paint operation color must be a string.`);
                        }

                        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                            throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
                        }

                        if (typeof tolerance !== "number" || !Number.isFinite(tolerance) || tolerance < 0 || tolerance > 1) {
                            throw new TypeError(`createImage: layer paint fill tolerance must be a number between 0 and 1.`);
                        }
                    } else {
                        const { startX: startX, startY: startY, endX: endX, endY: endY, startColor: startColor, endColor: endColor, opacity: opacity } = operation;

                        if (typeof startX !== "number" || !Number.isFinite(startX) || typeof startY !== "number" || !Number.isFinite(startY) || typeof endX !== "number" || !Number.isFinite(endX) || typeof endY !== "number" || !Number.isFinite(endY)) {
                            throw new TypeError(`createImage: layer paint gradient coordinates must be finite numbers.`);
                        }

                        if (startX === endX && startY === endY) {
                            throw new TypeError(`createImage: layer paint gradient start and end positions must be different.`);
                        }

                        if (typeof startColor !== "string" || typeof endColor !== "string") {
                            throw new TypeError(`createImage: layer paint gradient colors must be strings.`);
                        }

                        if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                            throw new TypeError(`createImage: layer paint operation opacity must be a number between 0 and 1.`);
                        }
                    }
                }
            }

            if (retouch !== null) {
                if (!retouch || typeof retouch !== "object" || Array.isArray(retouch)) {
                    throw new TypeError(`createImage: layer retouch must be an object or null.`);
                }

                if (typeof retouch.enabled !== "boolean") {
                    throw new TypeError(`createImage: layer retouch enabled must be a boolean.`);
                }

                if (!Array.isArray(retouch.operations)) {
                    throw new TypeError(`createImage: layer retouch operations must be an array.`);
                }

                if (!Number.isInteger(retouch.historyIndex) || retouch.historyIndex < 0 || retouch.historyIndex > retouch.operations.length) {
                    throw new TypeError(`createImage: layer retouch history index must be an integer within its history.`);
                }

                for (const operation of retouch.operations) {
                    if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
                        throw new TypeError(`createImage: layer retouch operation must be an object.`);
                    }

                    validateOperationSelection(operation.selection);

                    const { type: type, sourceX: sourceX, sourceY: sourceY, points: points, size: size, hardness: hardness, opacity: opacity } = operation;

                    if (!["clone", "heal"].includes(type)) {
                        throw new TypeError(`createImage: layer retouch operation type must be 'clone' or 'heal'.`);
                    }

                    if (typeof sourceX !== "number" || !Number.isFinite(sourceX) || typeof sourceY !== "number" || !Number.isFinite(sourceY)) {
                        throw new TypeError(`createImage: layer retouch source coordinates must be finite numbers.`);
                    }

                    if (!Array.isArray(points) || !points.length) {
                        throw new TypeError(`createImage: layer retouch operation points must be a non-empty array.`);
                    }

                    for (const point of points) {
                        if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                            throw new TypeError(`createImage: layer retouch operation points must contain finite coordinates.`);
                        }
                    }

                    if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
                        throw new TypeError(`createImage: layer retouch operation size must be a positive number.`);
                    }

                    if (typeof hardness !== "number" || !Number.isFinite(hardness) || hardness < 0 || hardness > 1) {
                        throw new TypeError(`createImage: layer retouch operation hardness must be a number between 0 and 1.`);
                    }

                    if (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
                        throw new TypeError(`createImage: layer retouch operation opacity must be a number between 0 and 1.`);
                    }
                }
            }

            next.layers.push({
                id: id,
                source: source,
                sourceReference: source,
                name: name,
                visible: visible,
                opacity: opacity,
                transform: {
                    x: x,
                    y: y,
                    scaleX: scaleX,
                    scaleY: scaleY,
                    rotation: rotation < 0 || rotation >= 360 ? ((rotation % 360) + 360) % 360 : rotation,
                    flipX: flipX,
                    flipY: flipY,
                    perspective: getLayerPerspectiveState(perspective),
                },
                mask: mask
                    ? {
                            enabled: mask.enabled,
                            operations: mask.operations.map(function (operation) {
                                return getLayerMaskOperationState(operation);
                            }),
                            operationIndex: mask.operationIndex,
                        }
                    : null,
                adjustments: adjustments ? getLayerAdjustmentsState(adjustments) : null,
                liquify: liquify
                    ? {
                            enabled: liquify.enabled,
                            operations: liquify.operations.map(function (operation) {
                                return getLayerLiquifyOperationState(operation);
                            }),
                            historyIndex: liquify.historyIndex,
                        }
                    : null,
                paint: paint
                    ? {
                            enabled: paint.enabled,
                            operations: paint.operations.map(function (operation) {
                                return getLayerPaintOperationState(operation);
                            }),
                            historyIndex: paint.historyIndex,
                        }
                    : null,
                retouch: retouch
                    ? {
                            enabled: retouch.enabled,
                            operations: retouch.operations.map(function (operation) {
                                return getLayerRetouchOperationState(operation);
                            }),
                            historyIndex: retouch.historyIndex,
                        }
                    : null,
            });
        }

        if (selection !== null) {
            if (!selection || typeof selection !== "object" || Array.isArray(selection)) {
                throw new TypeError(`createImage: selection must be an object or null.`);
            }

            const { type: type } = selection;

            if (!["rectangle", "lasso"].includes(type)) {
                throw new TypeError(`createImage: selection type must be 'rectangle' or 'lasso'.`);
            }

            if (type === "rectangle") {
                const { x: x, y: y, width: width, height: height } = selection;

                if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                    throw new TypeError(`createImage: selection coordinates must be finite numbers.`);
                }

                if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
                    throw new TypeError(`createImage: selection dimensions must be positive numbers.`);
                }
            } else {
                const { points: points } = selection;

                if (!Array.isArray(points) || !points.length) {
                    throw new TypeError(`createImage: selection points must be a non-empty array.`);
                }

                for (const point of points) {
                    if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || !Number.isFinite(point.x) || typeof point.y !== "number" || !Number.isFinite(point.y)) {
                        throw new TypeError(`createImage: selection points must contain finite coordinates.`);
                    }
                }
            }

            next.selection = getSelectionState(selection);
        }

        if (crop !== null) {
            if (!crop || typeof crop !== "object" || Array.isArray(crop)) {
                throw new TypeError(`createImage: crop must be an object or null.`);
            }

            const { x: x, y: y, width: width, height: height } = crop;

            if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
                throw new TypeError(`createImage: crop coordinates must be finite numbers.`);
            }

            if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
                throw new TypeError(`createImage: crop dimensions must be positive numbers.`);
            }

            next.crop = getCropState(crop);
        }

        const couldUndo = hasPreviousDocumentState();
        const couldRedo = hasNextDocumentState();
        const changed = applyDocumentState(next);

        undoStack.length = 0;
        redoStack.length = 0;
        transactionState = null;
        if (changed || couldUndo || couldRedo) notify();

        return true;
    }

    // endregion

    // region --- Rendering --------------------------------------------------------------------------------------------
    const layerProxies: Map<string, ImageTypes.LayerProxy> = new Map();
    let documentRenderCanvas: HTMLCanvasElement | null = null;
    let layerPerspectiveCanvas: HTMLCanvasElement | null = null;
    let layerAdjustmentsCanvas: HTMLCanvasElement | null = null;
    let layerLiquifyCanvas: HTMLCanvasElement | null = null;
    let layerLiquifySourceCanvas: HTMLCanvasElement | null = null;
    let layerRetouchCanvas: HTMLCanvasElement | null = null;
    let layerRetouchStrokeCanvas: HTMLCanvasElement | null = null;
    let layerPaintCanvas: HTMLCanvasElement | null = null;
    let layerPaintStrokeCanvas: HTMLCanvasElement | null = null;
    let layerRenderCanvas: HTMLCanvasElement | null = null;
    let layerMaskCanvas: HTMLCanvasElement | null = null;
    let layerMaskStrokeCanvas: HTMLCanvasElement | null = null;

    function applyRender(target: HTMLCanvasElement) {
        if (destroyed) return false;

        return applyDocumentRender(target, 1);
    }

    function applyPreviewRender(target: HTMLCanvasElement, maxWidth: number, maxHeight: number) {
        if (destroyed) return false;

        if (typeof maxWidth !== "number" || !Number.isFinite(maxWidth) || maxWidth < 1 || typeof maxHeight !== "number" || !Number.isFinite(maxHeight) || maxHeight < 1) {
            throw new TypeError(`createImage: preview dimensions must be finite numbers of at least 1 pixel.`);
        }

        const width = getRasterDimension(crop?.width ?? getCanvasWidth());
        const height = getRasterDimension(crop?.height ?? getCanvasHeight());
        const outputScale = Math.min(1, Math.floor(maxWidth) / width, Math.floor(maxHeight) / height);

        return applyDocumentRender(target, outputScale, true, true);
    }

    async function createExport(options: ImageExportOptions | undefined = {}) {
        if (destroyed) {
            throw new Error(`createImage: the image has been destroyed.`);
        }

        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createImage: export options must be an object.`);
        }

        const { type: type = "image/png", quality: quality = 0.92 } = options;

        if (!["image/png", "image/jpeg", "image/webp"].includes(type)) {
            throw new TypeError(`createImage: export type must be 'image/png', 'image/jpeg', or 'image/webp'.`);
        }

        if (typeof quality !== "number" || !Number.isFinite(quality) || quality < 0 || quality > 1) {
            throw new TypeError(`createImage: export quality must be a number between 0 and 1.`);
        }

        try {
            const target = ownerDocument.createElement("canvas");

            if (!applyRender(target)) {
                throw new Error(`createImage: the image could not be rendered for export.`);
            }

            const blob = await new Promise(function (resolve: (value: Blob) => void, reject) {
                target.toBlob(
                    function (blob) {
                        if (!blob || blob.type !== type) {
                            reject(new Error(`createImage: the image could not be encoded as the requested type.`));

                            return;
                        }

                        resolve(blob);
                    },
                    type,
                    type === "image/png" ? undefined : quality,
                );
            });

            if (destroyed) {
                throw new Error(`createImage: the image has been destroyed.`);
            }

            return blob;
        } catch (error) {
            if (!destroyed) {
                reportError("image-export-failed", "The image could not be exported.", error);
            }

            throw error;
        }
    }

    function getColorAt(x: number, y: number) {
        if (destroyed) return false;

        if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
            throw new TypeError(`createImage: canvas coordinates must be finite numbers.`);
        }

        if (x < 0 || y < 0 || x >= getCanvasWidth() || y >= getCanvasHeight()) {
            return null;
        }

        const radians = getStraightenRadians();

        if (!radians && crop && (x < crop.x || y < crop.y || x >= crop.x + crop.width || y >= crop.y + crop.height)) {
            return null;
        }

        let sampleX = x;
        let sampleY = y;

        if (radians) {
            const centerX = getCanvasWidth() / 2;
            const centerY = getCanvasHeight() / 2;
            const cos = Math.cos(radians);
            const sin = Math.sin(radians);

            sampleX = centerX + (x - centerX) * cos - (y - centerY) * sin;
            sampleY = centerY + (x - centerX) * sin + (y - centerY) * cos;
        }

        sampleX = Math.floor(sampleX - (crop ? crop.x : 0));
        sampleY = Math.floor(sampleY - (crop ? crop.y : 0));

        if (sampleX < 0 || sampleY < 0 || sampleX >= getRasterDimension(crop?.width ?? getCanvasWidth()) || sampleY >= getRasterDimension(crop?.height ?? getCanvasHeight())) {
            return null;
        }

        try {
            const target = ownerDocument.createElement("canvas");

            if (!applyRender(target)) return false;

            const context = target.getContext("2d");

            if (!context) return false;

            const data = context.getImageData(sampleX, sampleY, 1, 1).data;

            return {
                r: data[0],
                g: data[1],
                b: data[2],
                a: data[3],
                hex: "#" + data[0]
                    .toString(16)
                    .padStart(2, "0") + data[1]
                    .toString(16)
                    .padStart(2, "0") + data[2]
                    .toString(16)
                    .padStart(2, "0"),
            };
        } catch {
            return false;
        }
    }

    function getStraightenRadians() {
        return (straighten % 360) * Math.PI / 180;
    }

    function getRasterDimension(value: number) {

        // Positive logical dimensions always need at least one backing pixel.
        return value > 0 ? Math.max(1, Math.floor(value)) : 0;
    }

    function applyDocumentRender(target: HTMLCanvasElement, outputScale: number, transformDocument = true, preview = false) {
        const targetDocument = target && target.ownerDocument;

        // Detached documents have no window, but their canvases still carry the correct native prototype.
        const canvasPrototype = targetDocument && (targetDocument.defaultView?.HTMLCanvasElement?.prototype || Object.getPrototypeOf(targetDocument.createElement("canvas")));

        if (!canvasPrototype || !Object.prototype.isPrototypeOf.call(canvasPrototype, target)) {
            throw new TypeError(`createImage: render target must be a <canvas> element.`);
        }

        // History shares source objects, so rendering into one would also alter a future restoration.
        for (const stack of [undoStack, redoStack, transactionState ? [transactionState] : []]) {
            for (const state of stack) {
                if (state.layers.some(function (layer) { return layer.source === target; })) {
                    throw new TypeError(`createImage: render target must not be a layer source retained by history.`);
                }
            }
        }

        for (const layer of layers) {
            if (layer.source === target) {
                throw new TypeError(`createImage: render target must not be a layer source.`);
            }

            if (!layer.visible) continue;

            if (typeof layer.source === "string") {
                return false;
            }

            if ("naturalWidth" in layer.source && (!layer.source.complete || !layer.source.naturalWidth || !layer.source.naturalHeight)) {
                return false;
            }
        }

        try {
            const context = target.getContext("2d");

            if (!context) return false;

            const outputCrop = transformDocument ? crop : null;
            const width = getRasterDimension(outputCrop ? outputCrop.width : getCanvasWidth());
            const height = getRasterDimension(outputCrop ? outputCrop.height : getCanvasHeight());
            const radians = transformDocument ? getStraightenRadians() : 0;

            // Keep even the thin axis of a preview drawable, including intermediate document composition.
            target.width = preview ? Math.max(1, Math.round(width * outputScale)) : width * outputScale;
            target.height = preview ? Math.max(1, Math.round(height * outputScale)) : height * outputScale;
            const outputScaleX = preview && width > 0 ? target.width / width : outputScale;
            const outputScaleY = preview && height > 0 ? target.height / height : outputScale;
            const scaled = outputScaleX !== 1 || outputScaleY !== 1;

            context.clearRect(0, 0, target.width, target.height);

            if (outputCrop || radians || scaled) {
                context.save();
            }

            try {
                if (scaled) {
                    context.scale(outputScaleX, outputScaleY);
                }

                if (outputCrop) {
                    context.translate(-outputCrop.x, -outputCrop.y);
                    context.beginPath();
                    context.rect(0, 0, getCanvasWidth(), getCanvasHeight());
                    context.clip();
                    context.beginPath();
                }

                if (radians) {
                    if (!documentRenderCanvas) {
                        documentRenderCanvas = ownerDocument.createElement("canvas");

                        const canvas = documentRenderCanvas;

                        cleanups.push(function () {
                            canvas.width = 0;
                            canvas.height = 0;
                            documentRenderCanvas = null;
                        });
                    }

                    // Compose before applying the document angle and crop, using preview resolution only for previews.
                    const documentScale = preview ? outputScale : 1;

                    if (!applyDocumentRender(documentRenderCanvas, documentScale, false, preview)) {
                        return false;
                    }

                    context.translate(getCanvasWidth() / 2, getCanvasHeight() / 2);
                    context.rotate(radians);
                    context.translate(-getCanvasWidth() / 2, -getCanvasHeight() / 2);
                    context.drawImage(documentRenderCanvas, 0, 0, getRasterDimension(getCanvasWidth()), getRasterDimension(getCanvasHeight()));

                    return true;
                }

                if (getCanvasBackground() !== "transparent") {
                    context.fillStyle = getCanvasBackground();

                    const fillWidth = outputCrop ? getCanvasWidth() : width;
                    const fillHeight = outputCrop ? getCanvasHeight() : height;

                    context.fillRect(0, 0, fillWidth, fillHeight);
                }

                for (const layer of layers) {
                    if (!layer.visible) continue;

                    const proxy = preview ? getLayerProxy(layer, Math.max(outputScaleX, outputScaleY)) : null;
                    const sourceScaleX = proxy ? proxy.canvas.width / proxy.width : 1;
                    const sourceScaleY = proxy ? proxy.canvas.height / proxy.height : 1;
                    const source = getRenderedLayerSource(layer, proxy);

                    if (!source) return false;

                    const { x: x, y: y, scaleX: scaleX, scaleY: scaleY, rotation: rotation, flipX: flipX, flipY: flipY } = layer.transform;

                    context.save();

                    try {
                        context.globalAlpha = layer.opacity;

                        context.translate(x, y);
                        context.rotate(rotation * Math.PI / 180);

                        const horizontalScale = flipX ? -scaleX : scaleX;
                        const verticalScale = flipY ? -scaleY : scaleY;

                        context.scale(horizontalScale, verticalScale);

                        if (layer.transform.perspective) {
                            if (!applyLayerPerspectiveRender(context, layer, source, sourceScaleX, sourceScaleY)) {
                                return false;
                            }
                        } else if (proxy) {
                            context.drawImage(source, 0, 0, proxy.width, proxy.height);
                        } else {
                            context.drawImage(source, 0, 0);
                        }
                    } finally {
                        context.restore();
                    }
                }
            } finally {
                if (outputCrop || radians || scaled) {
                    context.restore();
                }
            }
        } catch {
            return false;
        }

        return true;
    }

    function getLayerProxy(layer: ImageTypes.LayerState, outputScale: number) {
        const source = layer.source;

        if (typeof source === "string") return null;

        const src = ("currentSrc" in source && typeof source.currentSrc === "string" && source.currentSrc) || ("src" in source && typeof source.src === "string" ? source.src : undefined);
        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        const proxy = layerProxies.get(layer.id);

        if (proxy && (proxy.source !== source || proxy.src !== src || proxy.width !== width || proxy.height !== height)) {
            clearLayerProxy(layer.id);
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        const previewWidth = Math.floor(crop?.width ?? getCanvasWidth()) * outputScale;
        const previewHeight = Math.floor(crop?.height ?? getCanvasHeight()) * outputScale;

        if (width < previewWidth * 2 && height < previewHeight * 2) {
            return null;
        }

        const { scaleX: scaleX, scaleY: scaleY, perspective: perspective } = layer.transform;
        let scale = outputScale * Math.max(scaleX, scaleY);

        if (perspective) {
            const matrix = getLayerPerspectiveTransform(layer);

            if (!matrix) return null;

            const [a, b, c, d, e, f, g, h] = matrix;
            const denominator = Math.min(1, 1 + g * width, 1 + h * height, 1 + g * width + h * height);

            if (denominator <= 0) return null;

            // Bound the warp's local magnification so its most enlarged region retains enough source detail.
            const xx = Math.max(Math.abs(a - g * c), Math.abs(a - g * c + (a * h - g * b) * height)) * scaleX;
            const xy = Math.max(Math.abs(b - h * c), Math.abs(b - h * c + (b * g - h * a) * width)) * scaleX;
            const yx = Math.max(Math.abs(d - g * f), Math.abs(d - g * f + (d * h - g * e) * height)) * scaleY;
            const yy = Math.max(Math.abs(e - h * f), Math.abs(e - h * f + (e * g - h * d) * width)) * scaleY;

            scale = outputScale * Math.sqrt(Math.max(xx + xy, yx + yy) * Math.max(xx + yx, xy + yy)) / (denominator * denominator);
        }

        if (!Number.isFinite(scale) || scale <= 0 || scale > 0.5) {
            return null;
        }

        const proxyWidth = Math.max(1, Math.ceil(width * scale));
        const proxyHeight = Math.max(1, Math.ceil(height * scale));

        if (proxyWidth >= width && proxyHeight >= height) {
            return null;
        }

        const cached = layerProxies.get(layer.id);
        const reusable = cached && cached.canvas.width >= proxyWidth && cached.canvas.height >= proxyHeight;
        const mutable = "getContext" in source && typeof source.getContext === "function";

        if (reusable && !mutable) return cached;

        const canvas = reusable ? cached.canvas : ownerDocument.createElement("canvas");
        const canvasWidth = reusable ? canvas.width : proxyWidth;
        const canvasHeight = reusable ? canvas.height : proxyHeight;

        // Reset reused proxies so erased pixels and previous canvas state cannot survive a refresh.
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        const context = canvas.getContext("2d");

        if (!context) return null;

        try {
            context.drawImage(source, 0, 0, canvasWidth, canvasHeight);
        } catch {
            return null;
        }

        if (reusable) return cached;

        const next = {
            source: source,
            src: src,
            width: width,
            height: height,
            canvas: canvas,
        };

        clearLayerProxy(layer.id);
        layerProxies.set(layer.id, next);

        return next;
    }

    function clearLayerProxy(id: string) {
        const proxy = layerProxies.get(id);

        if (!proxy) return;

        proxy.canvas.width = 0;
        proxy.canvas.height = 0;

        layerProxies.delete(id);
    }

    function applyLayerPerspectiveRender(context: CanvasRenderingContext2D, layer: ImageTypes.LayerState, source: ImageTypes.LayerSource, sourceScaleX = 1, sourceScaleY = 1) {
        const matrix = getLayerPerspectiveTransform(layer, true);

        if (!matrix) return false;

        const transform = context.getTransform();
        const determinant = transform.a * transform.d - transform.b * transform.c;

        if (!Number.isFinite(determinant) || !determinant) {
            return false;
        }

        const { topLeft: topLeft, topRight: topRight, bottomRight: bottomRight, bottomLeft: bottomLeft } = (layer.transform.perspective) as ImageLayerPerspective;
        const corners = [topLeft, topRight, bottomRight, bottomLeft];
        let left = 0;
        let top = 0;
        let right = context.canvas.width;
        let bottom = context.canvas.height;

        // A warp crossing the projective horizon has no finite corner bounds.
        if (corners.every(function (point) {
            return matrix[6] * point.x + matrix[7] * point.y + matrix[8] > 0;
        })) {
            const xs = corners.map(function (point) {
                return transform.a * point.x + transform.c * point.y + transform.e;
            });
            const ys = corners.map(function (point) {
                return transform.b * point.x + transform.d * point.y + transform.f;
            });

            left = Math.max(left, Math.floor(Math.min(xs[0], xs[1], xs[2], xs[3])));
            top = Math.max(top, Math.floor(Math.min(ys[0], ys[1], ys[2], ys[3])));
            right = Math.min(right, Math.ceil(Math.max(xs[0], xs[1], xs[2], xs[3])));
            bottom = Math.min(bottom, Math.ceil(Math.max(ys[0], ys[1], ys[2], ys[3])));
        }

        if (left >= right || top >= bottom) return true;

        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return false;
        }

        const cornerTolerance = Number.EPSILON * 16 * Math.max(1, ...corners.map(function (point) {
            return Math.max(Math.abs(point.x), Math.abs(point.y));
        }));

        // Document resizing can introduce affine corners; keep those on the native drawing path.
        if (Math.abs(bottomRight.x - topRight.x - bottomLeft.x + topLeft.x) <= cornerTolerance && Math.abs(bottomRight.y - topRight.y - bottomLeft.y + topLeft.y) <= cornerTolerance) {
            const sourceWidth = width / sourceScaleX;
            const sourceHeight = height / sourceScaleY;

            context.save();

            try {
                context.transform(
                    (topRight.x - topLeft.x) / sourceWidth,
                    (topRight.y - topLeft.y) / sourceWidth,
                    (bottomLeft.x - topLeft.x) / sourceHeight,
                    (bottomLeft.y - topLeft.y) / sourceHeight,
                    topLeft.x,
                    topLeft.y,
                );
                context.drawImage(source, 0, 0, sourceWidth, sourceHeight);
            } finally {
                context.restore();
            }

            return true;
        }

        if (!layerPerspectiveCanvas) {
            layerPerspectiveCanvas = ownerDocument.createElement("canvas");

            const canvas = layerPerspectiveCanvas;

            cleanups.push(function () {
                canvas.width = 0;
                canvas.height = 0;
                layerPerspectiveCanvas = null;
            });
        }

        layerPerspectiveCanvas.width = width;
        layerPerspectiveCanvas.height = height;

        const layerContext = layerPerspectiveCanvas.getContext("2d");

        if (!layerContext) return false;

        layerContext.drawImage(source, 0, 0);

        const original = layerContext.getImageData(0, 0, width, height);

        layerPerspectiveCanvas.width = right - left;
        layerPerspectiveCanvas.height = bottom - top;

        const result = layerContext.createImageData(right - left, bottom - top);

        // Inverse-map output pixel centers through the same homography as coordinate conversion.
        for (let y = top; y < bottom; y++) {
            for (let x = left; x < right; x++) {
                const px = x + 0.5 - transform.e;
                const py = y + 0.5 - transform.f;
                const point = getLayerPerspectivePoint(matrix, (transform.d * px - transform.c * py) / determinant, (transform.a * py - transform.b * px) / determinant);

                if (!point || point.x < 0 || point.x * sourceScaleX >= width || point.y < 0 || point.y * sourceScaleY >= height) {
                    continue;
                }

                const sourceX = Math.max(0, Math.min(width - 1, point.x * sourceScaleX - 0.5));
                const sourceY = Math.max(0, Math.min(height - 1, point.y * sourceScaleY - 0.5));
                const sampleLeft = Math.floor(sourceX);
                const sampleTop = Math.floor(sourceY);
                const fractionX = sourceX - sampleLeft;
                const fractionY = sourceY - sampleTop;
                let red = 0;
                let green = 0;
                let blue = 0;
                let alpha = 0;

                for (let row = 0; row < 2; row++) {
                    for (let column = 0; column < 2; column++) {
                        const sampleX = sampleLeft + column;
                        const sampleY = sampleTop + row;

                        if (sampleX >= width || sampleY >= height) {
                            continue;
                        }

                        const sample = (sampleY * width + sampleX) * 4;
                        const weightX = column ? fractionX : 1 - fractionX;
                        const weightY = row ? fractionY : 1 - fractionY;
                        const weight = weightX * weightY;
                        const coverage = original.data[sample + 3] * weight;

                        red += original.data[sample] * coverage;
                        green += original.data[sample + 1] * coverage;
                        blue += original.data[sample + 2] * coverage;
                        alpha += coverage;
                    }
                }

                const offset = ((y - top) * result.width + x - left) * 4;

                result.data[offset] = alpha ? red / alpha : 0;
                result.data[offset + 1] = alpha ? green / alpha : 0;
                result.data[offset + 2] = alpha ? blue / alpha : 0;
                result.data[offset + 3] = alpha;
            }
        }

        layerContext.putImageData(result, 0, 0);
        context.save();

        try {
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.drawImage(layerPerspectiveCanvas, left, top);
        } finally {
            context.restore();
        }

        return true;
    }

    function getRenderedLayerSource(layer: ImageTypes.LayerState, proxy: ImageTypes.LayerProxy | null = null): ImageTypes.LayerSource | null {
        let source: ImageTypes.LayerSource | null;

        if (proxy) {
            source = proxy.canvas;
        } else if (typeof layer.source === "string") {
            source = null;
        } else {
            source = layer.source;
        }

        if (!source) return null;

        const scaleX = proxy ? proxy.canvas.width / proxy.width : 1;
        const scaleY = proxy ? proxy.canvas.height / proxy.height : 1;

        if (layer.adjustments && layer.adjustments.enabled) {
            source = applyLayerAdjustmentsRender(layer, source, scaleX, scaleY);
        }

        if (!source) return null;

        if (layer.liquify && layer.liquify.enabled && layer.liquify.historyIndex) {
            source = applyLayerLiquifyRender(layer, source, scaleX, scaleY);
        }

        if (!source) return null;

        if (layer.retouch && layer.retouch.enabled && layer.retouch.historyIndex) {
            source = applyLayerRetouchRender(layer, source, scaleX, scaleY);
        }

        if (!source) return null;

        if (layer.paint && layer.paint.enabled && layer.paint.historyIndex) {
            source = applyLayerPaintRender(layer, source, scaleX, scaleY);
        }

        if (!source) return null;

        if (layer.mask && layer.mask.enabled && layer.mask.operationIndex) {
            source = applyLayerMaskRender(layer, source, scaleX, scaleY);
        }

        return source;
    }

    function applyLayerAdjustmentsRender(layer: ImageTypes.LayerState, source: ImageTypes.LayerSource, scaleX = 1, scaleY = 1) {
        const adjustments = (layer.adjustments) as ImageLayerAdjustments;
        const values = adjustments.values;

        if (!Object
            .keys(values)
            .some(function (name) {
                return values[name as keyof ImageLayerAdjustmentValues] !== 0;
            })) {
            return source;
        }

        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        if (!layerAdjustmentsCanvas) {
            layerAdjustmentsCanvas = ownerDocument.createElement("canvas");

            const canvas = layerAdjustmentsCanvas;

            cleanups.push(function () {
                canvas.width = 0;
                canvas.height = 0;
                layerAdjustmentsCanvas = null;
            });
        }

        layerAdjustmentsCanvas.width = width;
        layerAdjustmentsCanvas.height = height;

        const context = layerAdjustmentsCanvas.getContext("2d");

        if (!context) return null;

        context.drawImage(source, 0, 0);

        const result = context.getImageData(0, 0, width, height);

        // Apply tone and color first, then broad local contrast and fine sharpening.
        applyLayerAdjustmentColors(result.data, values);

        if (values.clarity) {
            applyLayerAdjustmentDetail(result, 8, values.clarity, scaleX, scaleY);
        }

        if (values.sharpness) {
            applyLayerAdjustmentDetail(result, 1, values.sharpness, scaleX, scaleY);
        }

        context.putImageData(result, 0, 0);

        return layerAdjustmentsCanvas;
    }

    function applyLayerAdjustmentColors(data: Uint8ClampedArray, values: ImageLayerAdjustmentValues) {
        if (!values.exposure && !values.brightness && !values.contrast && !values.highlights && !values.shadows && !values.temperature && !values.tint && !values.saturation && !values.vibrance) {
            return;
        }

        // Exposure uses stops in linear light; other controls use normalized amounts without changing stored values.
        const exposure = Math.pow(2, Math.max(-32, Math.min(32, values.exposure)));
        const brightness = Math.max(-1, Math.min(1, values.brightness));
        const contrast = Math.pow(2, Math.max(-1, Math.min(1, values.contrast)) * 2);
        const highlights = Math.max(-1, Math.min(1, values.highlights)) * 0.5;
        const shadows = Math.max(-1, Math.min(1, values.shadows)) * 0.5;
        const temperature = Math.max(-1, Math.min(1, values.temperature)) * 0.25;
        const tint = Math.max(-1, Math.min(1, values.tint)) * 0.25;
        const saturation = 1 + Math.max(-1, Math.min(1, values.saturation));
        const vibrance = Math.max(-1, Math.min(1, values.vibrance));
        const colors = new Float64Array(256);

        for (let index = 0; index < colors.length; index++) {
            const color = index / 255;
            const linear = (color <= 0.04045 ? color / 12.92 : Math.pow((color + 0.055) / 1.055, 2.4)) * exposure;

            if (values.exposure) {
                const encoded = linear <= 0.0031308 ? linear * 12.92 : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055;

                colors[index] = Math.min(1, encoded);
            } else {
                colors[index] = color;
            }
        }

        for (let index = 0; index < data.length; index += 4) {
            if (!data[index + 3]) continue;

            // Exposure, brightness, contrast, highlights, shadows, temperature, tint, saturation, vibrance.
            let red = Math.max(0, Math.min(1, (colors[data[index]] + brightness - 0.5) * contrast + 0.5));
            let green = Math.max(0, Math.min(1, (colors[data[index + 1]] + brightness - 0.5) * contrast + 0.5));
            let blue = Math.max(0, Math.min(1, (colors[data[index + 2]] + brightness - 0.5) * contrast + 0.5));
            let luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
            let amount = highlights * luminance * luminance;

            red = Math.max(0, Math.min(1, red + amount));
            green = Math.max(0, Math.min(1, green + amount));
            blue = Math.max(0, Math.min(1, blue + amount));
            luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
            amount = shadows * (1 - luminance) * (1 - luminance);

            red = Math.max(0, Math.min(1, red + amount));
            green = Math.max(0, Math.min(1, green + amount));
            blue = Math.max(0, Math.min(1, blue + amount));
            red = Math.max(0, Math.min(1, red + temperature + tint * 0.5));
            green = Math.max(0, Math.min(1, green - tint));
            blue = Math.max(0, Math.min(1, blue - temperature + tint * 0.5));
            luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;

            red = Math.max(0, Math.min(1, luminance + (red - luminance) * saturation));
            green = Math.max(0, Math.min(1, luminance + (green - luminance) * saturation));
            blue = Math.max(0, Math.min(1, luminance + (blue - luminance) * saturation));
            luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
            amount = 1 + vibrance * (1 - Math.max(red, green, blue) + Math.min(red, green, blue));

            data[index] = Math.max(0, Math.min(1, luminance + (red - luminance) * amount)) * 255;
            data[index + 1] = Math.max(0, Math.min(1, luminance + (green - luminance) * amount)) * 255;
            data[index + 2] = Math.max(0, Math.min(1, luminance + (blue - luminance) * amount)) * 255;
        }
    }

    function applyLayerAdjustmentDetail(result: ImageData, radius: number, value: number, scaleX: number, scaleY: number) {
        const width = result.width;
        const height = result.height;
        const radiusX = Math.min(width - 1, Math.max(1, Math.round(radius * scaleX)));
        const radiusY = Math.min(height - 1, Math.max(1, Math.round(radius * scaleY)));
        const amount = Math.max(-1, Math.min(1, value)) * Math.min(1, radius * scaleX, radius * scaleY);
        const original = new Uint8ClampedArray(result.data);
        const columns = new Float64Array(width * 4);
        const totals = new Float64Array(4);

        // Average premultiplied colors so transparent neighbors cannot introduce dark fringes.
        for (let y = 0; y <= radiusY; y++) {
            for (let x = 0; x < width; x++) {
                const offset = (y * width + x) * 4;

                for (let channel = 0; channel < 3; channel++) columns[x * 4 + channel] += original[offset + channel] * original[offset + 3];

                columns[x * 4 + 3] += original[offset + 3];
            }
        }

        for (let y = 0; y < height; y++) {
            totals.fill(0);

            for (let x = 0; x <= radiusX; x++) {
                for (let channel = 0; channel < 4; channel++) totals[channel] += columns[x * 4 + channel];
            }

            for (let x = 0; x < width; x++) {
                const offset = (y * width + x) * 4;

                if (original[offset + 3] && totals[3]) {
                    for (let channel = 0; channel < 3; channel++) {
                        result.data[offset + channel] = original[offset + channel] + (original[offset + channel] - totals[channel] / totals[3]) * amount;
                    }
                }

                const left = x - radiusX;
                const right = x + radiusX + 1;

                for (let channel = 0; channel < 4; channel++) {
                    if (left >= 0) {
                        totals[channel] -= columns[left * 4 + channel];
                    }

                    if (right < width) {
                        totals[channel] += columns[right * 4 + channel];
                    }
                }
            }

            const top = y - radiusY;
            const bottom = y + radiusY + 1;

            for (let x = 0; x < width; x++) {
                const first = (top * width + x) * 4;
                const last = (bottom * width + x) * 4;

                for (let channel = 0; channel < 3; channel++) {
                    if (top >= 0) {
                        columns[x * 4 + channel] -= original[first + channel] * original[first + 3];
                    }

                    if (bottom < height) {
                        columns[x * 4 + channel] += original[last + channel] * original[last + 3];
                    }
                }

                if (top >= 0) {
                    columns[x * 4 + 3] -= original[first + 3];
                }

                if (bottom < height) {
                    columns[x * 4 + 3] += original[last + 3];
                }
            }
        }
    }

    function getLayerSelectionMask(selection: ImageSelection | null | undefined, width: number, height: number, scaleX = 1, scaleY = 1) {
        if (!selection) return null;

        const mask = new Uint8Array(width * height);

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                if (isSelectionPoint(selection, (x + 0.5) / scaleX, (y + 0.5) / scaleY)) {
                    mask[y * width + x] = 1;
                }
            }
        }

        return mask;
    }

    function applyLayerSelectionMask(context: CanvasRenderingContext2D, mask: Uint8Array | null) {
        if (!mask) return;

        const width = context.canvas.width;
        const height = context.canvas.height;

        for (let y = 0; y < height; y++) {
            let x = 0;

            while (x < width) {
                if (mask[y * width + x]) {
                    x++;
                    continue;
                }

                const left = x;

                while (x < width && !mask[y * width + x]) x++;

                context.clearRect(left, y, x - left, 1);
            }
        }
    }

    function applyLayerLiquifyRender(layer: ImageTypes.LayerState, source: ImageTypes.LayerSource, scaleX = 1, scaleY = 1) {
        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        if (!layerLiquifyCanvas) {
            layerLiquifyCanvas = ownerDocument.createElement("canvas");
            layerLiquifySourceCanvas = ownerDocument.createElement("canvas");

            const canvas = layerLiquifyCanvas;
            const sourceCanvas = layerLiquifySourceCanvas;

            cleanups.push(function () {
                canvas.width = 0;
                canvas.height = 0;
                layerLiquifyCanvas = null;
                sourceCanvas.width = 0;
                sourceCanvas.height = 0;
                layerLiquifySourceCanvas = null;
            });
        }

        const sourceCanvas = layerLiquifySourceCanvas as HTMLCanvasElement;
        const size = 256;
        const border = 64;

        layerLiquifyCanvas.width = width;
        layerLiquifyCanvas.height = height;
        sourceCanvas.width = size + 1;
        sourceCanvas.height = size + 1;

        const context = layerLiquifyCanvas.getContext("2d");
        const sourceContext = sourceCanvas.getContext("2d");

        if (!context || !sourceContext) return null;

        const points = getLayerLiquifyPoints(layer, width, height, scaleX, scaleY);
        const cache: ImageTypes.LiquifyCache = {
            keys: null,
            values: null,
            ages: null,
            clock: 0,
        };
        const sourceCache: Map<string, ImageTypes.LiquifySource> = new Map();
        const length = Math.min(width, size + border * 2) * Math.min(height, size + border * 2) * 2;
        const tile = {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            field: new Float32Array(length),
            scratch: new Float32Array(length),
        };
        const result = context.createImageData(size, size);

        for (let top = 0; top < height; top += size) {
            for (let left = 0; left < width; left += size) {
                const tileWidth = Math.min(size, width - left);
                const tileHeight = Math.min(size, height - top);

                tile.x = Math.max(0, left - border);
                tile.y = Math.max(0, top - border);
                tile.width = Math.min(width, left + tileWidth + border) - tile.x;
                tile.height = Math.min(height, top + tileHeight + border) - tile.y;

                tile.field.fill(0);

                // Replay from identity. The border handles nearby dependencies; farther samples replay the exact earlier map.
                const point = {};

                for (const segment of points.segments) {
                    const range = getLayerLiquifyRange(segment, tile.x + 0.5, tile.y + 0.5, tile.x + tile.width - 0.5, tile.y + tile.height - 0.5, scaleX, scaleY);

                    if (!range) continue;

                    for (let step = range.first; step <= range.last; step++) {
                        const index = segment.index + step - 1;

                        getLayerLiquifyPoint(segment, index, width, height, scaleX, scaleY, point);
                        applyLayerLiquifyPointRender(tile, point, points, index, width, height, scaleX, scaleY, cache);
                    }
                }

                const original = getLayerLiquifySource(sourceContext, source, left, top, size, sourceCache);

                for (let y = 0; y < tileHeight; y++) {
                    result.data.set(original.pixels.data.subarray(y * (size + 1) * 4, (y * (size + 1) + tileWidth) * 4), y * size * 4);

                    for (let x = 0; x < tileWidth; x++) {
                        const index = ((top + y - tile.y) * tile.width + left + x - tile.x) * 2;
                        const offset = (y * size + x) * 4;

                        if (!tile.field[index] && !tile.field[index + 1]) {
                            continue;
                        }

                        const sourceX = left + x + tile.field[index];
                        const sourceY = top + y + tile.field[index + 1];
                        const firstX = Math.floor(sourceX);
                        const firstY = Math.floor(sourceY);
                        const fractionX = sourceX - firstX;
                        const fractionY = sourceY - firstY;
                        const original = firstX < width && firstX + 1 >= 0 && firstY < height && firstY + 1 >= 0 ? getLayerLiquifySource(sourceContext, source, Math.max(0, firstX), Math.max(0, firstY), size, sourceCache) : null;
                        let red = 0;
                        let green = 0;
                        let blue = 0;
                        let alpha = 0;

                        // Interpolate premultiplied colors; source tiles include the next row and column across their edges.
                        for (let row = 0; row < 2; row++) {
                            for (let column = 0; column < 2; column++) {
                                const sampleX = firstX + column;
                                const sampleY = firstY + row;

                                if (!original || sampleX < 0 || sampleX >= width || sampleY < 0 || sampleY >= height) {
                                    continue;
                                }

                                const sample = ((sampleY - original.y) * (size + 1) + sampleX - original.x) * 4;
                                const weightX = column ? fractionX : 1 - fractionX;
                                const weightY = row ? fractionY : 1 - fractionY;
                                const weight = weightX * weightY;
                                const coverage = original.pixels.data[sample + 3] * weight;

                                red += original.pixels.data[sample] * coverage;
                                green += original.pixels.data[sample + 1] * coverage;
                                blue += original.pixels.data[sample + 2] * coverage;
                                alpha += coverage;
                            }
                        }

                        result.data[offset] = alpha ? red / alpha : 0;
                        result.data[offset + 1] = alpha ? green / alpha : 0;
                        result.data[offset + 2] = alpha ? blue / alpha : 0;
                        result.data[offset + 3] = alpha;
                    }
                }

                context.putImageData(result, left, top, 0, 0, tileWidth, tileHeight);
            }
        }

        return layerLiquifyCanvas;
    }

    function getLayerLiquifySource(context: CanvasRenderingContext2D, source: ImageTypes.LayerSource, x: number, y: number, size: number, cache: Map<string, ImageTypes.LiquifySource>) {
        const left = Math.floor(x / size) * size;
        const top = Math.floor(y / size) * size;
        const key = left + ":" + top;
        const previous = cache.get(key);

        if (previous) return previous;

        context.clearRect(0, 0, size + 1, size + 1);
        context.drawImage(source, -left, -top);

        const next = {
            x: left,
            y: top,
            pixels: context.getImageData(0, 0, size + 1, size + 1),
        };

        if (cache.size === 16) {
            cache.delete(((cache
                .keys()
                .next().value) as string));
        }

        cache.set(key, next);

        return next;
    }

    function getLayerLiquifyPoints(layer: ImageTypes.LayerState, width: number, height: number, scaleX: number, scaleY: number) {
        const liquify = (layer.liquify) as ImageSerializedLayerLiquify;
        const points: ImageTypes.LiquifyPoints = {
            segments: [],
            length: 0,
        };

        for (let index = 0; index < liquify.historyIndex; index++) {
            const operation = liquify.operations[index];
            const radius = operation.size / 2;
            const strength = Math.max(-1, Math.min(1, operation.strength));
            const density = Math.max(0, Math.min(1, operation.density));
            const rate = Math.max(0, Math.min(1, operation.rate));

            if (!radius || !strength || !rate) continue;

            const spacing = Math.max(1, radius / 4);
            const first = operation.points[0];

            // Size is the diameter; density sets the solid core, strength and rate use normalized values.
            if (operation.type !== "push") {
                addLayerLiquifyPoints(points, operation.type, first.x, first.y, radius, density, strength * rate, 0, 0, 1, operation.selection);
            }

            for (let index = 1; index < operation.points.length; index++) {
                const previous = operation.points[index - 1];
                const point = operation.points[index];
                const deltaX = point.x - previous.x;
                const deltaY = point.y - previous.y;
                const distance = Math.hypot(deltaX, deltaY);

                if (!Number.isFinite(distance)) continue;

                // Only interpolate the part whose brush can reach the source, including strokes that start off-canvas.
                let start = 0;
                let end = 1;

                for (const axis of ((["x", "y"]) as const)) {
                    const delta = axis === "x" ? deltaX : deltaY;
                    const maximum = (axis === "x" ? width / scaleX : height / scaleY) + radius;

                    if (!delta) {
                        if (previous[axis] < -radius || previous[axis] > maximum) {
                            end = -1;
                        }
                    } else {
                        const first = (-radius - previous[axis]) / delta;
                        const last = (maximum - previous[axis]) / delta;

                        start = Math.max(start, Math.min(first, last));
                        end = Math.min(end, Math.max(first, last));
                    }
                }

                if (start > end) continue;

                const length = distance * (end - start);
                const steps = Math.max(1, Math.ceil(length / spacing));
                const stepX = deltaX * (end - start) / steps;
                const stepY = deltaY * (end - start) / steps;
                const startX = previous.x + deltaX * start;
                const startY = previous.y + deltaY * start;
                const amount = strength * rate * (operation.type === "push" ? 1 : Math.min(1, length / steps / spacing));

                addLayerLiquifyPoints(points, operation.type, startX, startY, radius, density, amount, stepX, stepY, steps, operation.selection);
            }
        }

        return points;
    }

    function addLayerLiquifyPoints(points: ImageTypes.LiquifyPoints, type: ImageLayerLiquifyOperation["type"], x: number, y: number, radius: number, density: number, amount: number, deltaX: number, deltaY: number, steps: number, selection: ImageSelection | null | undefined) {
        if (!amount) return;

        // Keep each interpolated segment compact instead of allocating one object for every brush stamp.
        points.segments.push({
            type: type,
            x: x,
            y: y,
            radius: radius,
            density: density,
            amount: amount,
            deltaX: deltaX,
            deltaY: deltaY,
            steps: steps,
            selection: selection,
            index: points.length,
        });

        points.length += steps;
    }

    function getLayerLiquifySegment(points: ImageTypes.LiquifyPoints, index: number) {
        let first = 0;
        let last = points.segments.length - 1;

        while (first < last) {
            const middle = Math.ceil((first + last) / 2);

            if (points.segments[middle].index <= index) {
                first = middle;
            } else {
                last = middle - 1;
            }
        }

        return points.segments[first];
    }

    function getLayerLiquifyRange(segment: ImageTypes.LiquifySegment, left: number, top: number, right: number, bottom: number, scaleX: number, scaleY: number) {
        let first = 1;
        let last = segment.steps;

        for (const axis of ((["x", "y"]) as const)) {
            const delta = axis === "x" ? segment.deltaX : segment.deltaY;
            const minimum = (axis === "x" ? left / scaleX : top / scaleY) - segment.radius;
            const maximum = (axis === "x" ? right / scaleX : bottom / scaleY) + segment.radius;

            if (!delta) {
                if (segment[axis] < minimum || segment[axis] > maximum) {
                    return null;
                }
            } else {
                const start = (minimum - segment[axis]) / delta;
                const end = (maximum - segment[axis]) / delta;

                first = Math.max(first, Math.floor(Math.min(start, end)));
                last = Math.min(last, Math.ceil(Math.max(start, end)));
            }
        }

        return first <= last ? { first: first, last: last } : null;
    }

    function getLayerLiquifyPoint(segment: ImageTypes.LiquifySegment, index: number, width: number, height: number, scaleX: number, scaleY: number, point: Partial<ImageTypes.LiquifyPoint>): asserts point is ImageTypes.LiquifyPoint {
        const step = index - segment.index + 1;

        point.type = segment.type;
        point.x = segment.x + segment.deltaX * step;
        point.y = segment.y + segment.deltaY * step;
        point.radius = segment.radius;
        point.density = segment.density;
        point.amount = segment.amount;
        point.deltaX = segment.deltaX;
        point.deltaY = segment.deltaY;
        point.selection = segment.selection;
        point.left = Math.max(0, Math.ceil((point.x - point.radius) * scaleX - 0.5));
        point.top = Math.max(0, Math.ceil((point.y - point.radius) * scaleY - 0.5));
        point.right = Math.min(width - 1, Math.floor((point.x + point.radius) * scaleX - 0.5));
        point.bottom = Math.min(height - 1, Math.floor((point.y + point.radius) * scaleY - 0.5));
    }

    function getLayerLiquifySample(point: ImageTypes.LiquifyPoint, x: number, y: number, scaleX: number, scaleY: number, sample: ImageTypes.LiquifySample) {
        if (x < point.left || x > point.right || y < point.top || y > point.bottom) {
            return false;
        }

        if (!isSelectionPoint(point.selection, (x + 0.5) / scaleX, (y + 0.5) / scaleY)) {
            return false;
        }

        const relativeX = (x + 0.5) / scaleX - point.x;
        const relativeY = (y + 0.5) / scaleY - point.y;
        const distance = Math.hypot(relativeX, relativeY) / point.radius;

        if (distance >= 1) return false;

        const edge = distance <= point.density ? 0 : (distance - point.density) / (1 - point.density);
        const influence = point.amount * (1 - edge * edge * (3 - 2 * edge));

        sample.x = x;
        sample.y = y;
        sample.restore = -1;

        if (point.type === "restore") {
            sample.restore = 1 - Math.min(1, Math.abs(influence));
        } else if (point.type === "push") {
            sample.x -= point.deltaX * influence * scaleX;
            sample.y -= point.deltaY * influence * scaleY;
        } else if (point.type === "twirl") {
            const angle = -influence * Math.PI / 4;
            const cosine = Math.cos(angle);
            const sine = Math.sin(angle);

            sample.x += (relativeX * (cosine - 1) - relativeY * sine) * scaleX;
            sample.y += (relativeX * sine + relativeY * (cosine - 1)) * scaleY;
        } else {
            const scale = Math.exp((point.type === "shrink" ? influence : -influence) / 2) - 1;

            sample.x += relativeX * scale * scaleX;
            sample.y += relativeY * scale * scaleY;
        }

        return true;
    }

    function getLayerLiquifyCached(cache: ImageTypes.LiquifyCache, index: number, position: number) {
        if (!cache.keys) return -1;

        const ages = (cache.ages) as Uint32Array;

        // Four slots per bucket bound memory; evicted displacements are rebuilt from the same history.
        const first = ((Math.imul(index + 1, 73856093) ^ Math.imul(position, 19349663)) & (ages.length / 4 - 1)) * 4;

        for (let slot = first; slot < first + 4; slot++) {
            if (cache.keys[slot * 2] === index + 1 && cache.keys[slot * 2 + 1] === position) {
                ages[slot] = ++cache.clock;
                return slot;
            }
        }

        return -1;
    }

    function setLayerLiquifyCached(cache: ImageTypes.LiquifyCache, index: number, position: number, value: ImageTypes.Point) {
        if (!cache.keys) {
            cache.keys = new Float64Array(262144 * 2);
            cache.values = new Float32Array(262144 * 2);
            cache.ages = new Uint32Array(262144);
        }

        const ages = (cache.ages) as Uint32Array;
        const values = (cache.values) as Float32Array;

        const first = ((Math.imul(index + 1, 73856093) ^ Math.imul(position, 19349663)) & (ages.length / 4 - 1)) * 4;
        let next = first;

        for (let slot = first + 1; slot < first + 4; slot++) {
            if (ages[slot] < ages[next]) next = slot;
        }

        cache.keys[next * 2] = index + 1;
        cache.keys[next * 2 + 1] = position;
        values[next * 2] = value.x;
        values[next * 2 + 1] = value.y;
        ages[next] = ++cache.clock;
    }

    function getLayerLiquifyDisplacement(points: ImageTypes.LiquifyPoints, index: number, x: number, y: number, width: number, height: number, scaleX: number, scaleY: number, cache: ImageTypes.LiquifyCache): ImageTypes.Point {
        if (index < 0) {
            return {
                x: 0,
                y: 0,
            };
        }

        const previous = getLayerLiquifyCached(cache, index, y * width + x);

        if (previous >= 0) {
            const values = (cache.values) as Float32Array;

            return {
                x: values[previous * 2],
                y: values[previous * 2 + 1],
            };
        }

        // A bounded cache and an explicit stack keep long histories and distant dependencies off the call stack.
        const stack: ImageTypes.PendingLiquifyFrame[] = [
            {
                index: index,
                x: x,
                y: y,
            },
        ];
        const point = {};
        const sample = {
            x: 0,
            y: 0,
            restore: -1,
        };
        let result: ImageTypes.Point | null = null;

        while (stack.length) {
            const frame = stack[stack.length - 1];

            if (!frame.samples) {
                while (frame.index >= 0) {
                    const segment = getLayerLiquifySegment(points, frame.index);
                    const range = getLayerLiquifyRange(segment, frame.x + 0.5, frame.y + 0.5, frame.x + 0.5, frame.y + 0.5, scaleX, scaleY);

                    if (!range || frame.index < segment.index + range.first - 1 || !isSelectionPoint(segment.selection, (frame.x + 0.5) / scaleX, (frame.y + 0.5) / scaleY)) {
                        frame.index = segment.index - 1;
                        continue;
                    }

                    frame.index = Math.min(frame.index, segment.index + range.last - 1);

                    getLayerLiquifyPoint(segment, frame.index, width, height, scaleX, scaleY, point);

                    if (getLayerLiquifySample(point, frame.x, frame.y, scaleX, scaleY, sample)) {
                        break;
                    }

                    frame.index--;
                }

                if (frame.index < 0) {
                    result = {
                        x: 0,
                        y: 0,
                    };

                    stack.pop();

                    continue;
                }

                const previous = getLayerLiquifyCached(cache, frame.index, frame.y * width + frame.x);

                if (previous >= 0) {
                    const values = (cache.values) as Float32Array;

                    result = {
                        x: values[previous * 2],
                        y: values[previous * 2 + 1],
                    };

                    stack.pop();

                    continue;
                }

                frame.sourceX = sample.x;
                frame.sourceY = sample.y;
                frame.restore = sample.restore;
                const sampleX = Math.max(0, Math.min(width - 1, sample.x));
                const sampleY = Math.max(0, Math.min(height - 1, sample.y));

                frame.x0 = Math.floor(sampleX);
                frame.y0 = Math.floor(sampleY);
                frame.x1 = Math.min(width - 1, frame.x0 + 1);
                frame.y1 = Math.min(height - 1, frame.y0 + 1);
                frame.fractionX = sampleX - frame.x0;
                frame.fractionY = sampleY - frame.y0;
                frame.samples = [];
            } else if (result) {
                frame.samples.push(result);

                result = null;
            }

            const sampled = frame as ImageTypes.LiquifyFrame;

            if (sampled.samples.length < (sampled.restore >= 0 ? 1 : 4)) {
                let x;

                if (sampled.restore >= 0) {
                    x = sampled.x;
                } else if (sampled.samples.length % 2) {
                    x = sampled.x1;
                } else {
                    x = sampled.x0;
                }

                let y;

                if (sampled.restore >= 0) {
                    y = sampled.y;
                } else if (sampled.samples.length < 2) {
                    y = sampled.y0;
                } else {
                    y = sampled.y1;
                }

                const index = sampled.index - 1;

                stack.push({
                    index: index,
                    x: x,
                    y: y,
                });

                continue;
            }

            if (sampled.restore >= 0) {
                result = {
                    x: Math.fround(sampled.samples[0].x * sampled.restore),
                    y: Math.fround(sampled.samples[0].y * sampled.restore),
                };
            } else {
                const upperX = sampled.samples[0].x * (1 - sampled.fractionX) + sampled.samples[1].x * sampled.fractionX;
                const lowerX = sampled.samples[2].x * (1 - sampled.fractionX) + sampled.samples[3].x * sampled.fractionX;
                const upperY = sampled.samples[0].y * (1 - sampled.fractionX) + sampled.samples[1].y * sampled.fractionX;
                const lowerY = sampled.samples[2].y * (1 - sampled.fractionX) + sampled.samples[3].y * sampled.fractionX;

                result = {
                    x: Math.fround(sampled.sourceX - sampled.x + upperX * (1 - sampled.fractionY) + lowerX * sampled.fractionY),
                    y: Math.fround(sampled.sourceY - sampled.y + upperY * (1 - sampled.fractionY) + lowerY * sampled.fractionY),
                };
            }

            setLayerLiquifyCached(cache, sampled.index, sampled.y * width + sampled.x, result);
            stack.pop();
        }

        return (result as ImageTypes.Point);
    }

    function getLayerLiquifyField(tile: ImageTypes.LiquifyTile, points: ImageTypes.LiquifyPoints, index: number, x: number, y: number, axis: number, width: number, height: number, scaleX: number, scaleY: number, cache: ImageTypes.LiquifyCache) {
        if (!index) return 0;

        if (x >= tile.x && x < tile.x + tile.width && y >= tile.y && y < tile.y + tile.height) {
            return tile.field[((y - tile.y) * tile.width + x - tile.x) * 2 + axis];
        }

        const sample = getLayerLiquifyDisplacement(points, index - 1, x, y, width, height, scaleX, scaleY, cache);

        return axis ? sample.y : sample.x;
    }

    function applyLayerLiquifyPointRender(tile: ImageTypes.LiquifyTile, point: ImageTypes.LiquifyPoint, points: ImageTypes.LiquifyPoints, index: number, width: number, height: number, scaleX: number, scaleY: number, cache: ImageTypes.LiquifyCache) {
        const left = Math.max(tile.x, point.left);
        const top = Math.max(tile.y, point.top);
        const right = Math.min(tile.x + tile.width - 1, point.right);
        const bottom = Math.min(tile.y + tile.height - 1, point.bottom);
        const brushWidth = right - left + 1;

        if (left > right || top > bottom) return;

        const sample = {
            x: 0,
            y: 0,
            restore: -1,
        };

        for (let y = top; y <= bottom; y++) {
            for (let x = left; x <= right; x++) {
                const position = ((y - tile.y) * tile.width + x - tile.x) * 2;
                const offset = ((y - top) * brushWidth + x - left) * 2;

                tile.scratch[offset] = tile.field[position];
                tile.scratch[offset + 1] = tile.field[position + 1];

                if (!getLayerLiquifySample(point, x, y, scaleX, scaleY, sample)) {
                    continue;
                }

                if (sample.restore >= 0) {
                    tile.scratch[offset] *= sample.restore;
                    tile.scratch[offset + 1] *= sample.restore;
                    continue;
                }

                // Compose inverse maps against the previous field, never against partially updated neighbors.
                const sampleX = Math.max(0, Math.min(width - 1, sample.x));
                const sampleY = Math.max(0, Math.min(height - 1, sample.y));
                const x0 = Math.floor(sampleX);
                const y0 = Math.floor(sampleY);
                const x1 = Math.min(width - 1, x0 + 1);
                const y1 = Math.min(height - 1, y0 + 1);
                const fractionX = sampleX - x0;
                const fractionY = sampleY - y0;

                for (let axis = 0; axis < 2; axis++) {
                    const upper = getLayerLiquifyField(tile, points, index, x0, y0, axis, width, height, scaleX, scaleY, cache) * (1 - fractionX) + getLayerLiquifyField(tile, points, index, x1, y0, axis, width, height, scaleX, scaleY, cache) * fractionX;
                    const lower = getLayerLiquifyField(tile, points, index, x0, y1, axis, width, height, scaleX, scaleY, cache) * (1 - fractionX) + getLayerLiquifyField(tile, points, index, x1, y1, axis, width, height, scaleX, scaleY, cache) * fractionX;

                    tile.scratch[offset + axis] = (axis ? sample.y - y : sample.x - x) + upper * (1 - fractionY) + lower * fractionY;
                }
            }
        }

        for (let y = top; y <= bottom; y++) {
            const offset = (y - top) * brushWidth * 2;

            tile.field.set(tile.scratch.subarray(offset, offset + brushWidth * 2), ((y - tile.y) * tile.width + left - tile.x) * 2);
        }
    }

    function applyLayerRetouchRender(layer: ImageTypes.LayerState, source: ImageTypes.LayerSource, scaleX = 1, scaleY = 1) {
        const retouch = (layer.retouch) as ImageSerializedLayerRetouch;
        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        if (!layerRetouchCanvas) {
            layerRetouchCanvas = ownerDocument.createElement("canvas");
            layerRetouchStrokeCanvas = ownerDocument.createElement("canvas");

            const canvases = [layerRetouchCanvas, layerRetouchStrokeCanvas];

            cleanups.push(function () {
                for (const canvas of canvases) {
                    canvas.width = 0;
                    canvas.height = 0;
                }

                layerRetouchCanvas = null;
                layerRetouchStrokeCanvas = null;
            });
        }

        const strokeCanvas = layerRetouchStrokeCanvas as HTMLCanvasElement;

        for (const canvas of [layerRetouchCanvas, strokeCanvas]) {
            canvas.width = width;
            canvas.height = height;
        }

        const layerContext = layerRetouchCanvas.getContext("2d");
        const strokeContext = strokeCanvas.getContext("2d");

        if (!layerContext || !strokeContext) return null;

        layerContext.drawImage(source, 0, 0);

        for (let index = 0; index < retouch.historyIndex; index++) {
            const operation = retouch.operations[index];

            if (!operation.opacity) continue;

            const offsetX = (operation.points[0].x - operation.sourceX) * scaleX;
            const offsetY = (operation.points[0].y - operation.sourceY) * scaleY;

            if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) {
                continue;
            }

            strokeContext.globalCompositeOperation = "source-over";

            applyLayerMaskOperationRender(strokeContext, operation, scaleX, scaleY);

            strokeContext.globalCompositeOperation = "source-in";
            strokeContext.globalAlpha = 1;

            // Sample the completed layer before this stroke, with a fixed source-to-destination offset.
            strokeContext.drawImage(layerRetouchCanvas, offsetX, offsetY);
            applyLayerSelectionMask(strokeContext, getLayerSelectionMask(operation.selection, width, height, scaleX, scaleY));

            if (operation.type === "heal") {
                applyLayerRetouchHealRender(layerContext, strokeContext, operation, scaleX, scaleY);
            }

            layerContext.globalAlpha = operation.opacity;

            layerContext.drawImage(strokeCanvas, 0, 0);
        }

        return layerRetouchCanvas;
    }

    function applyLayerRetouchHealRender(context: CanvasRenderingContext2D, strokeContext: CanvasRenderingContext2D, operation: ImageLayerRetouchOperation, scaleX: number, scaleY: number) {
        const width = context.canvas.width;
        const height = context.canvas.height;
        const radius = operation.size / 2;
        let left = width;
        let top = height;
        let right = 0;
        let bottom = 0;

        for (const point of operation.points) {
            left = Math.max(0, Math.min(left, Math.floor((point.x - radius) * scaleX)));
            top = Math.max(0, Math.min(top, Math.floor((point.y - radius) * scaleY)));
            right = Math.min(width, Math.max(right, Math.ceil((point.x + radius) * scaleX)));
            bottom = Math.min(height, Math.max(bottom, Math.ceil((point.y + radius) * scaleY)));
        }

        if (left >= right || top >= bottom) return;

        const original = context.getImageData(left, top, right - left, bottom - top);
        const stroke = strokeContext.getImageData(left, top, right - left, bottom - top);
        let red = 0;
        let green = 0;
        let blue = 0;
        let total = 0;

        for (let index = 0; index < stroke.data.length; index += 4) {
            const weight = stroke.data[index + 3] * original.data[index + 3];

            red += (original.data[index] - stroke.data[index]) * weight;
            green += (original.data[index + 1] - stroke.data[index + 1]) * weight;
            blue += (original.data[index + 2] - stroke.data[index + 2]) * weight;
            total += weight;
        }

        if (!total) return;

        // Match the destination's mean color while retaining the sampled texture and alpha.
        for (let index = 0; index < stroke.data.length; index += 4) {
            if (!stroke.data[index + 3]) continue;

            stroke.data[index] += red / total;
            stroke.data[index + 1] += green / total;
            stroke.data[index + 2] += blue / total;
        }

        strokeContext.putImageData(stroke, left, top);
    }

    function applyLayerPaintRender(layer: ImageTypes.LayerState, source: ImageTypes.LayerSource, scaleX = 1, scaleY = 1) {
        const paint = (layer.paint) as ImageSerializedLayerPaint;
        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        if (!layerPaintCanvas) {
            layerPaintCanvas = ownerDocument.createElement("canvas");
            layerPaintStrokeCanvas = ownerDocument.createElement("canvas");

            const canvases = [layerPaintCanvas, layerPaintStrokeCanvas];

            cleanups.push(function () {
                for (const canvas of canvases) {
                    canvas.width = 0;
                    canvas.height = 0;
                }

                layerPaintCanvas = null;
                layerPaintStrokeCanvas = null;
            });
        }

        const strokeCanvas = layerPaintStrokeCanvas as HTMLCanvasElement;

        for (const canvas of [layerPaintCanvas, strokeCanvas]) {
            canvas.width = width;
            canvas.height = height;
        }

        const layerContext = layerPaintCanvas.getContext("2d");
        const strokeContext = strokeCanvas.getContext("2d");

        if (!layerContext || !strokeContext) return null;

        layerContext.drawImage(source, 0, 0);

        for (let index = 0; index < paint.historyIndex; index++) {
            const operation = paint.operations[index];

            if (!operation.opacity) continue;

            const selectionMask = getLayerSelectionMask(operation.selection, width, height, scaleX, scaleY);

            if (operation.type === "gradient") {
                const context = selectionMask ? strokeContext : layerContext;

                if (selectionMask) {
                    context.globalCompositeOperation = "source-over";

                    context.clearRect(0, 0, width, height);
                }

                if (scaleX !== 1 || scaleY !== 1) {
                    context.scale(scaleX, scaleY);
                }

                const gradient = context.createLinearGradient(operation.startX, operation.startY, operation.endX, operation.endY);

                gradient.addColorStop(0, operation.startColor);
                gradient.addColorStop(1, operation.endColor);

                context.fillStyle = gradient;
                context.globalAlpha = selectionMask ? 1 : operation.opacity;

                context.fillRect(0, 0, width / scaleX, height / scaleY);

                if (scaleX !== 1 || scaleY !== 1) {
                    context.setTransform(1, 0, 0, 1, 0, 0);
                }

                if (selectionMask) {
                    applyLayerSelectionMask(strokeContext, selectionMask);

                    layerContext.globalAlpha = operation.opacity;

                    layerContext.drawImage(strokeCanvas, 0, 0);
                }

                continue;
            }

            strokeContext.globalCompositeOperation = "source-over";
            strokeContext.globalAlpha = 1;

            if (operation.type === "fill") {
                applyLayerPaintFillRender(layerContext, strokeContext, operation, selectionMask, scaleX, scaleY);
            } else if (operation.type === "pencil") {
                applyLayerMaskOperationRender(strokeContext, {
                    points: operation.points,
                    size: operation.size,
                    hardness: 1,
                }, scaleX, scaleY);
            } else {
                applyLayerMaskOperationRender(strokeContext, operation, scaleX, scaleY);
            }

            applyLayerSelectionMask(strokeContext, selectionMask);

            strokeContext.globalCompositeOperation = "source-in";
            strokeContext.globalAlpha = 1;
            strokeContext.fillStyle = "black";
            strokeContext.fillStyle = operation.color;

            strokeContext.fillRect(0, 0, width, height);

            layerContext.globalAlpha = operation.opacity;

            layerContext.drawImage(strokeCanvas, 0, 0);
        }

        return layerPaintCanvas;
    }

    function applyLayerPaintFillRender(context: CanvasRenderingContext2D, strokeContext: CanvasRenderingContext2D, operation: ImageLayerPaintFillOperation, selectionMask: Uint8Array | null, scaleX: number, scaleY: number) {
        const width = context.canvas.width;
        const height = context.canvas.height;
        const seedX = Math.floor(operation.x * scaleX);
        const seedY = Math.floor(operation.y * scaleY);

        strokeContext.clearRect(0, 0, width, height);

        if (seedX < 0 || seedY < 0 || seedX >= width || seedY >= height) {
            return;
        }

        if (selectionMask && !selectionMask[seedY * width + seedX]) {
            return;
        }

        const original = context.getImageData(0, 0, width, height);
        const stroke = strokeContext.createImageData(width, height);
        const seedOffset = (seedY * width + seedX) * 4;
        const seed = original.data.slice(seedOffset, seedOffset + 4);
        const tolerance = operation.tolerance * 255;
        const pending = [seedY * width + seedX];

        // Fill connected horizontal runs, comparing every pixel's RGBA channels with the unchanged seed.
        while (pending.length) {
            const pixel = (pending.pop()) as number;
            const y = Math.floor(pixel / width);
            let x = pixel % width;
            let offset = pixel * 4;

            if (!isLayerPaintFillPixel(original.data, stroke.data, offset, seed, tolerance, selectionMask)) {
                continue;
            }

            while (x > 0 && isLayerPaintFillPixel(original.data, stroke.data, offset - 4, seed, tolerance, selectionMask)) {
                x--;
                offset -= 4;
            }

            let above: number | boolean = false;
            let below: number | boolean = false;

            for (; x < width && isLayerPaintFillPixel(original.data, stroke.data, offset, seed, tolerance, selectionMask); x++, offset += 4) {
                stroke.data[offset + 3] = 255;

                const matchesAbove = y > 0 && isLayerPaintFillPixel(original.data, stroke.data, offset - width * 4, seed, tolerance, selectionMask);
                const matchesBelow = y < height - 1 && isLayerPaintFillPixel(original.data, stroke.data, offset + width * 4, seed, tolerance, selectionMask);

                if (matchesAbove && !above) {
                    pending.push((y - 1) * width + x);
                }

                if (matchesBelow && !below) {
                    pending.push((y + 1) * width + x);
                }

                above = matchesAbove;
                below = matchesBelow;
            }
        }

        strokeContext.putImageData(stroke, 0, 0);
    }

    function isLayerPaintFillPixel(data: Uint8ClampedArray, stroke: Uint8ClampedArray, offset: number, seed: Uint8ClampedArray, tolerance: number, selectionMask: Uint8Array | null) {
        return (!selectionMask || selectionMask[offset / 4]) && !stroke[offset + 3] && Math.abs(data[offset] - seed[0]) <= tolerance && Math.abs(data[offset + 1] - seed[1]) <= tolerance && Math.abs(data[offset + 2] - seed[2]) <= tolerance && Math.abs(data[offset + 3] - seed[3]) <= tolerance;
    }

    function applyLayerMaskRender(layer: ImageTypes.LayerState, source: ImageTypes.LayerSource, scaleX = 1, scaleY = 1) {
        const mask = (layer.mask) as ImageSerializedLayerMask;
        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        if (!layerRenderCanvas) {
            layerRenderCanvas = ownerDocument.createElement("canvas");
            layerMaskCanvas = ownerDocument.createElement("canvas");
            layerMaskStrokeCanvas = ownerDocument.createElement("canvas");

            const canvases = [layerRenderCanvas, layerMaskCanvas, layerMaskStrokeCanvas];

            cleanups.push(function () {
                for (const canvas of canvases) {
                    canvas.width = 0;
                    canvas.height = 0;
                }

                layerRenderCanvas = null;
                layerMaskCanvas = null;
                layerMaskStrokeCanvas = null;
            });
        }

        const maskCanvas = layerMaskCanvas as HTMLCanvasElement;
        const strokeCanvas = layerMaskStrokeCanvas as HTMLCanvasElement;

        for (const canvas of [layerRenderCanvas, maskCanvas, strokeCanvas]) {
            canvas.width = width;
            canvas.height = height;
        }

        const layerContext = layerRenderCanvas.getContext("2d");
        const maskContext = maskCanvas.getContext("2d");
        const strokeContext = strokeCanvas.getContext("2d");

        if (!layerContext || !maskContext || !strokeContext) {
            return null;
        }

        layerContext.drawImage(source, 0, 0);

        maskContext.fillStyle = "white";

        maskContext.fillRect(0, 0, width, height);

        for (let index = 0; index < mask.operationIndex; index++) {
            const operation = mask.operations[index];

            if (!operation.opacity) continue;

            applyLayerMaskOperationRender(strokeContext, operation, scaleX, scaleY);
            applyLayerSelectionMask(strokeContext, getLayerSelectionMask(operation.selection, width, height, scaleX, scaleY));

            maskContext.globalCompositeOperation = operation.type === "erase" ? "destination-out" : "source-over";
            maskContext.globalAlpha = operation.opacity;

            maskContext.drawImage(strokeCanvas, 0, 0);
        }

        // The mask changes coverage only; restored pixels retain the original source's color and alpha.
        layerContext.globalCompositeOperation = "destination-in";

        layerContext.drawImage(maskCanvas, 0, 0);

        return layerRenderCanvas;
    }

    function applyLayerMaskOperationRender(context: CanvasRenderingContext2D, operation: Pick<ImageLayerMaskOperation, "points" | "size" | "hardness">, scaleX = 1, scaleY = 1) {
        context.clearRect(0, 0, context.canvas.width, context.canvas.height);

        const radius = operation.size / 2;

        if (!radius) return;

        if (scaleX !== 1 || scaleY !== 1) {
            context.scale(scaleX, scaleY);
        }

        const steps = operation.hardness === 1 ? 1 : Math.max(2, Math.min(64, Math.ceil(radius * (1 - operation.hardness))));
        const first = operation.points[0];
        let hasSegments = false;

        context.fillStyle = "white";
        context.strokeStyle = "white";
        context.lineCap = "round";
        context.lineJoin = "round";

        context.beginPath();
        context.moveTo(first.x, first.y);

        for (let index = 1; index < operation.points.length; index++) {
            const point = operation.points[index];

            context.lineTo(point.x, point.y);

            if (point.x !== first.x || point.y !== first.y) {
                hasSegments = true;
            }
        }

        // Build the soft edge in bounded passes; stroke opacity is applied once to the complete footprint.
        for (let index = 0; index < steps; index++) {
            const size = operation.size * (1 - (1 - operation.hardness) * index / steps);

            context.globalAlpha = 1 / (steps - index);

            if (!hasSegments) {
                context.beginPath();
                context.arc(first.x, first.y, size / 2, 0, Math.PI * 2);
                context.fill();
            } else {
                context.lineWidth = size;

                context.stroke();
            }
        }

        if (scaleX !== 1 || scaleY !== 1) {
            context.setTransform(1, 0, 0, 1, 0, 0);
        }
    }

    // endregion

    // region --- View State -------------------------------------------------------------------------------------------
    let fitted = true; // true = the view is the auto-fit, not manual navigation (so rotation & resize keep it fitted)

    function getNaturalWidth() {
        return image.naturalWidth || 0;
    }

    function getNaturalHeight() {
        return image.naturalHeight || 0;
    }

    function getViewportSize(): ImageTypes.ViewportSize {
        const rect = configValues.viewport.getBoundingClientRect();

        return {
            width: rect.width,
            height: rect.height,
            centerX: rect.left + rect.width / 2,
            centerY: rect.top + rect.height / 2,
        };
    }

    // The axis-aligned bounding box of the image after rotation, at scale 1, used to fit the whole image.
    function getRotatedBounds(canvasWidth: number, canvasHeight: number) {
        const radians = configValues.rotation * Math.PI / 180;
        const absCos = Math.abs(Math.cos(radians));
        const absSin = Math.abs(Math.sin(radians));

        return {
            width: canvasWidth * absCos + canvasHeight * absSin,
            height: canvasWidth * absSin + canvasHeight * absCos,
        };
    }

    function getFitScale(canvasWidth: number, canvasHeight: number, viewportSize: ImageTypes.ViewportSize) {
        if (!canvasWidth || !canvasHeight || !viewportSize.width || !viewportSize.height) {
            return 1;
        }

        const bounds = getRotatedBounds(canvasWidth, canvasHeight);

        return Math.min(viewportSize.width / bounds.width, viewportSize.height / bounds.height);
    }

    function getFillScale(canvasWidth: number, canvasHeight: number, viewportSize: ImageTypes.ViewportSize) {
        if (!canvasWidth || !canvasHeight || !viewportSize.width || !viewportSize.height) {
            return 1;
        }

        const radians = configValues.rotation * Math.PI / 180;
        const cos = Math.abs(Math.cos(radians));
        const sin = Math.abs(Math.sin(radians));

        // Fit the viewport inside the canvas axes so rotation cannot expose its corners.
        return Math.max((viewportSize.width * cos + viewportSize.height * sin) / canvasWidth, (viewportSize.width * sin + viewportSize.height * cos) / canvasHeight);
    }

    function setZoomBounds(minimum: ImageTypes.ImageMinZoom, maximum: number) {
        if (minimum === configValues.minZoom && maximum === configValues.maxZoom) {
            return;
        }

        configValues.minZoom = minimum;
        configValues.maxZoom = maximum;

        applyFitIfFitted();
        notify();
    }

    function getMinScale(fitScale: number) {
        if (configValues.minZoom === "fit") return fitScale;

        return configValues.minZoom;
    }

    function getMaxScale(fitScale: number) {
        return Math.max(configValues.maxZoom, getMinScale(fitScale)); // never let the ceiling fall below the floor on a tiny viewport
    }

    function clampScale(value: number) {
        const viewportSize = getViewportSize();
        const fitScale = getFitScale(getCanvasWidth(), getCanvasHeight(), viewportSize);

        return Math.max(getMinScale(fitScale), Math.min(value, getMaxScale(fitScale)));
    }

    function getContainPanBounds(canvasWidth: number, canvasHeight: number, viewportSize: ImageTypes.ViewportSize) {
        const radians = configValues.rotation * Math.PI / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const viewportWidth = viewportSize.width * Math.abs(cos) + viewportSize.height * Math.abs(sin);
        const viewportHeight = viewportSize.width * Math.abs(sin) + viewportSize.height * Math.abs(cos);

        return {
            cos: cos,
            sin: sin,
            maxX: Math.max(0, (canvasWidth * configValues.zoom - viewportWidth) / 2),
            maxY: Math.max(0, (canvasHeight * configValues.zoom - viewportHeight) / 2),
        };
    }

    // Clamp against the image edges in its rotated axes; center axes too small to cover the viewport.
    function clampPan() {
        if (configValues.panBounds === "free") return;

        const bounds = getContainPanBounds(getCanvasWidth(), getCanvasHeight(), getViewportSize());
        const localX = configValues.pan.x * bounds.cos + configValues.pan.y * bounds.sin;
        const localY = configValues.pan.y * bounds.cos - configValues.pan.x * bounds.sin;
        const clampedX = Math.max(-bounds.maxX, Math.min(localX, bounds.maxX));
        const clampedY = Math.max(-bounds.maxY, Math.min(localY, bounds.maxY));

        if (clampedX === localX && clampedY === localY) {
            return;
        }

        configValues.pan.x = clampedX * bounds.cos - clampedY * bounds.sin;
        configValues.pan.y = clampedX * bounds.sin + clampedY * bounds.cos;
    }

    // Re-apply the fit for automatic views; preserve manual navigation within the current limits.
    function applyFitIfFitted() {
        if (fitted) {
            applyFit();
        } else {
            configValues.zoom = clampScale(configValues.zoom);

            clampPan();
        }
    }

    function getTransform() {
        const scaleX = configValues.flipHorizontalEnabled ? -configValues.zoom : configValues.zoom;
        const scaleY = configValues.flipVerticalEnabled ? -configValues.zoom : configValues.zoom;

        return `translate(${getRoundedValue(configValues.pan.x, 2)}px, ${getRoundedValue(configValues.pan.y, 2)}px) rotate(${getRoundedValue(configValues.rotation, 2)}deg) scale(${getRoundedValue(scaleX, 4)}, ${getRoundedValue(scaleY, 4)})`;
    }

    // endregion

    // region --- Coordinate Conversion --------------------------------------------------------------------------------
    function getCanvasPoint(x: number, y: number) {
        const nextX = Number(x);
        const nextY = Number(y);

        if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
            throw new TypeError(`createImage: viewport.element coordinates must be finite numbers.`);
        }

        const viewportSize = getViewportSize();
        const scaleX = configValues.flipHorizontalEnabled ? -configValues.zoom : configValues.zoom;
        const scaleY = configValues.flipVerticalEnabled ? -configValues.zoom : configValues.zoom;
        const radians = configValues.rotation * Math.PI / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const px = nextX - viewportSize.width / 2 - configValues.pan.x;
        const py = nextY - viewportSize.height / 2 - configValues.pan.y;

        return {
            x: getCanvasWidth() / 2 + (px * cos + py * sin) / scaleX,
            y: getCanvasHeight() / 2 + (py * cos - px * sin) / scaleY,
        };
    }

    function getViewportPoint(x: number, y: number) {
        const nextX = Number(x);
        const nextY = Number(y);

        if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
            throw new TypeError(`createImage: canvas coordinates must be finite numbers.`);
        }

        const viewportSize = getViewportSize();
        const scaleX = configValues.flipHorizontalEnabled ? -configValues.zoom : configValues.zoom;
        const scaleY = configValues.flipVerticalEnabled ? -configValues.zoom : configValues.zoom;
        const radians = configValues.rotation * Math.PI / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const px = (nextX - getCanvasWidth() / 2) * scaleX;
        const py = (nextY - getCanvasHeight() / 2) * scaleY;

        return {
            x: viewportSize.width / 2 + configValues.pan.x + px * cos - py * sin,
            y: viewportSize.height / 2 + configValues.pan.y + px * sin + py * cos,
        };
    }

    function getLayerPoint(id: string, x: number, y: number) {
        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        const nextX = Number(x);
        const nextY = Number(y);

        if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
            throw new TypeError(`createImage: canvas coordinates must be finite numbers.`);
        }

        const transform = layer.transform;
        const scaleX = transform.flipX ? -transform.scaleX : transform.scaleX;
        const scaleY = transform.flipY ? -transform.scaleY : transform.scaleY;
        const radians = transform.rotation * Math.PI / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const px = nextX - transform.x;
        const py = nextY - transform.y;

        const point = {
            x: (px * cos + py * sin) / scaleX,
            y: (py * cos - px * sin) / scaleY,
        };

        if (!transform.perspective) return point;

        const matrix = getLayerPerspectiveTransform(layer, true);

        if (!matrix) return false;

        return getLayerPerspectivePoint(matrix, point.x, point.y);
    }

    function getLayerCanvasPoint(id: string, x: number, y: number) {
        const layer = layers.find(function (layer) {
            return layer.id === id;
        });

        if (!layer) return false;

        const nextX = Number(x);
        const nextY = Number(y);

        if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
            throw new TypeError(`createImage: layer coordinates must be finite numbers.`);
        }

        const transform = layer.transform;
        let point: { x: number, y: number } | false = {
            x: nextX,
            y: nextY,
        };

        if (transform.perspective) {
            const matrix = getLayerPerspectiveTransform(layer);

            if (!matrix) return false;

            point = getLayerPerspectivePoint(matrix, nextX, nextY);
            if (!point) return false;
        }

        const scaleX = transform.flipX ? -transform.scaleX : transform.scaleX;
        const scaleY = transform.flipY ? -transform.scaleY : transform.scaleY;
        const radians = transform.rotation * Math.PI / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const px = point.x * scaleX;
        const py = point.y * scaleY;

        return {
            x: transform.x + px * cos - py * sin,
            y: transform.y + px * sin + py * cos,
        };
    }

    function getLayerPerspectiveTransform(layer: ImageTypes.LayerState, inverse: boolean = false): number[] | null {
        const source = layer.source;

        if (typeof source === "string") return null;

        let width = "width" in source && typeof source.width === "number" ? source.width : NaN;
        let height = "height" in source && typeof source.height === "number" ? source.height : NaN;

        if ("naturalWidth" in source) {
            width = source.naturalWidth;
            height = source.naturalHeight;
        }

        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
            return null;
        }

        const { topLeft: topLeft, topRight: topRight, bottomRight: bottomRight, bottomLeft: bottomLeft } = (layer.transform.perspective) as ImageLayerPerspective;
        const dx1 = topRight.x - bottomRight.x;
        const dx2 = bottomLeft.x - bottomRight.x;
        const dx3 = topLeft.x - topRight.x + bottomRight.x - bottomLeft.x;
        const dy1 = topRight.y - bottomRight.y;
        const dy2 = bottomLeft.y - bottomRight.y;
        const dy3 = topLeft.y - topRight.y + bottomRight.y - bottomLeft.y;
        let g = 0;
        let h = 0;

        if (dx3 || dy3) {
            const denominator = dx1 * dy2 - dx2 * dy1;

            if (!denominator || !Number.isFinite(denominator)) {
                return null;
            }

            g = (dx3 * dy2 - dx2 * dy3) / denominator;
            h = (dx1 * dy3 - dx3 * dy1) / denominator;
        }

        // Map the native source rectangle to the four local destination corners.
        const a = (topRight.x - topLeft.x + g * topRight.x) / width;
        const b = (bottomLeft.x - topLeft.x + h * bottomLeft.x) / height;
        const c = topLeft.x;
        const d = (topRight.y - topLeft.y + g * topRight.y) / width;
        const e = (bottomLeft.y - topLeft.y + h * bottomLeft.y) / height;
        const f = topLeft.y;

        g /= width;
        h /= height;

        const matrix = [a, b, c, d, e, f, g, h, 1];
        const determinant = a * (e - f * h) - b * (d - f * g) + c * (d * h - e * g);

        if (!matrix.every(function (value) {
            return Number.isFinite(value);
        }) || !Number.isFinite(determinant) || !determinant) {
            return null;
        }

        if (!inverse) return matrix;

        const result = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(function (value) {
            return value / determinant;
        });

        return result.every(function (value) {
            return Number.isFinite(value);
        })
            ? result
            : null;
    }

    function getLayerPerspectivePoint(matrix: number[], x: number, y: number) {
        const denominator = matrix[6] * x + matrix[7] * y + matrix[8];

        if (!denominator || !Number.isFinite(denominator)) {
            return false;
        }

        const nextX = (matrix[0] * x + matrix[1] * y + matrix[2]) / denominator;
        const nextY = (matrix[3] * x + matrix[4] * y + matrix[5]) / denominator;

        if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
            return false;
        }

        return {
            x: nextX,
            y: nextY,
        };
    }

    // endregion

    // region --- Zoom Controls ----------------------------------------------------------------------------------------
    function setZoom(value: number) {
        if (destroyed) return false;

        return applyZoomAt(parseScale(value), 0, 0); // absolute scale, around the viewport centre
    }

    function zoomIn(factor: number | undefined = configValues.zoomStep) {
        if (destroyed) return false;

        return applyZoomAt(configValues.zoom * parseZoomFactor(factor), 0, 0);
    }

    function zoomOut(factor: number | undefined = configValues.zoomStep) {
        if (destroyed) return false;

        return applyZoomAt(configValues.zoom / parseZoomFactor(factor), 0, 0);
    }

    // Zoom to a scale while keeping the content under (clientX, clientY) fixed — the wheel/pinch behaviour.
    function zoomToPoint(value: number, clientX: number, clientY: number) {
        if (destroyed) return false;

        return applyZoomToPoint(value, clientX, clientY);
    }

    function applyZoomToPoint(value: number, clientX: number, clientY: number, deferred: boolean = false) {
        const viewportSize = getViewportSize();
        const px = Number(clientX) - viewportSize.centerX;
        const py = Number(clientY) - viewportSize.centerY;

        if (!Number.isFinite(px) || !Number.isFinite(py)) {
            return false;
        }

        return applyZoomAt(parseScale(value), px, py, deferred);
    }

    // Scale around a viewport-relative point, then follow any pinch midpoint movement before clamping.
    function applyZoomAt(nextScale: number, px: number, py: number, deferred: boolean = false, deltaX: number = 0, deltaY: number = 0) {
        const clamped = clampScale(nextScale);
        const scaleChanged = Math.abs(clamped - configValues.zoom) >= 0.00001;

        if (!scaleChanged && !deltaX && !deltaY) {
            return false;
        }

        const previousX = configValues.pan.x;
        const previousY = configValues.pan.y;
        const ratio = scaleChanged ? clamped / configValues.zoom : 1;

        configValues.pan.x = px - (px - configValues.pan.x) * ratio + deltaX;
        configValues.pan.y = py - (py - configValues.pan.y) * ratio + deltaY;
        if (scaleChanged) configValues.zoom = clamped;

        clampPan();

        if (!scaleChanged && configValues.pan.x === previousX && configValues.pan.y === previousY) {
            return false;
        }

        fitted = false;

        if (deferred) {
            notifyFrame();
        } else {
            notify();
        }

        return true;
    }

    function parseScale(value: number) {
        const next = Number(value);

        if (!Number.isFinite(next) || next <= 0) {
            throw new TypeError(`createImage: viewport.zoom.value scale must be a positive number.`);
        }

        return next;
    }

    function parseZoomFactor(value: number) {
        const factor = Number(value);

        if (!Number.isFinite(factor) || factor <= 0) {
            throw new TypeError(`createImage: the viewport.zoom.value factor must be a positive number.`);
        }

        return factor;
    }

    // endregion

    // region --- Fit Controls -----------------------------------------------------------------------------------------
    // Set the view to the current fit mode: contain fits the whole image, cover fills, actual is 1:1. Recenters.
    function applyFit() {
        const canvasWidth = getCanvasWidth();
        const canvasHeight = getCanvasHeight();
        const viewportSize = getViewportSize();

        if (configValues.fitMode === "actual") {
            configValues.zoom = clampScale(1);
        } else if (configValues.fitMode === "cover") {
            configValues.zoom = clampScale(getFillScale(canvasWidth, canvasHeight, viewportSize));
        } else {
            configValues.zoom = clampScale(getFitScale(canvasWidth, canvasHeight, viewportSize));
        }

        configValues.pan.x = 0;
        configValues.pan.y = 0;
        fitted = true;
    }

    function setFitMode(mode: ImageFitMode) {
        if (destroyed) return false;

        if (!["contain", "cover", "actual"].includes(mode)) {
            throw new TypeError(`createImage: fit mode must be 'contain', 'cover', or 'actual'.`);
        }

        const previousMode = configValues.fitMode;
        const previousScale = configValues.zoom;
        const previousX = configValues.pan.x;
        const previousY = configValues.pan.y;

        configValues.fitMode = mode;

        applyFit();

        if (configValues.fitMode !== previousMode || configValues.zoom !== previousScale || configValues.pan.x !== previousX || configValues.pan.y !== previousY) {
            notify();
        }

        return true;
    }

    function setActualSize() {
        if (destroyed) return false;

        return applyZoomAt(1, 0, 0);
    }

    // Reset the whole view — fit, no rotation, no flip, centred. The keyboard "0" / start-over action.
    function reset() {
        if (destroyed) return false;

        const previousRotation = configValues.rotation;
        const previousFlipX = configValues.flipHorizontalEnabled;
        const previousFlipY = configValues.flipVerticalEnabled;
        const previousScale = configValues.zoom;
        const previousX = configValues.pan.x;
        const previousY = configValues.pan.y;

        configValues.rotation = 0;
        configValues.flipHorizontalEnabled = false;
        configValues.flipVerticalEnabled = false;

        applyFit();

        if (configValues.rotation !== previousRotation || configValues.flipHorizontalEnabled !== previousFlipX || configValues.flipVerticalEnabled !== previousFlipY || configValues.zoom !== previousScale || configValues.pan.x !== previousX || configValues.pan.y !== previousY) {
            notify();
        }

        return true;
    }

    function getFitMode() {
        return configValues.fitMode;
    }

    function isFitted() {
        const fitScale = getFitScale(getCanvasWidth(), getCanvasHeight(), getViewportSize());

        return Math.abs(configValues.zoom - fitScale) < 0.0001;
    }

    function isActualSize() {
        return Math.abs(configValues.zoom - 1) < 0.0001;
    }

    function isZoomed() {
        return !isFitted();
    }

    // endregion

    // region --- Pan Controls -----------------------------------------------------------------------------------------
    function setPan(x: number, y: number) {
        if (destroyed) return false;

        const nextX = Number(x);
        const nextY = Number(y);

        if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
            throw new TypeError(`createImage: viewport.pan.offset offsets must be finite numbers.`);
        }

        const previousX = configValues.pan.x;
        const previousY = configValues.pan.y;

        configValues.pan.x = nextX;
        configValues.pan.y = nextY;

        clampPan();

        if (configValues.pan.x !== previousX || configValues.pan.y !== previousY) {
            fitted = false;

            notify();
        }

        return true;
    }

    // Shift the pan by a screen-space delta (used by drag and the arrow keys). Returns whether anything moved.
    function applyScreenPan(deltaX: number, deltaY: number) {
        const beforeX = configValues.pan.x;
        const beforeY = configValues.pan.y;

        configValues.pan.x += deltaX;
        configValues.pan.y += deltaY;

        clampPan();

        if (configValues.pan.x === beforeX && configValues.pan.y === beforeY) {
            return false;
        }

        fitted = false;

        notifyFrame();

        return true;
    }

    // endregion

    // region --- Rotation Controls ------------------------------------------------------------------------------------
    function setRotation(degrees: number) {
        if (destroyed) return false;

        const next = Number(degrees);

        if (!Number.isFinite(next)) {
            throw new TypeError(`createImage: viewport.rotation.value must be a finite number of degrees.`);
        }

        const previousRotation = configValues.rotation;
        const previousScale = configValues.zoom;
        const previousX = configValues.pan.x;
        const previousY = configValues.pan.y;

        configValues.rotation = ((next % 360) + 360) % 360; // normalise into [0, 360)

        applyFitIfFitted(); // preserve the current view within the limits of the rotated bounds

        if (configValues.rotation !== previousRotation || configValues.zoom !== previousScale || configValues.pan.x !== previousX || configValues.pan.y !== previousY) {
            notify();
        }

        return true;
    }

    function rotateClockwise() {
        if (destroyed) return false;

        return setRotation(configValues.rotation + configValues.rotationStep);
    }

    function rotateCounterClockwise() {
        if (destroyed) return false;

        return setRotation(configValues.rotation - configValues.rotationStep);
    }

    // endregion

    // region --- Flip Controls ----------------------------------------------------------------------------------------
    function setFlipHorizontal(enabled: boolean) {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: flip must be a boolean.`);
        }

        if (configValues.flipHorizontalEnabled === enabled) {
            return true;
        }

        configValues.flipHorizontalEnabled = enabled;

        notify();

        return true;
    }

    function setFlipVertical(enabled: boolean) {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: flip must be a boolean.`);
        }

        if (configValues.flipVerticalEnabled === enabled) {
            return true;
        }

        configValues.flipVerticalEnabled = enabled;

        notify();

        return true;
    }

    function toggleFlipHorizontal() {
        return setFlipHorizontal(!configValues.flipHorizontalEnabled);
    }

    function toggleFlipVertical() {
        return setFlipVertical(!configValues.flipVerticalEnabled);
    }

    // endregion

    // region --- Fullscreen Controls ----------------------------------------------------------------------------------
    let fullscreenPending = 0;
    let fullscreenActive = isFullscreenActive();

    function handleFullscreenChange() {
        if (destroyed) return;

        const active = isFullscreenActive();

        if (fullscreenActive === active) {
            configuration.sync();

            return;
        }

        fullscreenActive = active;

        notify();
    }

    function isFullscreenSupported() {
        return Boolean(configValues.viewport.requestFullscreen || configValues.viewport.webkitRequestFullscreen);
    }

    function getFullscreenElement() {

        // The document retargets fullscreen elements inside Shadow DOM to their host.
        const root = configValues.viewport.getRootNode?.();
        const fullscreenElement = root && "fullscreenElement" in root ? root.fullscreenElement : null;

        return fullscreenElement || ownerDocument.fullscreenElement || ownerDocument.webkitFullscreenElement || null;
    }

    function isFullscreenActive() {
        return getFullscreenElement() === configValues.viewport;
    }

    async function enterFullscreen() {
        if (destroyed) return false;
        if (!isFullscreenSupported()) return false;
        if (isFullscreenActive()) return true;

        fullscreenPending++;

        try {
            if (configValues.viewport.requestFullscreen) {
                await configValues.viewport.requestFullscreen();
            } else if (configValues.viewport.webkitRequestFullscreen) {
                await configValues.viewport.webkitRequestFullscreen();
            } else {
                return false;
            }
        } catch {
            return false;
        } finally {
            fullscreenPending--;

            configuration.sync();
        }

        if (destroyed) return false;

        handleFullscreenChange();

        return true;
    }

    async function exitFullscreen() {
        if (destroyed) return false;
        if (!isFullscreenActive()) return true;

        fullscreenPending++;

        try {
            if (ownerDocument.exitFullscreen) {
                await ownerDocument.exitFullscreen();
            } else if (ownerDocument.webkitExitFullscreen) {
                await ownerDocument.webkitExitFullscreen();
            } else {
                return false;
            }
        } catch {
            return false;
        } finally {
            fullscreenPending--;

            configuration.sync();
        }

        if (destroyed) return false;

        handleFullscreenChange();

        return true;
    }

    function toggleFullscreen() {
        if (isFullscreenActive()) {
            void exitFullscreen();
        } else {
            void enterFullscreen();
        }
    }

    // endregion

    // region --- Sources ----------------------------------------------------------------------------------------------
    let loaded = false;
    let hasError = false;
    let errorMessage = "";
    let loadedSource = "";
    let loadedWidth = 0;
    let loadedHeight = 0;

    function getSource() {
        return image.currentSrc || image.src || "";
    }

    function isLoading() {
        return Boolean(getSource()) && !loaded && !hasError;
    }

    function isLoaded() {
        return loaded;
    }

    function setSource(value: string) {
        if (image.getAttribute("src") === value) return;

        applySource(value);
        notify();
    }

    function applySource(nextSource: string) {
        loaded = false;
        hasError = false;
        errorMessage = "";

        if (nextSource) {
            image.src = nextSource;
        } else {
            image.removeAttribute("src");
        }
    }

    function retry() {
        if (destroyed) return false;

        const currentSource = image.getAttribute("src");

        if (!currentSource) return false;

        const changed = loaded || hasError;

        applySource(currentSource); // re-assign the src to re-run the load cycle

        if (changed) notify();

        return true;
    }

    // endregion

    // region --- Pointer Controls -------------------------------------------------------------------------------------
    const doubleTapDelay = 300;
    const tapMoveTolerance = 8; // px of movement below which a press still counts as a tap, not a drag
    const activePointers: Map<number, { x: number, y: number }> = new Map(); // pointerId → last client position, so drag/pinch can measure deltas
    let pinchDistance = 0; // distance between the two pinch pointers on the previous move
    let pointerMoved = false; // whether the gesture has moved beyond the tap tolerance
    let pointerDownPosition: { x: number, y: number } | null = null; // where a single-pointer press started, for tap detection
    let lastTap: { x: number, y: number, time: number } | null = null; // the previous tap, for double-tap detection

    function handleImageDragStart(event: DragEvent) {
        if (destroyed || activePointers.size !== 1 || !isDragPanEnabled()) {
            return;
        }

        if (!isPanAvailable(getCanvasWidth(), getCanvasHeight(), getViewportSize())) {
            return;
        }

        event.preventDefault(); // keep native image dragging from cancelling the active pan
    }

    function handlePointerDown(event: PointerEvent) {
        if (destroyed) return;

        if (event.defaultPrevented || (event.pointerType === "mouse" && event.button !== 0) || (!isDragPanEnabled() && !isPinchZoomEnabled() && !isDoubleClickZoomEnabled())) {
            lastTap = null;
            pointerDownPosition = null;
            return;
        }

        // Preserve clicks and editing on controls, including their nested text and icons.
        for (const target of event.composedPath()) {
            if (target === configValues.viewport) break;

            const element = target as HTMLElement;

            if (element.isContentEditable || ["BUTTON", "A", "LABEL", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"].includes(element.tagName?.toUpperCase())) {
                lastTap = null;
                pointerDownPosition = null;
                return;
            }
        }

        activePointers.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });

        if (activePointers.size === 1) {
            pointerMoved = false;
            pointerDownPosition = {
                x: event.clientX,
                y: event.clientY,
            };
        }

        if (activePointers.size === 2) {
            lastTap = null;
            pinchDistance = getPinchDistance();
        }

        if (typeof configValues.viewport.setPointerCapture === "function") {
            try {
                configValues.viewport.setPointerCapture(event.pointerId);
            } catch {
            }
        }
    }

    function handlePointerMove(event: PointerEvent) {
        if (destroyed) return;

        const pointer = activePointers.get(event.pointerId);

        if (!pointer) return;

        const previousMidpoint = activePointers.size === 2 ? getPinchMidpoint() : null;
        const deltaX = event.clientX - pointer.x;
        const deltaY = event.clientY - pointer.y;

        pointer.x = event.clientX;
        pointer.y = event.clientY;

        if (pointerDownPosition && (Math.abs(event.clientX - pointerDownPosition.x) > tapMoveTolerance || Math.abs(event.clientY - pointerDownPosition.y) > tapMoveTolerance)) {
            pointerMoved = true;
            lastTap = null;
        }

        // Two pointers: pinch-zoom around the midpoint.
        if (activePointers.size === 2) {
            if (!isPinchZoomEnabled()) return;

            const nextDistance = getPinchDistance();

            if (previousMidpoint && pinchDistance > 0 && nextDistance > 0) {
                const midpoint = getPinchMidpoint();
                const viewportSize = getViewportSize();

                applyZoomAt(
                    configValues.zoom * (nextDistance / pinchDistance),
                    previousMidpoint.x - viewportSize.centerX,
                    previousMidpoint.y - viewportSize.centerY,
                    true,
                    midpoint.x - previousMidpoint.x,
                    midpoint.y - previousMidpoint.y,
                );
            }

            pinchDistance = nextDistance;

            event.preventDefault();

            return;
        }

        // One pointer: drag to pan, only while there's overflow to move within.
        if (activePointers.size === 1 && isDragPanEnabled() && isPanAvailable(getCanvasWidth(), getCanvasHeight(), getViewportSize())) {
            applyScreenPan(deltaX, deltaY);
            event.preventDefault();
        }
    }

    function handlePointerUp(event: PointerEvent) {
        if (destroyed || !activePointers.has(event.pointerId)) {
            return;
        }

        if (event.type === "lostpointercapture" && event.target !== configValues.viewport) {
            return;
        }

        const wasSinglePointer = activePointers.size === 1;

        activePointers.delete(event.pointerId);

        pinchDistance = activePointers.size === 2 ? getPinchDistance() : 0;

        if (event.type !== "lostpointercapture" && typeof configValues.viewport.releasePointerCapture === "function") {
            try {
                configValues.viewport.releasePointerCapture(event.pointerId);
            } catch {
            }
        }

        // Cancellation interrupts the tap sequence; only a completed, unmoved press can count as a tap.
        if (event.type !== "pointerup") {
            lastTap = null;
        } else if (wasSinglePointer && !pointerMoved && pointerDownPosition) {
            handleTap(event.clientX, event.clientY);
        }

        pointerDownPosition = null;

        configuration.sync();
    }

    function handleTap(clientX: number, clientY: number) {
        if (!isDoubleClickZoomEnabled()) {
            lastTap = null;
            return;
        }

        const now = Date.now();

        if (lastTap && now - lastTap.time <= doubleTapDelay && Math.abs(clientX - lastTap.x) <= tapMoveTolerance * 3 && Math.abs(clientY - lastTap.y) <= tapMoveTolerance * 3) {
            lastTap = null;

            toggleZoomAt(clientX, clientY); // double-tap: toggle fit ⇄ actual at the tapped point

            return;
        }

        lastTap = {
            x: clientX,
            y: clientY,
            time: now,
        };
    }

    // Double-click/tap: when not at actual size, jump to 1:1 at the point; otherwise drop back to fit.
    function toggleZoomAt(clientX: number, clientY: number) {
        if (isActualSize()) {
            setFitMode("contain");

            return;
        }

        zoomToPoint(1, clientX, clientY);
    }

    function handleWheel(event: WheelEvent) {
        if (destroyed || !isWheelZoomEnabled()) return;
        if (event.deltaY === 0) return;

        event.preventDefault();

        const direction = event.deltaY < 0 ? 1 : -1;

        applyZoomToPoint(configValues.zoom * Math.pow(configValues.zoomStep, direction), event.clientX, event.clientY, true);
    }

    function getPinchDistance() {
        const points = Array.from(activePointers.values());

        if (points.length < 2) return 0;

        return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    }

    function getPinchMidpoint() {
        const points = Array.from(activePointers.values());

        return {
            x: (points[0].x + points[1].x) / 2,
            y: (points[0].y + points[1].y) / 2,
        };
    }

    function isWheelZoomEnabled() {
        return configValues.wheelZoomEnabled;
    }

    function isDragPanEnabled() {
        return configValues.dragPanEnabled;
    }

    function isPinchZoomEnabled() {
        return configValues.pinchZoomEnabled;
    }

    function isDoubleClickZoomEnabled() {
        return configValues.doubleClickZoomEnabled;
    }

    function clearPointerGesture() {
        const ids = Array.from(activePointers.keys());

        activePointers.clear();

        pinchDistance = 0;
        pointerMoved = false;
        pointerDownPosition = null;
        lastTap = null;

        for (const id of ids) {
            try {
                configValues.viewport.releasePointerCapture?.(id);
            } catch {
            }
        }
    }

    // endregion

    // region --- Keyboard Shortcuts -----------------------------------------------------------------------------------
    function setKeyboardShortcuts(enabled: boolean) {
        if (destroyed) return false;

        if (typeof enabled !== "boolean") {
            throw new TypeError(`createImage: keyboard shortcuts must be a boolean.`);
        }

        if (isKeyboardShortcutsEnabled() === enabled) {
            return true;
        }

        configValues.keyboardShortcutsEnabled = enabled;
        return true;
    }

    function isKeyboardShortcutsEnabled() {
        return configValues.keyboardShortcutsEnabled;
    }

    function listKeyboardShortcuts() {
        return [
            {
                id: "zoom-in",
                keys: ["+", "="],
                message: "Zoom in",
            },
            {
                id: "zoom-out",
                keys: ["-"],
                message: "Zoom out",
            },
            {
                id: "rotate-clockwise",
                keys: ["r"],
                message: "Rotate clockwise",
            },
            {
                id: "rotate-counter-clockwise",
                keys: ["R"],
                message: "Rotate counter-clockwise",
            },
            {
                id: "toggle-fullscreen",
                keys: ["f"],
                message: "Enter or exit fullscreen",
            },
            {
                id: "reset",
                keys: ["0"],
                message: "Reset the view",
            },
        ];
    }

    function handleKeyboardShortcut(event: KeyboardEvent) {
        if (destroyed || !isKeyboardShortcutsEnabled()) {
            return;
        }

        if (shouldIgnoreKeyboardShortcut(event)) return;

        if (event.key === "+" || event.key === "=") {
            zoomIn();
            event.preventDefault();

            return;
        }

        if (event.key === "-") {
            zoomOut();
            event.preventDefault();

            return;
        }

        if (event.key === "r") {
            rotateClockwise();
            event.preventDefault();

            return;
        }

        if (event.key === "R") {
            rotateCounterClockwise();
            event.preventDefault();

            return;
        }

        if (event.key === "f") {
            toggleFullscreen();
            event.preventDefault();

            return;
        }

        if (event.key === "0") {
            reset();
            event.preventDefault();
        }
    }

    function shouldIgnoreKeyboardShortcut(event: KeyboardEvent) {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
            return true;
        }

        // Shadow DOM retargets event.target to the host; the composed path still identifies editable controls.
        for (const target of event.composedPath()) {
            const element = target as HTMLElement;

            if (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName?.toUpperCase())) {
                return true;
            }

            if (target === configValues.viewport) break;
        }

        return false;
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy() {
        if (destroyed) return;

        clearPointerGesture();

        destroyed = true; // make future work and future destroy calls harmless

        cleanups.forEach(function (cleanup) {
            cleanup();
        });

        cleanups.length = 0; // release references to the cleanup functions and their event targets

        notifier.destroy();
        subscriptions.clear();

        cachedDocumentSnapshot = null;
        cachedDocumentRevision = -1;
        cachedOperationSnapshots = new WeakMap();
        lastNotificationState = null;
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        retry: retry,
        setCanvasSize: setCanvasSize,
        resizeDocument: setDocumentSize,
        addLayer: addLayer,
        resolveLayerSource: resolveLayerSource,
        removeLayer: removeLayer,
        rasterizeLayer: applyLayerRasterization,
        setLayerVisibility: setLayerVisibility,
        setLayerOpacity: setLayerOpacity,
        setLayerTransform: setLayerTransform,
        resizeLayer: setLayerSize,
        setLayerPerspective: setLayerPerspective,
        clearLayerPerspective: clearLayerPerspective,
        createLayerMask: createLayerMask,
        removeLayerMask: removeLayerMask,
        setLayerMaskEnabled: setLayerMaskEnabled,
        addLayerMaskOperation: addLayerMaskOperation,
        undoLayerMask: applyPreviousLayerMask,
        redoLayerMask: applyNextLayerMask,
        canUndoLayerMask: hasPreviousLayerMask,
        canRedoLayerMask: hasNextLayerMask,
        createLayerAdjustments: createLayerAdjustments,
        removeLayerAdjustments: removeLayerAdjustments,
        setLayerAdjustment: setLayerAdjustment,
        setLayerAdjustmentsEnabled: setLayerAdjustmentsEnabled,
        createLayerLiquify: createLayerLiquify,
        removeLayerLiquify: removeLayerLiquify,
        setLayerLiquifyEnabled: setLayerLiquifyEnabled,
        addLayerLiquifyOperation: addLayerLiquifyOperation,
        undoLayerLiquify: applyPreviousLayerLiquify,
        redoLayerLiquify: applyNextLayerLiquify,
        canUndoLayerLiquify: hasPreviousLayerLiquify,
        canRedoLayerLiquify: hasNextLayerLiquify,
        createLayerPaint: createLayerPaint,
        removeLayerPaint: removeLayerPaint,
        setLayerPaintEnabled: setLayerPaintEnabled,
        addLayerPaintOperation: addLayerPaintOperation,
        undoLayerPaint: applyPreviousLayerPaint,
        redoLayerPaint: applyNextLayerPaint,
        canUndoLayerPaint: hasPreviousLayerPaint,
        canRedoLayerPaint: hasNextLayerPaint,
        createLayerRetouch: createLayerRetouch,
        removeLayerRetouch: removeLayerRetouch,
        setLayerRetouchEnabled: setLayerRetouchEnabled,
        addLayerRetouchOperation: addLayerRetouchOperation,
        undoLayerRetouch: applyPreviousLayerRetouch,
        redoLayerRetouch: applyNextLayerRetouch,
        canUndoLayerRetouch: hasPreviousLayerRetouch,
        canRedoLayerRetouch: hasNextLayerRetouch,
        moveLayer: setLayerIndex,
        setSelection: setSelection,
        clearSelection: clearSelection,
        setCrop: setCrop,
        clearCrop: clearCrop,
        setStraighten: setStraighten,
        resetStraighten: resetStraighten,
        undo: applyPreviousDocumentState,
        redo: applyNextDocumentState,
        canUndo: hasPreviousDocumentState,
        canRedo: hasNextDocumentState,
        beginTransaction: startTransaction,
        commitTransaction: applyTransaction,
        cancelTransaction: revokeTransaction,
        serialize: getSerializedDocument,
        load: load,
        render: applyRender,
        renderPreview: applyPreviewRender,
        exportImage: createExport,
        pickColor: getColorAt,
        viewportToCanvas: getCanvasPoint,
        canvasToViewport: getViewportPoint,
        canvasToLayer: getLayerPoint,
        layerToCanvas: getLayerCanvasPoint,
        zoomIn: zoomIn,
        zoomOut: zoomOut,
        zoomToPoint: zoomToPoint,
        actualSize: setActualSize,
        reset: reset,
        rotateClockwise: rotateClockwise,
        rotateCounterClockwise: rotateCounterClockwise,
        toggleFlipHorizontal: toggleFlipHorizontal,
        toggleFlipVertical: toggleFlipVertical,
        enterFullscreen: enterFullscreen,
        exitFullscreen: exitFullscreen,
        toggleFullscreen: toggleFullscreen,
        listKeyboardShortcuts: listKeyboardShortcuts,
        destroy: destroy,
    };
}

function getRoundedValue(value: number, places: number) {
    const factor = Math.pow(10, places);

    return Math.round(value * factor) / factor;
}

const configurationLayout = {
    viewport: {
        path: ["viewport", "element"],
    },
    src: {
        path: ["src"],
    },
    canvasWidth: {
        path: ["document", "width"],
    },
    canvasHeight: {
        path: ["document", "height"],
    },
    canvasBackgroundColor: {
        path: ["document", "background"],
    },
    fitMode: {
        path: ["viewport", "fit"],
    },
    zoom: {
        path: ["viewport", "zoom", "value"],
    },
    pan: {
        path: ["viewport", "pan", "offset"],
        keys: ["x", "y"],
        defaults: {
            x: 0,
            y: 0,
        },
    },
    rotation: {
        path: ["viewport", "rotation", "value"],
    },
    flipHorizontalEnabled: {
        path: ["viewport", "flip", "horizontal", "enabled"],
    },
    flipVerticalEnabled: {
        path: ["viewport", "flip", "vertical", "enabled"],
    },
    minZoom: {
        path: ["viewport", "zoom", "min"],
    },
    maxZoom: {
        path: ["viewport", "zoom", "max"],
    },
    zoomStep: {
        path: ["viewport", "zoom", "step"],
    },
    panBounds: {
        path: ["viewport", "pan", "bounds"],
    },
    rotationStep: {
        path: ["viewport", "rotation", "step"],
    },
    wheelZoomEnabled: {
        path: ["viewport", "zoom", "wheel", "enabled"],
    },
    dragPanEnabled: {
        path: ["viewport", "pan", "dragPan", "enabled"],
    },
    pinchZoomEnabled: {
        path: ["viewport", "zoom", "pinch", "enabled"],
    },
    doubleClickZoomEnabled: {
        path: ["viewport", "zoom", "doubleClick", "enabled"],
    },
    keyboardShortcutsEnabled: {
        path: ["shortcuts", "enabled"],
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
