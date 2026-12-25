import { createMergedProperties } from "#headless/core/merge-properties.js";
import { callConsumer, createErrorReporter, createNotifier, createReactiveConfig } from "lib-strata/headless/core";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { CanvasShapeChange, CanvasPulseConfig, CanvasAnnotationTextConfig, CanvasLabelEditing, CanvasAnnotation, CanvasAnnotationObstacle, CanvasAnnotationIndex, CanvasAnnotationLayout, CanvasAnnotationCache, CanvasAnnotationPlacement, CanvasShapeLabel, CanvasOverlapFailure, CanvasOverlapBudget, CanvasPolygonGeometry, CanvasEllipseGeometry, CanvasPolygonMergeSegment, CanvasLineSegment, CanvasLineGraphEdge, CanvasLineGraphStep, CanvasLineFace, CanvasLineTopology, CanvasMeasurementConfig, CanvasMeasurementUnit, CanvasMeasurement, CanvasTool, CanvasHandle, CanvasInteraction, CanvasPoint, CanvasStrokePoint, CanvasStrokePaintCache, CanvasBounds, CanvasCamera, CanvasStyle, CanvasShapesConfig, CanvasConfigSnapshot, CanvasBinding, CanvasShape, CanvasShapeConfig, CanvasShapeUpdate, CanvasGroup, CanvasDocumentInput, CanvasSerializedDocument, CanvasSnapLine, CanvasState, CanvasExportOptions, CanvasOptions, CanvasReactiveConfig, CanvasConfigValues, CanvasEngine, CanvasSnapshot, CanvasGesture, CanvasLineDraft, CanvasPolygonIntersection, CanvasPolygonSplit } from "#headless/canvas/types.js";

export type {
    CanvasPulseConfig,
    CanvasAnnotationTextConfig,
    CanvasMeasurementConfig,
    CanvasMeasurementUnit,
    CanvasMeasurement,
    CanvasTool,
    CanvasJson,
    CanvasHandle,
    CanvasInteraction,
    CanvasPoint,
    CanvasStrokePoint,
    CanvasBounds,
    CanvasCamera,
    CanvasStyle,
    CanvasViewportConfig,
    CanvasToolsConfig,
    CanvasShapesConfig,
    CanvasConfigSnapshot,
    CanvasBinding,
    CanvasShape,
    CanvasShapeConfig,
    CanvasShapeUpdate,
    CanvasGroup,
    CanvasSerializedDocument,
    CanvasDocumentInput,
    CanvasError,
    CanvasSnapLine,
    CanvasLineDraft,
    CanvasState,
    CanvasConfig,
    CanvasReactiveConfig,
    CanvasExportOptions,
    CanvasOptions,
    CanvasEngine,
} from "#headless/canvas/types.js";

export function createCanvas(options: CanvasOptions): CanvasEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: canvas, config: config } = options;
    const {
        readOnly: initialReadOnly = false,
        document: initialDocument,
        viewport: initialViewport = {},
        tools: initialTools = {},
        grid: initialGrid = {},
        alignment: initialAlignment = {},
        selection: initialSelection = {},
        shapes: initialShapesConfig = {},
        measurements: initialMeasurements = {},
        shortcuts: initialShortcuts = {},
        history: initialHistory = {},
        limits: initialLimits = {},
        events: initialEvents = {},
    } = config;

    validateConfig();

    function validateOptions() {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createCanvas: 'options' must be an object.`);
        }

        if (!options.element || typeof options.element.getContext !== "function" || typeof options.element.addEventListener !== "function" || typeof options.element.removeEventListener !== "function" || typeof options.element.getBoundingClientRect !== "function" || !options.element.ownerDocument) {
            throw new TypeError(`createCanvas: 'element' must be a canvas element with an owning document.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config) || ![Object.prototype, null].includes(Object.getPrototypeOf(options.config))) {
            throw new TypeError(`createCanvas: 'config' must be an options object.`);
        }

        for (const key of Object.keys(options.config)) {
            if (!["readOnly", "document", "viewport", "tools", "grid", "alignment", "selection", "shapes", "measurements", "shortcuts", "history", "limits", "events"].includes(key)) {
                throw new TypeError(`createCanvas: unknown config property '${key}'.`);
            }
        }
    }

    function validateConfig(update?: ConfigUpdate<keyof CanvasReactiveConfig>) {
        if (!update && typeof initialReadOnly !== "boolean") {
            throw new TypeError(`readOnly must be a boolean.`);
        }

        if (initialDocument !== undefined && !update && (!initialDocument || (typeof initialDocument !== "object" && typeof initialDocument !== "string") || Array.isArray(initialDocument))) {
            throw new TypeError(`document must be a canvas document object or JSON string.`);
        }

        if (!update && (!initialViewport || typeof initialViewport !== "object" || Array.isArray(initialViewport))) {
            throw new TypeError(`viewport must be an object.`);
        }

        if (!update && (!initialTools || typeof initialTools !== "object" || Array.isArray(initialTools))) {
            throw new TypeError(`tools must be an object.`);
        }

        if (!update && (!initialGrid || typeof initialGrid !== "object" || Array.isArray(initialGrid))) {
            throw new TypeError(`grid must be an object.`);
        }

        if (!update && (!initialAlignment || typeof initialAlignment !== "object" || Array.isArray(initialAlignment))) {
            throw new TypeError(`alignment must be an object.`);
        }

        if (!update && (!initialSelection || typeof initialSelection !== "object" || Array.isArray(initialSelection))) {
            throw new TypeError(`selection must be an object.`);
        }

        if (!update && (!initialShapesConfig || typeof initialShapesConfig !== "object" || Array.isArray(initialShapesConfig))) {
            throw new TypeError(`shapes must be an object.`);
        }

        if (!update && (!initialMeasurements || typeof initialMeasurements !== "object" || Array.isArray(initialMeasurements))) {
            throw new TypeError(`measurements must be an object.`);
        }

        if (!update && (!initialShortcuts || typeof initialShortcuts !== "object" || Array.isArray(initialShortcuts))) {
            throw new TypeError(`shortcuts must be an object.`);
        }

        if (!update && (!initialHistory || typeof initialHistory !== "object" || Array.isArray(initialHistory))) {
            throw new TypeError(`history must be an object.`);
        }

        if (!update && (!initialLimits || typeof initialLimits !== "object" || Array.isArray(initialLimits))) {
            throw new TypeError(`limits must be an object.`);
        }

        if (!update && (!initialEvents || typeof initialEvents !== "object" || Array.isArray(initialEvents))) {
            throw new TypeError(`events must be an object.`);
        }

        if (!update) {
            getInitialConfig();

            return;
        }

        if (!isMutable()) return false;

        const { key: key, value: value, path: path } = update;

        if (key === "document") {
            try {
                const document = parseDocument(value);

                document.shapes = getBoundShapes(document.shapes);

                if (document.shapes.some(function (shape) { return !hasValidGeometry(shape); })) {
                    throw new TypeError(`createCanvas: bound geometry exceeds the document limits.`);
                }

                update.value = document;
            } catch (error) {
                if (initializing) throw error;

                if (!destroyed) {
                    reportError("invalid-document", error instanceof Error ? error.message : "The canvas document is invalid or uses an unsupported version.");
                }

                return false;
            }

            return isMutable();
        }

        const next = getMergedConfigValue(configValues[key], value, key, path);
        const values = {
            readOnly: configValues.readOnly,
            viewport: configValues.viewport,
            tools: configValues.tools,
            grid: configValues.grid,
            alignment: configValues.alignment,
            selection: configValues.selection,
            shapes: configValues.shapes,
            measurements: configValues.measurements,
            shortcuts: configValues.shortcuts,
            history: configValues.history,
            limits: configValues.limits,
            events: configValues.events,
            [key]: next,
        };

        validateConfigValues(values, canvas.ownerDocument);

        if (key === "limits") {
            const limits = values.limits;

            if (getRetainedShapes().some(function (entries) { return entries.length > limits.maxShapes; }) || getRetainedGroups().some(function (groups) { return groups.length > limits.maxShapes; })) {
                throw new TypeError(`createCanvas: limits.maxShapes cannot exclude retained document, history shapes, or groups.`);
            }

            if (getRetainedShapes().some(function (entries) { return entries.some(function (shape) { return shape.points.length > limits.maxPointsPerShape; }); })) {
                throw new TypeError(`createCanvas: limits.maxPointsPerShape cannot exclude retained shape points.`);
            }

            if ((textEditor?.value.length ?? 0) > limits.maxTextLength || (labelEditor?.value.length ?? 0) > limits.maxTextLength || getRetainedShapes().some(function (entries) { return entries.some(function (shape) { return shape.text.length > limits.maxTextLength || shape.label.length > limits.maxTextLength; }); }) || getRetainedGroups().some(function (groups) { return groups.some(function (group) { return group.label.length > limits.maxTextLength; }); })) {
                throw new TypeError(`createCanvas: limits.maxTextLength cannot exclude retained text, labels, or currently edited text.`);
            }
        }

        update.value = next;
        return isMutable();
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument = canvas.ownerDocument;
    const ownerWindow = ownerDocument.defaultView;
    const reducedMotion = ownerWindow?.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
    const context = getRenderingContext();
    const originalStyles = {
        touchAction: canvas.style?.touchAction ?? "",
        cursor: canvas.style?.cursor ?? "",
        width: canvas.style?.width ?? "",
        height: canvas.style?.height ?? "",
    };
    const originalTabIndex = canvas.getAttribute?.("tabindex") ?? null;
    const originalWidth = canvas.width, originalHeight = canvas.height;
    const configValues: CanvasConfigValues = getInitialConfig();
    let toolRevision = 0;
    let destroyed = false;
    let initializing = true;
    let rendering = false;
    let documentBackground = "#ffffff";
    let shapes: CanvasShape[] = [];
    let shapeGroups: CanvasGroup[] = [];
    let groupsById = new Map<string, CanvasGroup>();
    let shapesById = new Map<string, CanvasShape>();
    let selectedIds: string[] = [];

    let viewport = {
        width: 0,
        height: 0,
        pixelRatio: 1,
    };

    let hoveredId: string | null = null;
    let cursorPoint: CanvasPoint | null = null;
    let marquee: CanvasBounds | null = null;
    let snapLines: CanvasSnapLine[] = [];
    let gesture: CanvasGesture | null = null;
    let transaction: CanvasSnapshot | null = null;
    let overlapPreview: CanvasSnapshot | null = null;
    let undoStack: CanvasSnapshot[] = [];
    let redoStack: CanvasSnapshot[] = [];
    let frame: number | null = null;
    let selectedPaintIds = new Set<string>();
    let selectionPulseVisible = false;
    let resizeObserver: ResizeObserver | null = null;
    let nextId = 0;
    let spacePressed = false;
    let editingId: string | null = null;
    let vertexEditingId: string | null = null;
    let selectedVertexIndex: number | null = null;
    let lineDraft: CanvasLineDraft | null = null;
    let arrowDraft: CanvasShape | null = null;
    let labelIconClickId: string | null = null;
    let labelIconDoubleClickId: string | null = null;
    let textEditor: HTMLTextAreaElement | null = null;
    let labelEditor: HTMLInputElement | null = null;
    let labelEditing: CanvasLabelEditing | null = null;
    let textEditingOwnsTransaction = false;
    let colorCanvas: HTMLCanvasElement | null = null;
    const resolvedColors = new Map<string, string>();
    const colorVisibility = new Map<string, boolean>();
    let clipboard: CanvasSerializedDocument | null = null;
    let pasteCount = 0;
    let keyboardTransaction = false;
    const pressedArrowKeys = new Set<string>();
    let ownsWidth = false;
    let ownsHeight = false;
    const pointers = new Map<number, CanvasPoint>();
    const capturedPointers = new Set<number>();
    const cells = new Map<string, Set<string>>();
    const shapeCells = new Map<string, string[]>();
    const largeShapes = new Set<string>();
    const indexedShapes = new Map<string, CanvasShape>();
    let boundsCache = new WeakMap<CanvasShape, CanvasBounds>();
    let shapeLabelCache = new WeakMap<CanvasShape, CanvasShapeLabel | null>();
    let annotationCache: CanvasAnnotationCache | null = null;
    let annotationDraftRevision = 0;
    let hadAnnotationDraft = false;
    const shapeLabelIconSize = 14;
    const shapeLabelIconGap = 4;
    const shapeLabelIconRise = 2;
    const shapeLabelIcons = new Map<boolean, Path2D>();
    let strokeCache = new WeakMap<CanvasShape, CanvasStrokePoint[]>();
    let strokePaintCache: CanvasStrokePaintCache | null = null;
    let polygonGeometryCache = new WeakMap<CanvasShape, CanvasPolygonGeometry>();
    let ellipseGeometryCache = new WeakMap<CanvasShape, CanvasEllipseGeometry>();
    let shapeOverlapCache = new WeakMap<CanvasShape, WeakMap<CanvasShape, number>>();
    let shapeSnapshotCache = new WeakMap<CanvasShape, CanvasShape>();
    let cachedShapesSource: CanvasShape[] | null = null;
    let cachedShapeSnapshots: CanvasShape[] = [];
    let cachedGroupsSource: CanvasGroup[] | null = null;
    let cachedGroupSnapshots: CanvasGroup[] = [];
    let cachedDocumentBounds: CanvasBounds | null = null;
    let cachedSelectionSource: CanvasShape[] | null = null;
    let cachedSelectionIds: string[] | null = null;
    let cachedSelectionBounds: CanvasBounds | null = null;

    function init() {

        // Validate the initial document before changing the host element or allocating DOM resources.
        const documentConfig: ConfigUpdate<keyof CanvasReactiveConfig> | null = initialDocument === undefined
            ? null
            : {
                    key: "document",
                    value: initialDocument,
                    path: ["document"],
                };

        if (documentConfig) {
            validateConfig(documentConfig);
        }

        const document = documentConfig?.value as CanvasSerializedDocument | undefined;
        const initialShapes = document?.shapes ?? [];

        try {
            subscribe(handleConfigChange);

            if (document) {
                shapes = initialShapes;
                shapeGroups = document.groups;
                documentBackground = document.background;

                syncDocument();
            }

            if (canvas.style) {
                canvas.style.touchAction = "none";
            }

            if (originalTabIndex === null) {
                canvas.setAttribute?.("tabindex", "0");
            }

            createTextEditor();
            createLabelEditor();
            registerAllEventListeners();
            syncViewport();
            applyCursor();
            applyRender();

            // Establish subscriber baselines without delivering construction-time changes.
            notifier.notify();

            initializing = false;
        } catch (error) {
            destroy();

            throw error;
        }
    }

    function getRenderingContext() {
        const context = canvas.getContext("2d");

        if (!context) {
            throw new TypeError(`createCanvas: the canvas must provide a 2D rendering context.`);
        }

        return context;
    }

    function isMutable() {
        return !destroyed && !rendering;
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];

    function registerEventListener<K extends keyof (HTMLElementEventMap & DocumentEventMap)>(target: EventTarget, type: K, handler: (event: (HTMLElementEventMap & DocumentEventMap)[K]) => void, options?: AddEventListenerOptions) {
        function handleEvent(event: Event) {
            if (destroyed) return;

            (handler as EventListener)(event);
        }

        target.addEventListener(type, handleEvent, options);
        cleanups.push(function () {
            target.removeEventListener(type, handleEvent, options);
        });
    }

    function registerAllEventListeners() {

        // Pointer Editing and Navigation
        registerEventListener(canvas, "pointerdown", handlePointerDown);
        registerEventListener(ownerDocument, "pointermove", handlePointerMove);
        registerEventListener(ownerDocument, "pointerup", handlePointerUp);
        registerEventListener(ownerDocument, "pointercancel", handlePointerCancel);
        registerEventListener(canvas, "lostpointercapture", handlePointerCancel);
        registerEventListener(
            canvas,
            "pointerleave",
            function () {
                if (!isMutable()) return;

                cursorPoint = null;

                if (hoveredId === null) {
                    applyCursor();

                    return;
                }

                hoveredId = null;

                notify();
            },
        );
        registerEventListener(canvas, "wheel", handleWheel, {
            passive: false,
        });
        registerEventListener(canvas, "dblclick", handleDoubleClick);

        // Keyboard and Clipboard
        registerEventListener(canvas, "keydown", handleKeyDown);
        registerEventListener(ownerDocument, "keyup", handleKeyUp);
        registerEventListener(
            canvas,
            "copy",
            function (event) {
                handleCopy(event, false);
            },
        );
        registerEventListener(
            canvas,
            "cut",
            function (event) {
                handleCopy(event, true);
            },
        );
        registerEventListener(canvas, "paste", handlePaste);
        registerEventListener(
            canvas,
            "blur",
            function () {
                if (destroyed) return;

                spacePressed = false;

                if (keyboardTransaction) {
                    keyboardTransaction = false;

                    applyHistoryCommit();
                }

                notify();
            },
        );

        if (labelEditor) {

            // Native Label Input
            registerEventListener(labelEditor, "input", handleLabelInput);
            registerEventListener(labelEditor, "keydown", handleLabelKeyDown);
            registerEventListener(
                labelEditor,
                "blur",
                function () {
                    if (!destroyed && labelEditing) {
                        resetLabelEditing(false);
                    }
                },
            );
        }

        if (textEditor) {

            // Native Text Input
            registerEventListener(textEditor, "input", handleTextInput);
            registerEventListener(textEditor, "keydown", handleTextKeyDown);
            registerEventListener(
                textEditor,
                "blur",
                function () {
                    if (!destroyed && editingId) {
                        applyTextCommit(false);
                    }
                },
            );
        }

        if (ownerWindow) {

            // Owning Window and Viewport
            registerEventListener(
                ownerWindow,
                "blur",
                function () {
                    if (destroyed) return;

                    spacePressed = false;

                    if (labelEditing) {
                        resetLabelEditing(false);
                    }

                    applyGestureCancellation();

                    if (keyboardTransaction) {
                        keyboardTransaction = false;

                        applyHistoryCommit();
                    }

                    notify();
                },
            );
            registerEventListener(
                ownerWindow,
                "resize",
                function () {
                    if (!destroyed) {
                        syncViewport();
                        syncLabelEditor();
                    }
                },
            );

            // Interactive Fill Animation
            registerEventListener(ownerDocument, "visibilitychange", handleShapeAnimationChange);

            if (reducedMotion) {

                // Reduced Motion Preference
                registerEventListener(reducedMotion, "change", handleShapeAnimationChange);
            }

            // Editor Position During Scrolling
            registerEventListener(
                ownerWindow,
                "scroll",
                function () {
                    if (!destroyed) {
                        syncTextEditor();
                        syncLabelEditor();
                    }
                },
                {
                    capture: true,
                    passive: true,
                },
            );

            if (typeof ownerWindow.ResizeObserver === "function") {
                resizeObserver = new ownerWindow.ResizeObserver(function () {
                    if (!destroyed) {
                        syncViewport();
                    }
                });

                resizeObserver.observe(canvas);
            }
        }
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const subscriptions = new Map<(state: CanvasState) => void, () => void>();
    const notifier = createNotifier(getNotificationState);

    function subscribe(listener: (state: CanvasState) => void) {
        if (typeof listener !== "function") {
            throw new TypeError(`createCanvas: 'listener' must be a function.`);
        }

        if (destroyed) {
            return function unsubscribe() {
            };
        }

        const existing = subscriptions.get(listener);

        if (existing) return existing;

        let previous = getNotificationState();
        const detach = notifier.subscribe(function (state) {
            if (isEqual(previous, state)) return;

            previous = state;
            if (initializing) return;

            callConsumer(listener, {
                shapes: state.shapes,
                tool: state.tool,
                readOnly: state.readOnly,
                labelsEnabled: state.labelsEnabled,
                groupLabelsEnabled: state.groupLabelsEnabled,
                background: state.background,
                interaction: state.interaction,
                hoveredId: state.hoveredId,
                editingId: state.editingId,
                vertexEditingId: state.vertexEditingId,
                selectedVertexIndex: state.selectedVertexIndex,
                grid: state.grid,
                snapping: state.snapping,
                keyboardShortcuts: state.keyboardShortcuts,
                canUndo: state.canUndo,
                canRedo: state.canRedo,
                undoCount: state.undoCount,
                redoCount: state.redoCount,
                inTransaction: state.inTransaction,
                groups: getCopy(state.groups),
                selectedIds: state.selectedIds.slice(),
                camera: {
                    zoom: state.camera.zoom,
                    x: state.camera.x,
                    y: state.camera.y,
                },
                viewport: {
                    width: state.viewport.width,
                    height: state.viewport.height,
                    pixelRatio: state.viewport.pixelRatio,
                },
                config: structuredClone(state.config),
                style: {
                    stroke: state.style.stroke,
                    textColor: state.style.textColor,
                    fill: state.style.fill,
                    strokeWidth: state.style.strokeWidth,
                    dash: state.style.dash,
                    fontFamily: state.style.fontFamily,
                    fontSize: state.style.fontSize,
                    fontWeight: state.style.fontWeight,
                    textAlign: state.style.textAlign,
                    lineHeight: state.style.lineHeight,
                },
                measurement: getCopy(state.measurement),
                selectionBounds: state.selectionBounds
                    ? {
                            width: state.selectionBounds.width,
                            height: state.selectionBounds.height,
                            x: state.selectionBounds.x,
                            y: state.selectionBounds.y,
                        }
                    : null,
                documentBounds: state.documentBounds
                    ? {
                            width: state.documentBounds.width,
                            height: state.documentBounds.height,
                            x: state.documentBounds.x,
                            y: state.documentBounds.y,
                        }
                    : null,
                marquee: state.marquee
                    ? {
                            width: state.marquee.width,
                            height: state.marquee.height,
                            x: state.marquee.x,
                            y: state.marquee.y,
                        }
                    : null,
                lineDraft: state.lineDraft ? getCopy(state.lineDraft) : null,
                arrowDraft: state.arrowDraft ? getCopy(state.arrowDraft) : null,
                snapLines: state.snapLines.map(function (line) {
                    return ({
                        axis: line.axis,
                        value: line.value,
                        from: line.from,
                        to: line.to,
                    });
                }),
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
        if (destroyed) return;

        configuration.sync();

        if (destroyed) return;

        if (lineDraft || arrowDraft || hadAnnotationDraft) {
            annotationDraftRevision++;
        }

        hadAnnotationDraft = !!(lineDraft || arrowDraft);

        applyCursor();
        syncTextEditor();
        syncLabelEditor();
        startRender();
        notifier.notify();
    }

    function getState(): CanvasState {
        return getCopy(getNotificationState());
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createReactiveConfig<CanvasReactiveConfig>({
        values: configValues,
        validate: validateConfig,
        canApply: isMutable,
        read: {
            document: getSerializedDocument,
        },
        apply: {
            document: function (document, update) {
                if (update.path.length === 2 && update.path[1] === "background") {
                    return setDocumentBackground(document.background);
                }

                return applyDocumentReplacement(document);
            },

            readOnly: setReadOnly,

            viewport: function (value) { applyConfigValues("viewport", value); },

            tools: function (value) { applyConfigValues("tools", value); },

            grid: function (value) { applyConfigValues("grid", value); },

            alignment: function (value) { applyConfigValues("alignment", value); },

            selection: function (value) { applyConfigValues("selection", value); },

            shapes: function (value) { applyConfigValues("shapes", value); },

            measurements: function (value) { applyConfigValues("measurements", value); },

            shortcuts: function (value) { applyConfigValues("shortcuts", value); },

            history: function (value) { applyConfigValues("history", value); },

            limits: function (value) { applyConfigValues("limits", value); },

            events: function (value) { applyConfigValues("events", value); },
        },
        blocked: {
            document: function () { return Boolean(gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft || transaction); },
        },
        notify: notify,

        reportFailure: function (update, error) {
            if (destroyed) return;

            reportError("config-update-failed", "A canvas setting could not be updated.", {
                key: update.key,
                error: error,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(initialEvents.onError);

    // endregion

    // region --- State Snapshots --------------------------------------------------------------------------------------
    function getRetainedShapes(): CanvasShape[][] {
        return [
            shapes,
            ...undoStack.map(function (snapshot) {
                return snapshot.shapes;
            }),
            ...redoStack.map(function (snapshot) {
                return snapshot.shapes;
            }),
            transaction?.shapes ?? [],
            gesture?.shapes ?? [],
            clipboard?.shapes ?? [],
            arrowDraft ? [arrowDraft] : [],
        ];
    }

    function getRetainedGroups(): CanvasGroup[][] {
        return [shapeGroups, ...undoStack.map(function (snapshot) { return snapshot.groups; }), ...redoStack.map(function (snapshot) { return snapshot.groups; }), transaction?.groups ?? [], overlapPreview?.groups ?? [], clipboard?.groups ?? []];
    }

    function handleConfigChange(state: CanvasState) {
        if (configValues.events.onChange) {
            callConsumer(configValues.events.onChange, state);
        }
    }

    function getInteraction(): CanvasInteraction {
        if (gesture) return gesture.mode;
        if (vertexEditingId) return "vertex-editing";
        if (lineDraft) return "line-drawing";

        return arrowDraft ? "arrow-drawing" : "idle";
    }

    function getNotificationState(): CanvasState {
        const publishedShapes = getPublishedShapes();
        const publishedGroups = overlapPreview?.groups ?? shapeGroups;

        if (cachedGroupsSource !== publishedGroups) {
            cachedGroupSnapshots = getFrozenCopy(publishedGroups);
            cachedGroupsSource = publishedGroups;
        }

        if (cachedShapesSource !== publishedShapes) {
            cachedShapeSnapshots = Object.freeze(publishedShapes.map(function (shape) {
                let snapshot = shapeSnapshotCache.get(shape);

                if (!snapshot) {
                    snapshot = getFrozenCopy(shape);

                    shapeSnapshotCache.set(shape, snapshot);
                }

                return snapshot;
            })) as CanvasShape[];
            cachedDocumentBounds = getCollectionBounds(publishedShapes.filter(function (shape) { return shape.visible; }));
            cachedShapesSource = publishedShapes;
        }

        if (cachedSelectionSource !== shapes || cachedSelectionIds !== selectedIds) {
            cachedSelectionBounds = getSelectionBounds();
            cachedSelectionSource = shapes;
            cachedSelectionIds = selectedIds;
        }

        return {
            shapes: cachedShapeSnapshots,
            groups: cachedGroupSnapshots,
            selectedIds: selectedIds.slice(),
            selectionBounds: cachedSelectionBounds,
            documentBounds: cachedDocumentBounds,
            camera: {
                zoom: configValues.viewport.camera.zoom,
                x: configValues.viewport.camera.x,
                y: configValues.viewport.camera.y,
            },
            viewport: {
                width: viewport.width,
                height: viewport.height,
                pixelRatio: viewport.pixelRatio,
            },
            config: getConfigSnapshot(),
            tool: configValues.tools.activeTool,
            readOnly: configValues.readOnly,
            labelsEnabled: configValues.shapes.label.enabled,
            groupLabelsEnabled: configValues.shapes.groupLabel.enabled,
            measurement: getFrozenCopy(configValues.measurements),
            style: getShapeStyle(),
            background: documentBackground,
            interaction: getInteraction(),
            hoveredId: hoveredId,
            editingId: editingId,
            vertexEditingId: vertexEditingId,
            selectedVertexIndex: selectedVertexIndex,
            lineDraft: lineDraft ? getCopy(lineDraft) : null,
            arrowDraft: arrowDraft ? getCopy(arrowDraft) : null,
            marquee: marquee
                ? {
                        width: marquee.width,
                        height: marquee.height,
                        x: marquee.x,
                        y: marquee.y,
                    }
                : null,
            snapLines: snapLines.map(function (line) {
                return ({
                    axis: line.axis,
                    value: line.value,
                    from: line.from,
                    to: line.to,
                });
            }),
            grid: configValues.grid.enabled,
            snapping: configValues.alignment.enabled && configValues.alignment.snapping.enabled,
            keyboardShortcuts: configValues.shortcuts.enabled,
            canUndo: !configValues.readOnly && isUndoAvailable(),
            canRedo: !configValues.readOnly && isRedoAvailable(),
            undoCount: undoStack.length,
            redoCount: redoStack.length,
            inTransaction: transaction !== null,
        };
    }

    // endregion

    // region --- Document ---------------------------------------------------------------------------------------------
    function addShape(input: CanvasShapeConfig): string | false {
        const ids = addShapes([input]);

        return ids ? ids[0] : false;
    }

    function addShapes(inputs: CanvasShapeConfig[]): string[] | false {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        if (!Array.isArray(inputs)) {
            throw new TypeError(`createCanvas: shapes must be an array.`);
        }

        if (!inputs.length) return false;

        if (shapes.length + inputs.length > configValues.limits.maxShapes) {
            reportError("shape-limit", "The canvas has reached its shape limit.");

            return false;
        }

        const added = inputs.map(parseShape);

        if (!isMutable()) return false;

        const ids = new Set(shapesById.keys());

        for (const shape of added) {
            if (ids.has(shape.id)) {
                throw new TypeError(`createCanvas: shape ids must be unique.`);
            }

            ids.add(shape.id);
        }

        const next = shapes.concat(added);

        validateBindings(next);

        return applyDocument(next)
            ? added.map(function (shape) {
                    return shape.id;
                })
            : false;
    }

    function getShape(id: string): CanvasShape | null {
        const shape = overlapPreview ? overlapPreview.shapes.find(function (entry) { return entry.id === id; }) : shapesById.get(id);

        return shape ? getCopy(shape) : null;
    }

    function setShape(id: string, changes: CanvasShapeUpdate): boolean {
        return setShapes([
            {
                id: id,
                changes: changes,
            },
        ]);
    }

    function setShapes(updates: CanvasShapeChange[]): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        if (!Array.isArray(updates)) {
            throw new TypeError(`createCanvas: updates must be an array.`);
        }

        const replacements = new Map<string, CanvasShape>();

        for (const update of updates) {
            if (!update || typeof update.id !== "string") {
                throw new TypeError(`createCanvas: every update must identify a shape.`);
            }

            if (!update.changes || typeof update.changes !== "object") {
                throw new TypeError(`createCanvas: shape changes must be an object.`);
            }

            const shape = replacements.get(update.id) ?? shapesById.get(update.id);

            if (!shape) return false;

            if (!configValues.shapes.lock.enabled && update.changes.locked !== undefined && update.changes.locked !== shape.locked) {
                return false;
            }

            if (shape.locked && !(Object.keys(update.changes).length === 1 && update.changes.locked === false)) {
                continue;
            }

            const next = parseUpdate(shape, update.changes);

            if (!isEqual(shape, next)) {
                replacements.set(shape.id, next);
            }
        }

        if (!replacements.size || !isMutable()) {
            return false;
        }

        const next = shapes.map(function (shape) {
            return replacements.get(shape.id) ?? shape;
        });

        validateBindings(next);

        return applyDocument(next);
    }

    function removeShapes(ids: string[]): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        validateIds(ids);

        const removed = new Set(ids);

        return applyDocument(shapes.filter(function (shape) {
            return !removed.has(shape.id) || shape.locked;
        }));
    }

    function clear(): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        return applyDocument(shapes.filter(function (shape) {
            return shape.locked;
        }));
    }

    function setDocumentBackground(value: string): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        return applyDocument(shapes, value);
    }

    function createId(prefix = "shape"): string {
        let id: string;

        do {
            id = `${prefix}-${ownerWindow?.crypto?.randomUUID?.() ?? `${++nextId}-${Math
                .random()
                .toString(36)
                .slice(2)}`}`;
        } while (shapesById.has(id) || shapeGroups.some(function (group) { return group.id === id; }));
        return id;
    }

    function getDefaultHeight(type: CanvasShape["type"]): number {
        if (type === "note") return 200;

        if (type === "text") {
            return configValues.shapes.text.fontSize * configValues.shapes.text.lineHeight;
        }

        return 80;
    }

    function parseShape(input: CanvasShapeConfig): CanvasShape {
        if (!input || typeof input !== "object" || Array.isArray(input)) {
            throw new TypeError(`createCanvas: a shape must be an object.`);
        }

        for (const name of ["id", "x", "y", "width", "height", "rotation", "opacity", "visible", "locked", "style", "points", "label", "bindings"] as const) {
            if (input[name] === null) {
                throw new TypeError(`createCanvas: '${name}' must not be null.`);
            }
        }

        if (input.style !== undefined) {
            validateStyle(input.style, canvas.ownerDocument);
        }

        if (typeof input.type !== "string" || !["draw", "rectangle", "ellipse", "diamond", "triangle", "polygon", "line", "arrow", "text", "note"].includes(input.type)) {
            throw new TypeError(`createCanvas: unsupported shape type '${String(input.type)}'; use a built-in shape type.`);
        }

        const shape: CanvasShape = {
            id: input.id ?? createId(),
            type: input.type,
            x: input.x ?? 0,
            y: input.y ?? 0,
            width: input.width ?? (input.type === "note" ? 200 : 120),
            height: input.height ?? getDefaultHeight(input.type),
            rotation: input.rotation ?? 0,
            opacity: input.opacity ?? 1,
            visible: input.visible ?? true,
            locked: input.locked ?? false,
            groupId: input.groupId ?? null,
            style: getUpdatedStyle(getShapeStyle(), input.style, input.type === "note"),
            points: [],
            text: input.text ?? "",
            label: input.label ?? "Label",
            data: input.data === undefined ? null : input.data,
            bindings: input.bindings ?? {
                start: null,
                end: null,
            },
        };

        if (input.strokeSmoothing !== undefined) {
            if (input.type !== "draw" || typeof input.strokeSmoothing !== "boolean") {
                throw new TypeError(`createCanvas: 'strokeSmoothing' must be a boolean on a draw shape.`);
            }

            shape.strokeSmoothing = input.strokeSmoothing;
        }

        if (typeof shape.id !== "string" || !shape.id || shape.id.length > 256) {
            throw new TypeError(`createCanvas: a shape id must be a nonempty string of at most 256 characters.`);
        }

        validatePoint(shape, "shape");
        validateNumber(shape.width, "width", 0.01, 1e9);
        validateNumber(shape.height, "height", 0.01, 1e9);
        validateNumber(shape.rotation, "rotation", -1e9, 1e9);

        shape.rotation = getNormalizedRotation(shape.rotation);

        validateNumber(shape.opacity, "opacity", 0, 1);

        if (typeof shape.visible !== "boolean" || typeof shape.locked !== "boolean") {
            throw new TypeError(`createCanvas: shape visibility and locking must be booleans.`);
        }

        if (shape.groupId !== null && (typeof shape.groupId !== "string" || !shape.groupId || shape.groupId.length > 256)) {
            throw new TypeError(`createCanvas: 'groupId' must be a nonempty string or null.`);
        }

        validateStyle(shape.style, canvas.ownerDocument);

        if (typeof shape.text !== "string" || shape.text.length > configValues.limits.maxTextLength) {
            throw new TypeError(`createCanvas: shape text must contain at most ${configValues.limits.maxTextLength} characters.`);
        }

        if (typeof shape.label !== "string" || !shape.label.trim() || shape.label.length > configValues.limits.maxTextLength) {
            throw new TypeError(`createCanvas: shape label must be a nonempty string of at most ${configValues.limits.maxTextLength} characters.`);
        }

        if (input.height === undefined && (shape.type === "text" || shape.type === "note")) {
            shape.height = Math.max(shape.type === "note" ? 200 : 0.01, getTextHeight(shape));
        }

        const preset = ["rectangle", "diamond", "triangle"].includes(shape.type);
        let points: NonNullable<CanvasShapeConfig["points"]>;

        if (preset) {
            points = getLocalShapePolygon(shape);
        } else if (input.points != null) {
            points = input.points;
        } else if (shape.type === "line" || shape.type === "arrow") {
            points = [
                {
                    x: 0,
                    y: 0,
                },
                {
                    x: shape.width,
                    y: shape.height,
                },
            ];
        } else {
            points = [];
        }

        if (preset) shape.type = "polygon";

        if (!Array.isArray(points) || points.length > configValues.limits.maxPointsPerShape) {
            throw new TypeError(`createCanvas: points must be an array of at most ${configValues.limits.maxPointsPerShape} points.`);
        }

        if ((shape.type === "draw" && !points.length) || (["line", "arrow"].includes(shape.type) && points.length !== 2)) {
            throw new TypeError(`createCanvas: strokes require points, and lines and arrows require two endpoints.`);
        }

        shape.points = points.map(function (point) {
            validatePoint(point, "point");

            const pressure = point.pressure ?? 0.5;

            validateNumber(pressure, "pressure", 0, 1);

            if (point.x < 0 || point.y < 0 || point.x > shape.width || point.y > shape.height) {
                throw new TypeError(`createCanvas: shape points must lie inside the local shape bounds.`);
            }

            return {
                x: point.x,
                y: point.y,
                pressure: pressure,
            };
        });

        if (shape.type === "polygon" && !isValidPolygon(shape.points)) {
            throw new TypeError(`createCanvas: polygon points must form a simple, nondegenerate ring of at least three distinct vertices without a repeated closing point.`);
        }

        if (!shape.bindings || typeof shape.bindings !== "object" || Array.isArray(shape.bindings)) {
            throw new TypeError(`createCanvas: arrow bindings must contain start and end anchors.`);
        }

        for (const end of ["start", "end"] as const) {
            const binding = shape.bindings[end];

            if (binding === null) continue;

            if (shape.type !== "arrow" || !binding || typeof binding.shapeId !== "string" || !binding.shapeId || binding.shapeId === shape.id) {
                throw new TypeError(`createCanvas: only arrows may bind to other shapes.`);
            }

            validateNumber(binding.anchorX, "anchorX", 0, 1);
            validateNumber(binding.anchorY, "anchorY", 0, 1);
        }

        validateJson(shape.data);

        return getCopy(shape);
    }

    function parseUpdate(shape: CanvasShape, changes: CanvasShapeUpdate): CanvasShape {
        if (!changes || typeof changes !== "object" || Array.isArray(changes) || "id" in changes || "type" in changes) {
            throw new TypeError(`createCanvas: changes must be an object and cannot change a shape's id or type.`);
        }

        if (changes.style !== undefined) {
            validateStyle(changes.style, canvas.ownerDocument);
        }

        const defined = Object.fromEntries(Object
            .entries(changes)
            .filter(function ([, value]) {
                return value !== undefined;
            }),
        );
        const next = createMergedProperties(shape, defined, {
            style: getUpdatedStyle(shape.style, changes.style),
        });

        if (changes.points === undefined && (changes.width !== undefined || changes.height !== undefined)) {
            next.points = shape.points.map(function (point) {
                return ({
                    x: next.width === shape.width ? point.x : point.x / shape.width * next.width,
                    y: next.height === shape.height ? point.y : point.y / shape.height * next.height,
                    pressure: point.pressure,
                });
            });
        }

        const parsed = parseShape(next);

        if (changes.height === undefined && ["text", "note"].includes(shape.type) && (changes.text !== undefined || changes.width !== undefined || changes.style !== undefined)) {
            parsed.height = Math.max(shape.type === "note" ? shape.height : 0.01, getTextHeight(parsed));
        }

        return parsed;
    }

    function applyDocument(next: CanvasShape[], nextBackground = documentBackground, emit = true, overlapOrigins?: ReadonlyMap<string, string | readonly string[]>, preview = gesture !== null, nextGroups = shapeGroups): boolean {
        if (!isMutable()) return false;
        if (overlapPreview && !preview) return false;

        next = getBoundShapes(next, Boolean(gesture || keyboardTransaction || arrowDraft || vertexEditingId));

        if (next.some(function (shape) {
            return shape.type === "polygon" && shape.points !== shapesById.get(shape.id)?.points && !isValidPolygon(shape.points);
        })) {
            reportError("invalid-polygon", "The shape change would make a polygon cross, touch itself, or collapse.");

            return false;
        }

        if (next.some(function (shape) {
            return shape !== shapesById.get(shape.id) && !hasValidGeometry(shape);
        })) {
            reportError("geometry-limit", "The shape geometry exceeds the canvas document limits.");

            return false;
        }

        const deferOverlap = preview && (overlapPreview !== null || (!configValues.shapes.overlap.enabled && next.some(function (shape) {
            return isOverlapShape(shape) && !hasSameOverlapGeometry(shape, shapesById.get(shape.id));
        })));
        const overlapFailure = configValues.shapes.overlap.enabled || deferOverlap ? null : getOverlapFailure(next, overlapOrigins);

        if (overlapFailure) {
            reportOverlapFailure(overlapFailure);

            return false;
        }

        nextGroups = getGroupsForShapes(next, nextGroups);

        if (isEqual(nextGroups, shapeGroups)) {
            nextGroups = shapeGroups;
        }

        if (nextGroups.length > configValues.limits.maxShapes) {
            reportError("group-limit", "The number of groups exceeds the canvas document limit.");

            return false;
        }

        if (nextGroups === shapeGroups && nextBackground === documentBackground && next.length === shapes.length && next.every(function (shape, index) {
            return shape === shapes[index] || isEqual(shape, shapes[index]);
        })) {
            return false;
        }

        if (deferOverlap && !overlapPreview) {
            overlapPreview = getSnapshot();
        }

        if (!transaction && configValues.history.enabled) {
            undoStack.push(getSnapshot());

            if (undoStack.length > configValues.history.limit) {
                undoStack.shift();
            }

            redoStack = [];
        }

        shapes = next;
        shapeGroups = nextGroups;
        documentBackground = nextBackground;

        syncDocument();

        if (emit) {
            notify();
        }

        return true;
    }

    function getPolygonGeometry(shape: CanvasShape): CanvasPolygonGeometry {
        const cached = polygonGeometryCache.get(shape);

        if (cached) return cached;

        const points = shape.points.map(function (point) { return getWorldPoint(shape, point); });
        const geometry = {
            points: points,
            bounds: getPointBounds(points),
            tolerance: getGeometryTolerance(points),
        };

        polygonGeometryCache.set(shape, geometry);

        return geometry;
    }

    function getEllipseGeometry(shape: CanvasShape): CanvasEllipseGeometry {
        const cached = ellipseGeometryCache.get(shape);

        if (cached) return cached;

        const angle = shape.rotation * Math.PI / 180;
        const radiusX = shape.width / 2, radiusY = shape.height / 2;
        const bounds = getBounds(shape);
        const geometry = {
            center: {
                x: shape.x + radiusX,
                y: shape.y + radiusY,
            },
            axisX: {
                x: radiusX * Math.cos(angle),
                y: radiusX * Math.sin(angle),
            },
            axisY: {
                x: -radiusY * Math.sin(angle),
                y: radiusY * Math.cos(angle),
            },
            radiusX: radiusX,
            radiusY: radiusY,
            bounds: bounds,
            tolerance: getGeometryTolerance(getBoundsCorners(bounds)),
        };

        ellipseGeometryCache.set(shape, geometry);

        return geometry;
    }

    function getOverlapGeometry(shape: CanvasShape): CanvasPolygonGeometry | CanvasEllipseGeometry {
        return shape.type === "ellipse" ? getEllipseGeometry(shape) : getPolygonGeometry(shape);
    }

    function getShapeOverlapArea(first: CanvasShape, second: CanvasShape, budget: CanvasOverlapBudget): number | null {
        const cached = shapeOverlapCache
            .get(first)
            ?.get(second) ?? shapeOverlapCache
            .get(second)
            ?.get(first);

        if (cached !== undefined) return cached;

        let area;

        if (first.type === "ellipse") {
            if (second.type === "ellipse") {
                area = getEllipseOverlapArea(getEllipseGeometry(first), getEllipseGeometry(second), budget);
            } else {
                area = getEllipsePolygonOverlapArea(getEllipseGeometry(first), getPolygonGeometry(second), budget);
            }
        } else if (second.type === "ellipse") {
            area = getEllipsePolygonOverlapArea(getEllipseGeometry(second), getPolygonGeometry(first), budget);
        } else {
            area = getPolygonOverlapArea(getPolygonGeometry(first), getPolygonGeometry(second), budget);
        }

        if (area === null) return null;

        let entries = shapeOverlapCache.get(first);

        if (!entries) {
            entries = new WeakMap();

            shapeOverlapCache.set(first, entries);
        }

        entries.set(second, area);

        return area;
    }

    function getOverlapFailure(next: CanvasShape[], origins?: ReadonlyMap<string, string | readonly string[]>, budget: CanvasOverlapBudget = {
        remaining: 1000000,
    }, baseline = shapes): CanvasOverlapFailure | null {
        const previous = new Map(baseline.map(function (shape) { return [shape.id, shape]; }));
        const overlapShapes = next.filter(isOverlapShape);
        const changed = new Set(overlapShapes
            .filter(function (shape) {
                return !hasSameOverlapGeometry(shape, previous.get(shape.id));
            })
            .map(function (shape) { return shape.id; }));

        if (!changed.size) return null;

        const overlapShapesById = new Map(overlapShapes.map(function (shape) { return [shape.id, shape]; }));
        const changedCells = new Map<string, string[]>();
        const largeChanged: string[] = [];

        for (const id of changed) {
            const keys = getCellKeys(getOverlapGeometry(overlapShapesById.get(id)!).bounds);

            if (!keys) {
                largeChanged.push(id);

                continue;
            }

            for (const key of keys) {
                const bucket = changedCells.get(key);

                if (bucket) {
                    bucket.push(id);
                } else {
                    changedCells.set(key, [id]);
                }
            }
        }

        for (const first of overlapShapes) {
            if (!changed.has(first.id)) continue;

            const firstGeometry = getOverlapGeometry(first);
            const candidates = getCandidates(firstGeometry.bounds);
            const keys = getCellKeys(firstGeometry.bounds);

            for (const id of keys ? largeChanged : changed) candidates.add(id);

            for (const key of keys ?? []) {
                for (const id of changedCells.get(key) ?? []) candidates.add(id);
            }

            for (const id of candidates) {
                const second = overlapShapesById.get(id);

                if (!second) continue;

                if (first === second || (changed.has(second.id) && first.id > second.id)) {
                    continue;
                }

                const secondGeometry = getOverlapGeometry(second);
                const tolerance = Math.max(firstGeometry.tolerance, secondGeometry.tolerance);
                const width = Math.min(firstGeometry.bounds.x + firstGeometry.bounds.width, secondGeometry.bounds.x + secondGeometry.bounds.width) - Math.max(firstGeometry.bounds.x, secondGeometry.bounds.x);
                const height = Math.min(firstGeometry.bounds.y + firstGeometry.bounds.height, secondGeometry.bounds.y + secondGeometry.bounds.height) - Math.max(firstGeometry.bounds.y, secondGeometry.bounds.y);

                if (width <= tolerance || height <= tolerance) {
                    continue;
                }

                const area = getShapeOverlapArea(first, second, budget);
                const shapeIds: [string, string] = [first.id, second.id];

                if (area === null) {
                    return {
                        id: "overlap-check-limit",
                        shapeIds: shapeIds,
                    };
                }

                const areaTolerance = tolerance * Math.max(width, height, tolerance) * 8;

                if (area <= areaTolerance) continue;

                const firstOrigin = origins?.get(first.id) ?? first.id;
                const secondOrigin = origins?.get(second.id) ?? second.id;
                let beforeArea = 0;

                for (const firstId of typeof firstOrigin === "string" ? [firstOrigin] : firstOrigin) {
                    for (const secondId of typeof secondOrigin === "string" ? [secondOrigin] : secondOrigin) {
                        if (--budget.remaining < 0) {
                            return {
                                id: "overlap-check-limit",
                                shapeIds: shapeIds,
                            };
                        }

                        const beforeFirst = previous.get(firstId), beforeSecond = previous.get(secondId);
                        const previousArea = isOverlapShape(beforeFirst) && isOverlapShape(beforeSecond) && beforeFirst !== beforeSecond ? getShapeOverlapArea(beforeFirst, beforeSecond, budget) : 0;

                        if (previousArea === null) {
                            return {
                                id: "overlap-check-limit",
                                shapeIds: shapeIds,
                            };
                        }

                        beforeArea += previousArea;
                    }
                }

                if (area > beforeArea + areaTolerance) {
                    return {
                        id: "shape-overlap",
                        shapeIds: shapeIds,
                    };
                }
            }
        }

        return null;
    }

    function getPublishedShapes(): CanvasShape[] {

        // Interactive geometry is drawable before it is safe to publish or persist.
        return overlapPreview?.shapes ?? shapes;
    }

    function applyOverlapPreview(): CanvasOverlapFailure | null {
        const before = overlapPreview;

        if (!before) return null;

        const failure = configValues.shapes.overlap.enabled ? null : getOverlapFailure(shapes, undefined, undefined, transaction?.shapes ?? before.shapes);

        overlapPreview = null;
        if (failure) applySnapshot(before);

        return failure;
    }

    function reportOverlapFailure(failure: CanvasOverlapFailure) {
        if (!isMutable()) return;

        reportError(failure.id, failure.id === "shape-overlap" ? "This change would overlap another polygon or ellipse. Move it to an empty area or align its boundary." : "This change is too complex to check for shape overlap. Simplify the shapes before trying again.", {
            shapeIds: failure.shapeIds.slice(),
        });
    }

    function syncDocument() {
        groupsById = new Map(shapeGroups.map(function (group) { return [group.id, group]; }));
        shapesById = new Map(shapes.map(function (shape) {
            return [shape.id, shape];
        }));
        selectedIds = getNormalizedSelection(selectedIds);

        if (hoveredId && !shapesById.has(hoveredId)) {
            hoveredId = null;
        }

        if (editingId && !shapesById.has(editingId)) {
            editingId = null;

            if (textEditor) {
                textEditor.style.display = "none";
            }
        }

        syncSpatialIndex();
    }

    // endregion

    // region --- History ----------------------------------------------------------------------------------------------
    function startTransaction(): boolean {
        if (!isMutable() || transaction || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        transaction = getSnapshot();

        notify();

        return true;
    }

    function applyTransaction(): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft || !applyHistoryCommit()) {
            return false;
        }

        notify();

        return true;
    }

    function resetTransaction(): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft || !transaction) {
            return false;
        }

        const before = transaction;

        transaction = null;
        keyboardTransaction = false;

        pressedArrowKeys.clear();
        applySnapshot(before);
        notify();

        return true;
    }

    function applyUndo(): boolean {
        if (!configValues.history.enabled) return false;

        if (isMutable() && arrowDraft && !gesture && !editingId && !vertexEditingId) {
            arrowDraft = null;

            notify();

            return true;
        }

        if (isMutable() && lineDraft && !undoStack.length && !transaction && !gesture && !editingId && !vertexEditingId) {
            lineDraft = null;

            notify();

            return true;
        }

        if (!isMutable() || !isUndoAvailable() || gesture || editingId || labelEditing || vertexEditingId || arrowDraft) {
            return false;
        }

        redoStack.push(getSnapshot());
        applySnapshot(undoStack.pop()!);
        notify();

        return true;
    }

    function applyRedo(): boolean {
        if (!isMutable() || !isRedoAvailable() || gesture || editingId || labelEditing || vertexEditingId || arrowDraft) {
            return false;
        }

        undoStack.push(getSnapshot());
        applySnapshot(redoStack.pop()!);
        notify();

        return true;
    }

    function isUndoAvailable(): boolean {
        return !destroyed && configValues.history.enabled && !labelEditing && !transaction && (!!arrowDraft || !!lineDraft || undoStack.length > 0);
    }

    function isRedoAvailable(): boolean {
        return !destroyed && configValues.history.enabled && !labelEditing && !transaction && !arrowDraft && redoStack.length > 0;
    }

    function clearHistory(): boolean {
        if (!isMutable() || transaction || (!undoStack.length && !redoStack.length)) {
            return false;
        }

        undoStack = [];
        redoStack = [];

        notify();

        return true;
    }

    function getSnapshot(): CanvasSnapshot {
        return {
            recordHistory: configValues.history.enabled,
            shapes: shapes.slice(),
            groups: shapeGroups.slice(),
            background: documentBackground,
            selectedIds: selectedIds.slice(),
            lineStart: lineDraft ? { x: lineDraft.start.x, y: lineDraft.start.y } : null,
        };
    }

    function applySnapshot(snapshot: CanvasSnapshot) {
        overlapPreview = null;
        shapes = snapshot.shapes.slice();
        shapeGroups = snapshot.groups.slice();
        documentBackground = snapshot.background;
        selectedIds = snapshot.selectedIds.slice();
        lineDraft = configValues.tools.activeTool === "line" && snapshot.lineStart
            ? {
                    start: {
                        x: snapshot.lineStart.x,
                        y: snapshot.lineStart.y,
                    },
                    preview: {
                        x: snapshot.lineStart.x,
                        y: snapshot.lineStart.y,
                    },
                }
            : null;

        syncDocument();
    }

    function applyHistoryCommit(): boolean {
        if (!transaction) return false;

        const before = transaction;
        const overlapFailure = applyOverlapPreview();

        transaction = null;
        keyboardTransaction = false;

        pressedArrowKeys.clear();

        if (overlapFailure) {
            applySnapshot(before);
            notify();
            reportOverlapFailure(overlapFailure);

            return false;
        }

        if (configValues.history.enabled && before.recordHistory && (before.background !== documentBackground || !isEqual(before.shapes, shapes) || !isEqual(before.groups, shapeGroups))) {
            undoStack.push(before);

            if (undoStack.length > configValues.history.limit) {
                undoStack.shift();
            }

            redoStack = [];
        }

        return true;
    }

    // endregion

    // region --- Document Serialization -------------------------------------------------------------------------------
    function getSerializedDocument(): CanvasSerializedDocument {
        return {
            version: 1,
            background: documentBackground,
            groups: getCopy(overlapPreview?.groups ?? shapeGroups),
            shapes: getCopy(getPublishedShapes()),
        };
    }

    function applyDocumentReplacement(document: CanvasSerializedDocument): boolean {
        if (!isMutable() || transaction || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        shapes = document.shapes;
        shapeGroups = document.groups;
        documentBackground = document.background;
        selectedIds = [];
        hoveredId = null;
        undoStack = [];
        redoStack = [];

        syncDocument();
        notify();

        return true;
    }

    function parseDocument(value: unknown): CanvasSerializedDocument {
        const input = typeof value === "string" ? JSON.parse(value) : value;

        if (!input || typeof input !== "object" || input.version !== 1 || !Array.isArray(input.shapes) || input.shapes.length > configValues.limits.maxShapes) {
            throw new TypeError(`createCanvas: unsupported or malformed canvas document.`);
        }

        validateColor(input.background, "background", canvas.ownerDocument);

        const ids = new Set<string>();
        const next = input.shapes.map(function (shape: CanvasDocumentInput["shapes"][number]) {
            for (const key of ["id", "type", "x", "y", "width", "height", "rotation", "opacity", "visible", "locked", "groupId", "style", "points", "text", "data", "bindings"]) {
                if (!shape || !Object.hasOwn(shape, key)) {
                    throw new TypeError(`createCanvas: serialized shapes must include '${key}'.`);
                }
            }

            for (const key of Object.keys(getShapeStyle())) {
                if (key === "textColor") continue;

                if (!shape.style || !Object.hasOwn(shape.style, key) || shape.style[key as keyof CanvasStyle] === undefined) {
                    throw new TypeError(`createCanvas: serialized styles must be complete.`);
                }
            }

            const parsed = parseShape(createMergedProperties(shape, {
                style: createMergedProperties(shape.style, {
                    textColor: shape.style.textColor === undefined ? shape.style.stroke : shape.style.textColor,
                }),
                label: shape.label === undefined || (typeof shape.label === "string" && !shape.label.trim()) ? "Label" : shape.label,
            }));

            if (ids.has(parsed.id)) {
                throw new TypeError(`createCanvas: document shape ids must be unique.`);
            }

            ids.add(parsed.id);

            return parsed;
        });

        validateBindings(next);

        return {
            version: 1,
            background: input.background,
            shapes: next,
            groups: parseGroups(input.groups, next),
        };
    }

    function parseGroups(value: unknown, entries: CanvasShape[]): CanvasGroup[] {
        if (value === undefined) {
            return getGroupsForShapes(entries, []);
        }

        if (!Array.isArray(value) || value.length > configValues.limits.maxShapes) {
            throw new TypeError(`createCanvas: groups must be an array within maxShapes.`);
        }

        const ids = new Set<string>();
        const members = new Map<string, string>();
        const shapes = new Map(entries.map(function (shape) { return [shape.id, shape]; }));
        const groups = value.map(function (group: CanvasGroup) {
            if (!group || typeof group.id !== "string" || !group.id || group.id.length > 256 || ids.has(group.id)) {
                throw new TypeError(`createCanvas: group ids must be unique nonempty strings of at most 256 characters.`);
            }

            validateGroupLabel(group.label);
            validateIds(group.shapeIds);

            if (group.shapeIds.length > entries.length) {
                throw new TypeError(`createCanvas: group shapeIds must identify unique document shapes.`);
            }

            ids.add(group.id);

            for (const id of group.shapeIds) {
                if (!shapes.has(id) || members.has(id) || shapes.get(id)!.groupId !== group.id) {
                    throw new TypeError(`createCanvas: group shapeIds must be unique document members matching shape.groupId.`);
                }

                members.set(id, group.id);
            }

            return {
                id: group.id,
                label: group.label,
                shapeIds: group.shapeIds.slice(),
            };
        });

        if (entries.some(function (shape) { return shape.groupId !== (members.get(shape.id) ?? null); })) {
            throw new TypeError(`createCanvas: every shape.groupId must match its group membership.`);
        }

        return getGroupsForShapes(entries, groups);
    }

    // endregion

    // region --- Coordinates and Bounds -------------------------------------------------------------------------------
    function getCanvasPointFromViewport(x: number, y: number): CanvasPoint {
        validatePoint({
            x: x,
            y: y,
        }, "point");

        return {
            x: (x - configValues.viewport.camera.x) / configValues.viewport.camera.zoom,
            y: (y - configValues.viewport.camera.y) / configValues.viewport.camera.zoom,
        };
    }

    function getViewportPointFromCanvas(x: number, y: number): CanvasPoint {
        validatePoint({
            x: x,
            y: y,
        }, "point");

        return {
            x: x * configValues.viewport.camera.zoom + configValues.viewport.camera.x,
            y: y * configValues.viewport.camera.zoom + configValues.viewport.camera.y,
        };
    }

    function getCanvasPointFromClient(x: number, y: number): CanvasPoint {
        const rect = canvas.getBoundingClientRect();

        return getCanvasPointFromViewport(x - rect.left, y - rect.top);
    }

    function getShapePointFromCanvas(id: string, x: number, y: number): CanvasPoint | null {
        validatePoint({
            x: x,
            y: y,
        }, "point");

        const shape = shapesById.get(id);

        return shape ? getLocalPoint(shape, { x: x, y: y }) : null;
    }

    function getCanvasPointFromShape(id: string, x: number, y: number): CanvasPoint | null {
        validatePoint({
            x: x,
            y: y,
        }, "point");

        const shape = shapesById.get(id);

        return shape ? getWorldPoint(shape, { x: x, y: y }) : null;
    }

    function getShapeBounds(id: string): CanvasBounds | null {
        const shape = shapesById.get(id);

        if (!shape) return null;

        const bounds = getBounds(shape);

        return {
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
        };
    }

    function getBounds(shape: CanvasShape): CanvasBounds {
        const cached = boundsCache.get(shape);

        if (cached) return cached;

        let bounds: CanvasBounds;

        if (shape.type === "ellipse") {
            const angle = shape.rotation * Math.PI / 180;
            const w = Math.hypot(shape.width * Math.cos(angle), shape.height * Math.sin(angle));
            const h = Math.hypot(shape.width * Math.sin(angle), shape.height * Math.cos(angle));

            bounds = {
                x: shape.x + (shape.width - w) / 2,
                y: shape.y + (shape.height - h) / 2,
                width: w,
                height: h,
            };
        } else if (["draw", "line", "arrow"].includes(shape.type)) {
            const points = shape.type === "arrow"
                ? shape.points.concat(getArrowHead(shape).map(function (point) {
                        return ({
                            x: point.x,
                            y: point.y,
                            pressure: 0.5,
                        });
                    }))
                : shape.points;

            bounds = getPointBounds(points.map(function (point) {
                return getWorldPoint(shape, point);
            }));
        } else {
            bounds = getPointBounds(getShapePolygon(shape));
        }

        boundsCache.set(shape, bounds);

        return bounds;
    }

    function getPaintBounds(shape: CanvasShape): CanvasBounds {
        return getExpandedBounds(getBounds(shape), shape.style.strokeWidth * (shape.type === "draw" ? 1 : 0.5));
    }

    function getCollectionBounds(collection: CanvasShape[]): CanvasBounds | null {
        if (!collection.length) return null;

        return getPointBounds(collection.flatMap(function (shape) {
            return getBoundsCorners(getBounds(shape));
        }));
    }

    function getDocumentBounds(): CanvasBounds | null {
        return getCollectionBounds(shapes.filter(function (shape) {
            return shape.visible;
        }));
    }

    // endregion

    // region --- Shape Labels -----------------------------------------------------------------------------------------
    function getShapeLabel(shape: CanvasShape, groups = groupsById, preview = false): CanvasShapeLabel | null {
        if (destroyed) return null;

        let groupText = configValues.shapes.groupLabel.enabled && isColorVisible(configValues.shapes.groupLabel.text.color) && shape.groupId
            ? groups
                .get(shape.groupId)?.label
                .replace(/\s+/g, " ")
                .trim() ?? null
            : null;
        let text = configValues.shapes.label.enabled && isColorVisible(configValues.shapes.label.text.color)
            ? shape.label
                    .replace(/\s+/g, " ")
                    .trim()
            : "";

        if (preview && labelEditing) {
            const value = labelEditing.value
                .replace(/\s+/g, " ")
                .trim() || " ";

            if (groupText && labelEditing.groupId && shape.groupId === labelEditing.groupId) {
                groupText = value;
            }

            if (text && !labelEditing.groupId && shape.id === labelEditing.shapeId) {
                text = value;
            }
        }

        const iconEnabled = configValues.shapes.lock.enabled && configValues.shapes.lock.icon.enabled && isColorVisible(shape.style.stroke);

        if (!text && !groupText && !iconEnabled) {
            return null;
        }

        const cached = shapeLabelCache.get(shape);

        if (cached === null || (cached && cached.text === text && cached.groupText === groupText)) {
            return cached;
        }

        let center = {
            x: shape.width / 2,
            y: shape.height / 2,
        };

        if (shape.type === "line" || shape.type === "arrow") {
            center = {
                x: (shape.points[0].x + shape.points[1].x) / 2,
                y: (shape.points[0].y + shape.points[1].y) / 2,
            };
        }

        if (shape.type === "polygon") {
            let area = 0, x = 0, y = 0;

            for (let i = 0; i < shape.points.length; i++) {
                const a = shape.points[i], b = shape.points[(i + 1) % shape.points.length];
                const cross = a.x * b.y - b.x * a.y;

                area += cross;
                x += (a.x + b.x) * cross;
                y += (a.y + b.y) * cross;
            }

            if (area) {
                center = {
                    x: x / (3 * area),
                    y: y / (3 * area),
                };
            }

            // A concave polygon's centroid can fall outside. Use an interior chord instead.
            if (!isPointInPolygon(center, shape.points)) {
                const intersections: number[] = [];

                for (let i = 0; i < shape.points.length; i++) {
                    const a = shape.points[i], b = shape.points[(i + 1) % shape.points.length];

                    if ((a.y > center.y) !== (b.y > center.y)) {
                        intersections.push(a.x + (center.y - a.y) * (b.x - a.x) / (b.y - a.y));
                    }
                }

                intersections.sort(function (a, b) { return a - b; });

                let widest = 0;

                for (let i = 1; i < intersections.length; i += 2) {
                    const width = intersections[i] - intersections[i - 1];

                    if (width > widest) {
                        widest = width;
                        center.x = (intersections[i] + intersections[i - 1]) / 2;
                    }
                }
            }
        }

        context.save();

        let width: number;
        let groupWidth = 0;

        try {
            context.font = getAnnotationFont(configValues.shapes.label.text);
            width = context.measureText(text).width;
            context.font = getAnnotationFont(configValues.shapes.groupLabel.text);

            if (groupText) {
                groupWidth = context.measureText(groupText).width;
            }
        } finally {
            context.restore();
        }
        const iconGap = text ? shapeLabelIconGap : 0;
        const iconWidth = iconEnabled ? shapeLabelIconSize + iconGap : 0;
        const nameWidth = width + iconWidth;
        const hasFirstRow = !!text || iconEnabled;
        const textHeight = text ? configValues.shapes.label.text.fontSize * configValues.shapes.label.text.lineHeight : 0;
        const nameHeight = Math.max(textHeight, iconEnabled ? shapeLabelIconSize : 0);
        const groupHeight = groupText ? configValues.shapes.groupLabel.text.fontSize * configValues.shapes.groupLabel.text.lineHeight : 0;
        const groupOffset = hasFirstRow && groupText ? (nameHeight + groupHeight) / 2 + 2 : 0;
        const label: CanvasShapeLabel = {
            text: text,
            groupText: groupText,
            nameWidth: nameWidth,
            groupWidth: groupWidth,
            nameHeight: nameHeight,
            groupHeight: groupHeight,
            firstHeight: hasFirstRow ? nameHeight : groupHeight,
            groupOffset: groupOffset,
            iconWidth: iconWidth,
            iconRise: iconWidth ? shapeLabelIconRise : 0,
            center: getWorldPoint(shape, center),
            width: Math.max(nameWidth, groupWidth),
            height: nameHeight + groupHeight + (hasFirstRow && groupText ? 2 : 0),
        };

        shapeLabelCache.set(shape, label);

        return label;
    }

    function getPreferredShapeLabel(shape: CanvasShape, zoom: number, groups = groupsById, preview = false): CanvasShapeLabel | null {
        const label = getShapeLabel(shape, groups, preview);

        if (!label || shape.type !== "arrow") return label;

        const start = getWorldPoint(shape, shape.points[0]), end = getWorldPoint(shape, shape.points[1]);
        const dx = end.x - start.x, dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        let nx = length ? dy / length : 0, ny = length ? -dx / length : -1;

        // Keep the same side when endpoints reverse: above the arrow, or left of a vertical arrow.
        if (Math.abs(ny) < 1e-10 ? nx > 0 : ny > 0) {
            nx = -nx;
            ny = -ny;
        }

        let clearance = shape.style.strokeWidth / 2;

        for (const point of getArrowHead(shape)) {
            const world = getWorldPoint(shape, point);

            clearance = Math.max(clearance, (world.x - label.center.x) * nx + (world.y - label.center.y) * ny);
        }

        // Project the entire horizontal icon/text box onto the normal, including the raised icon.
        const offset = clearance + (Math.abs(nx) * label.width / 2 + Math.abs(ny) * (label.height - label.firstHeight / 2 + label.iconRise) + 6) / zoom;

        return {
            text: label.text,
            groupText: label.groupText,
            nameWidth: label.nameWidth,
            groupWidth: label.groupWidth,
            nameHeight: label.nameHeight,
            groupHeight: label.groupHeight,
            firstHeight: label.firstHeight,
            groupOffset: label.groupOffset,
            iconWidth: label.iconWidth,
            iconRise: label.iconRise,
            width: label.width,
            height: label.height,
            center: {
                x: label.center.x + nx * offset,
                y: label.center.y + ny * offset,
            },
        };
    }

    function getShapeLabelLayout(shape: CanvasShape): CanvasShapeLabel | null {
        if (destroyed) return null;

        return getAnnotationLayout().labels.get(shape.id) ?? null;
    }

    function getShapeLabelBounds(shape: CanvasShape, zoom = configValues.viewport.camera.zoom, layout?: CanvasAnnotationLayout): CanvasBounds | null {
        const label = layout ? layout.labels.get(shape.id) : getShapeLabelLayout(shape);

        return label
            ? {
                    x: label.center.x - label.width / (2 * zoom),
                    y: label.center.y - (label.firstHeight / 2 + label.iconRise) / zoom,
                    width: label.width / zoom,
                    height: (label.height + label.iconRise) / zoom,
                }
            : null;
    }

    function getShapeLabelIconAtPoint(point: CanvasPoint): CanvasShape | null {
        const id = getShapeAtPoint(point.x, point.y);
        const shape = id ? shapesById.get(id) : null;
        const label = shape ? getShapeLabelLayout(shape) : null;

        if (!shape || !label?.iconWidth) return null;

        const zoom = configValues.viewport.camera.zoom;

        return isPointInBounds(point, {
            x: label.center.x - label.nameWidth / (2 * zoom),
            y: label.center.y - (shapeLabelIconSize / 2 + shapeLabelIconRise) / zoom,
            width: shapeLabelIconSize / zoom,
            height: shapeLabelIconSize / zoom,
        })
            ? shape
            : null;
    }

    function getLabelTextBounds(label: CanvasShapeLabel, group: boolean): CanvasBounds {
        const zoom = configValues.viewport.camera.zoom;
        const width = group ? label.groupWidth : label.nameWidth - label.iconWidth;
        const height = group ? label.groupHeight : label.nameHeight;

        return {
            x: label.center.x + (group ? -width / 2 : -label.nameWidth / 2 + label.iconWidth) / zoom,
            y: label.center.y + ((group ? label.groupOffset : 0) - height / 2) / zoom,
            width: Math.max(1, width) / zoom,
            height: height / zoom,
        };
    }

    function getLabelTextAtPoint(point: CanvasPoint): CanvasLabelEditing | null {
        const id = getShapeAtPoint(point.x, point.y);
        const shape = id ? shapesById.get(id) : null;
        const label = shape ? getShapeLabelLayout(shape) : null;

        if (!shape || !label) return null;

        if (label.groupText && shape.groupId && isPointInBounds(point, getLabelTextBounds(label, true))) {
            return {
                shapeId: shape.id,
                groupId: shape.groupId,
                value: groupsById.get(shape.groupId)!.label,
            };
        }

        if (label.text && isPointInBounds(point, getLabelTextBounds(label, false))) {
            return {
                shapeId: shape.id,
                groupId: null,
                value: shape.label,
            };
        }

        return null;
    }

    function applyShapeLabel(target: CanvasRenderingContext2D, shape: CanvasShape, zoom: number, layout?: CanvasAnnotationLayout, exporting = false) {
        const label = layout ? layout.labels.get(shape.id) : getShapeLabelLayout(shape);

        if (!label) return;

        let icon = shapeLabelIcons.get(shape.locked);

        if (label.iconWidth && !icon) {

            // Lucide lock and lock-open share the same body.
            icon = new Path2D(shape.locked ? "M7 11V7a5 5 0 0 1 10 0v4" : "M7 11V7a5 5 0 0 1 9.9-1");

            icon.roundRect(3, 11, 18, 11, 2);

            shapeLabelIcons.set(shape.locked, icon);
        }

        target.save();

        try {
            target.translate(label.center.x, label.center.y);
            target.scale(1 / zoom, 1 / zoom);

            target.font = getAnnotationFont(configValues.shapes.label.text);
            target.textAlign = "left";
            target.textBaseline = "middle";
            target.globalAlpha = shape.opacity;
            target.fillStyle = resolveColor(configValues.shapes.label.text.color);
            const editing = !exporting && labelEditing?.shapeId === shape.id;

            if (label.text && !(editing && !labelEditing?.groupId)) {
                target.fillText(label.text, -label.nameWidth / 2 + label.iconWidth, 0);
            }

            if (label.groupText && !(editing && labelEditing?.groupId)) {
                target.textAlign = "center";
                target.font = getAnnotationFont(configValues.shapes.groupLabel.text);
                target.fillStyle = resolveColor(configValues.shapes.groupLabel.text.color);

                target.fillText(label.groupText, 0, label.groupOffset);
            }

            if (label.iconWidth && icon) {
                target.translate(-label.nameWidth / 2, -shapeLabelIconSize / 2 - shapeLabelIconRise);
                target.scale(shapeLabelIconSize / 24, shapeLabelIconSize / 24);

                target.strokeStyle = resolveColor(shape.style.stroke);
                target.lineWidth = 2;
                target.lineCap = "round";
                target.lineJoin = "round";

                target.setLineDash([]);
                target.stroke(icon);
            }
        } finally {
            target.restore();
        }
    }

    // endregion

    // region --- Spatial Index ----------------------------------------------------------------------------------------
    function getCellKeys(bounds: CanvasBounds): string[] | null {
        const left = Math.floor(bounds.x / 256), right = Math.floor((bounds.x + bounds.width) / 256);
        const top = Math.floor(bounds.y / 256), bottom = Math.floor((bounds.y + bounds.height) / 256);

        if ((right - left + 1) * (bottom - top + 1) > 4096) {
            return null;
        }

        const keys: string[] = [];

        for (let y = top; y <= bottom; y++) {
            for (let x = left; x <= right; x++) {
                keys.push(`${x},${y}`);
            }
        }

        return keys;
    }

    function getCandidates(bounds: CanvasBounds): Set<string> {
        const keys = getCellKeys(bounds);

        if (!keys) return new Set(shapesById.keys());

        const ids = new Set(largeShapes);

        for (const key of keys) {
            for (const id of cells.get(key) ?? []) {
                ids.add(id);
            }
        }

        return ids;
    }

    function syncSpatialIndex() {
        for (const [id, old] of indexedShapes) {
            if (shapesById.get(id) === old) continue;

            for (const key of shapeCells.get(id) ?? []) {
                const bucket = cells.get(key);

                bucket?.delete(id);

                if (!bucket?.size) {
                    cells.delete(key);
                }
            }

            shapeCells.delete(id);
            largeShapes.delete(id);
            indexedShapes.delete(id);
        }

        for (const shape of shapes) {
            if (indexedShapes.has(shape.id)) continue;

            indexedShapes.set(shape.id, shape);

            const keys = getCellKeys(getExpandedBounds(getBounds(shape), Math.max(shape.style.strokeWidth, shape.type === "arrow" ? 20 : 0)));

            if (!keys) {
                largeShapes.add(shape.id);

                continue;
            }

            shapeCells.set(shape.id, keys);

            for (const key of keys) {
                let bucket = cells.get(key);

                if (!bucket) {
                    bucket = new Set();

                    cells.set(key, bucket);
                }

                bucket.add(shape.id);
            }
        }
    }

    // endregion

    // region --- Hit Testing ------------------------------------------------------------------------------------------
    /** Coordinates are in document units; tolerance is in viewport CSS pixels. */

    function getShapeAtPoint(x: number, y: number, tolerance = 6): string | null {
        if (destroyed) return null;

        validatePoint({
            x: x,
            y: y,
        }, "point");
        validateNumber(tolerance, "tolerance", 0, 1000);

        const margin = tolerance / configValues.viewport.camera.zoom;
        const candidates = getCandidates({
            x: x - margin,
            y: y - margin,
            width: margin * 2,
            height: margin * 2,
        });
        const layout = getAnnotationLayout();

        // Labels paint above geometry, in shape order; pick those same visible targets first.
        for (let i = shapes.length - 1; i >= 0; i--) {
            const shape = shapes[i];
            const bounds = shape.visible && shape.opacity > 0 ? getShapeLabelBounds(shape, configValues.viewport.camera.zoom, layout) : null;

            if (bounds && isPointInBounds({
                x: x,
                y: y,
            }, getExpandedBounds(bounds, margin))) {
                return shape.id;
            }
        }

        for (let i = shapes.length - 1; i >= 0; i--) {
            const shape = shapes[i];
            const hit = shape.visible && shape.opacity > 0 && candidates.has(shape.id) && isShapeHit(shape, {
                x: x,
                y: y,
            }, margin);

            if (destroyed) return null;
            if (hit) return shape.id;
        }

        return null;
    }

    function getShapesInBounds(bounds: CanvasBounds, mode: "intersect" | "contain" = "intersect"): string[] {
        if (destroyed) return [];

        validateBounds(bounds);

        if (mode !== "intersect" && mode !== "contain") {
            throw new TypeError(`createCanvas: bounds mode must be 'intersect' or 'contain'.`);
        }

        const candidates = getCandidates(bounds);

        return shapes
            .filter(function (shape) {
                return shape.visible && shape.opacity > 0 && (candidates.has(shape.id) || !!getShapeLabel(shape)) && hasShapePaint(shape) && isShapeInBounds(shape, bounds, mode);
            })
            .map(function (shape) {
                return shape.id;
            });
    }

    function resolveColorVariables(value: string, styles: CSSStyleDeclaration, active: Set<string>): string | null {
        const start = value.search(/var\(/iu);

        if (start < 0) return value;

        let depth = 1, comma = -1, end = start + 4;

        for (; end < value.length; end++) {
            const character = value[end];

            if (character === "\\") {
                end++;
                continue;
            }

            if (character === "(") {
                depth++;
            } else if (character === ")") {
                depth--;
                if (depth === 0) break;
            } else if (character === "," && depth === 1 && comma < 0) {
                comma = end;
            }
        }

        if (depth !== 0) return null;

        const name = value
            .slice(start + 4, comma < 0 ? end : comma)
            .trim();

        if (!name.startsWith("--")) return null;

        const current = active.has(name)
            ? ""
            : styles
                    .getPropertyValue(name)
                    .trim();
        const replacement = current || (comma < 0
            ? null
            : value
                    .slice(comma + 1, end)
                    .trim());

        if (replacement === null) return null;

        const nextActive = new Set(active);

        nextActive.add(name);

        const resolved = resolveColorVariables(replacement, styles, nextActive);

        if (resolved === null) return null;

        return resolveColorVariables(value.slice(0, start) + resolved + value.slice(end + 1), styles, active);
    }

    function resolveColor(color: string): string {
        if (!/var\(/iu.test(color) || !ownerWindow?.getComputedStyle) {
            return color;
        }

        const cached = resolvedColors.get(color);

        if (cached !== undefined) return cached;

        const value = resolveColorVariables(color, ownerWindow.getComputedStyle(canvas), new Set()) ?? "transparent";
        const resolved = ownerWindow.CSS?.supports && !ownerWindow.CSS.supports("color", value) ? "transparent" : value;

        if (resolvedColors.size >= 256) {
            resolvedColors.clear();
        }

        resolvedColors.set(color, resolved);

        return resolved;
    }

    function syncColors(): boolean {
        if (destroyed || rendering) return false;

        resolvedColors.clear();
        colorVisibility.clear();

        shapeLabelCache = new WeakMap();
        annotationCache = null;

        syncTextEditor();
        syncLabelEditor();
        startRender();

        return true;
    }

    function isColorVisible(color: string): boolean {
        const resolved = resolveColor(color);

        if (resolved === "transparent") return false;

        const cached = colorVisibility.get(resolved);

        if (cached !== undefined) return cached;

        if (!colorCanvas) {
            colorCanvas = ownerDocument.createElement("canvas");
            colorCanvas.width = 1;
            colorCanvas.height = 1;
        }

        const target = colorCanvas.getContext("2d")!;

        target.clearRect(0, 0, 1, 1);

        target.fillStyle = "#000000";
        target.fillStyle = resolved;

        target.fillRect(0, 0, 1, 1);

        const visible = target.getImageData(0, 0, 1, 1).data[3] > 0;

        if (colorVisibility.size >= 256) {
            colorVisibility.clear();
        }

        colorVisibility.set(resolved, visible);

        return visible;
    }

    function hasShapePaint(shape: CanvasShape): boolean {
        if (getShapeLabel(shape)) {
            return true;
        }

        if (["draw", "line", "arrow"].includes(shape.type)) {
            return (shape.type === "arrow" || shape.style.strokeWidth > 0) && isColorVisible(shape.style.stroke);
        }

        if ((shape.type !== "text" && shape.style.strokeWidth > 0 && isColorVisible(shape.style.stroke)) || ((shape.type === "text" || !!shape.text) && isColorVisible(shape.style.textColor))) {
            return true;
        }

        return !["draw", "line", "arrow", "text"].includes(shape.type) && isColorVisible(shape.style.fill);
    }

    function isShapeHit(shape: CanvasShape, point: CanvasPoint, tolerance: number): boolean {
        if (destroyed) return false;

        const local = getLocalPoint(shape, point);
        const width = shape.width, height = shape.height;
        const margin = tolerance + shape.style.strokeWidth * (shape.type === "draw" ? 1 : 0.5);

        if (!isPointInBounds(point, getExpandedBounds(getBounds(shape), margin + (shape.type === "arrow" ? 20 : 0)))) {
            return false;
        }

        const strokeVisible = isColorVisible(shape.style.stroke);
        const hasStroke = strokeVisible && shape.style.strokeWidth > 0;

        if (["draw", "line", "arrow"].includes(shape.type)) {
            if (!strokeVisible) return false;

            if (shape.type === "draw") {
                return isStrokeHit(shape, local, local, tolerance);
            }

            const points = shape.points;

            for (let i = 1; i < points.length; i++) {
                if (hasStroke && getSegmentDistance(local, points[i - 1], points[i]) <= tolerance + shape.style.strokeWidth / 2) {
                    return true;
                }
            }

            if (shape.type === "arrow") {
                const head = getArrowHead(shape);

                return isPointInPolygon(local, head) || head.some(function (point, i) {
                    return getSegmentDistance(local, point, head[(i + 1) % head.length]) <= tolerance;
                });
            }

            return false;
        }

        const filled = (shape.type !== "text" && isColorVisible(shape.style.fill)) || ((shape.type === "text" || !!shape.text) && isColorVisible(shape.style.textColor));
        const edgeMargin = tolerance + (hasStroke ? shape.style.strokeWidth / 2 : 0);

        if (shape.type === "ellipse") {
            const nx = (local.x - width / 2) / (width / 2), ny = (local.y - height / 2) / (height / 2);
            const distance = Math.hypot(nx, ny);

            if (filled && distance <= 1) return true;

            return (filled || hasStroke) && getEllipseDistance(local, width, height) <= edgeMargin;
        }

        const polygon = getShapePolygon(shape);

        if (filled && isPointInPolygon(point, polygon)) {
            return true;
        }

        return (filled || hasStroke) && polygon.some(function (a, i) {
            return getSegmentDistance(point, a, polygon[(i + 1) % polygon.length]) <= edgeMargin;
        });
    }

    function isShapeInBounds(shape: CanvasShape, bounds: CanvasBounds, mode: "intersect" | "contain"): boolean {
        const shapeBounds = getBounds(shape);
        const labelBounds = getShapeLabelBounds(shape);

        if (mode === "contain") {
            return getBoundsCorners(shapeBounds)
                .concat(labelBounds ? getBoundsCorners(labelBounds) : [])
                .every(function (point) {
                    return isPointInBounds(point, bounds);
                });
        }

        if (labelBounds && isBoundsIntersecting(labelBounds, bounds)) {
            return true;
        }

        if (!isBoundsIntersecting(getPaintBounds(shape), bounds)) {
            return false;
        }

        const radius = isColorVisible(shape.style.stroke) ? shape.style.strokeWidth / 2 : 0;

        if (shape.type === "polygon") {
            const polygon = getShapePolygon(shape);
            const corners = getBoundsCorners(bounds);
            const filled = isColorVisible(shape.style.fill) || (!!shape.text && isColorVisible(shape.style.textColor));

            if (filled && (polygon.some(function (point) { return isPointInBounds(point, bounds); }) || corners.some(function (point) { return isPointInPolygon(point, polygon); }))) {
                return true;
            }

            return (filled || radius > 0) && polygon.some(function (point, index) {
                if (isPointInBounds(point, bounds)) {
                    return true;
                }

                return corners.some(function (corner, cornerIndex) {
                    return getSegmentSeparation(point, polygon[(index + 1) % polygon.length], corner, corners[(cornerIndex + 1) % corners.length]) <= radius;
                });
            });
        }

        if (shape.type === "ellipse") {
            if (isPointInBounds({
                x: shape.x + shape.width / 2,
                y: shape.y + shape.height / 2,
            }, bounds)) {
                return true;
            }

            const corners = getBoundsCorners(bounds).map(function (point) {
                return getLocalPoint(shape, point);
            });

            if (corners.some(function (point) {
                return Math.hypot(point.x / (shape.width / 2) - 1, point.y / (shape.height / 2) - 1) <= 1;
            })) {
                return true;
            }

            return corners.some(function (point, index) {
                return getEllipseSegmentDistance(point, corners[(index + 1) % 4], shape.width, shape.height) <= radius;
            });
        }

        const path = ["draw", "line", "arrow"].includes(shape.type);
        let points: CanvasPoint[];

        if (!path) {
            points = getShapePolygon(shape);
        } else if (shape.type === "arrow" && !radius) {
            points = [];
        } else {
            const samples = shape.type === "draw" ? getStrokeSamples(shape) : shape.points;

            points = samples.map(function (point) { return getWorldPoint(shape, point); });
        }

        if (points.some(function (point) {
            return isPointInBounds(point, bounds);
        })) {
            return true;
        }

        const corners = getBoundsCorners(bounds);
        const head = shape.type === "arrow"
            ? getArrowHead(shape).map(function (point) {
                    return getWorldPoint(shape, point);
                })
            : [];

        if (head.some(function (point) {
            return isPointInBounds(point, bounds);
        })) {
            return true;
        }

        for (let i = 0; i < 4; i++) {
            const a = corners[i], b = corners[(i + 1) % 4];

            if (shape.type === "draw" ? isStrokeHit(shape, getLocalPoint(shape, a), getLocalPoint(shape, b), 0) : isPathHitBySegment(points, a, b, radius, !path)) {
                return true;
            }

            if (head.length && isPathHitBySegment(head, a, b, 0, true)) {
                return true;
            }
        }

        return false;
    }

    function isStrokeHit(shape: CanvasShape, start: CanvasPoint, end: CanvasPoint, tolerance: number): boolean {
        if (!shape.style.strokeWidth) return false;

        const points = getStrokeSamples(shape);
        const dashed = shape.style.dash !== "solid" && points.length > 1;

        for (let i = 0; i < points.length; i++) {
            const point = points[i], radius = shape.style.strokeWidth * (dashed ? 0.5 : 0.25 + point.pressure * 0.75);

            if (getSegmentDistance(point, start, end) <= tolerance + radius) {
                return true;
            }

            if (!i) continue;

            const previous = points[i - 1], oldRadius = shape.style.strokeWidth * (dashed ? 0.5 : 0.25 + previous.pressure * 0.75);

            if (radius === oldRadius) {
                if (getSegmentSeparation(start, end, previous, point) <= tolerance + radius) {
                    return true;
                }
            } else if (isPathHitBySegment(getStrokeSegmentPolygon(previous, point, oldRadius, radius), start, end, tolerance, true)) {
                return true;
            }
        }

        return false;
    }

    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    function getInitialConfig(): CanvasConfigValues {
        const values = getMergedConfigValue(getDefaultConfig(), {
            readOnly: initialReadOnly,
            viewport: initialViewport,
            tools: initialTools,
            grid: initialGrid,
            alignment: initialAlignment,
            selection: initialSelection,
            shapes: initialShapesConfig,
            measurements: initialMeasurements,
            shortcuts: initialShortcuts,
            history: initialHistory,
            limits: initialLimits,
            events: initialEvents,
        }, "config") as CanvasConfigValues;

        values.tools.activeTool = getAvailableTool(values.tools.activeTool, values);

        validateConfigValues(values, canvas.ownerDocument);

        values.viewport.camera.zoom = Math.max(values.viewport.zoom.min, Math.min(values.viewport.zoom.max, values.viewport.camera.zoom));
        return values;
    }

    function getConfigSnapshot(): CanvasConfigSnapshot {
        const snapshot: CanvasConfigSnapshot & { events?: CanvasConfigValues["events"] } = Object.assign({}, configValues);

        delete snapshot.events;

        return getFrozenCopy(snapshot);
    }

    function resetToolInteraction() {
        if (labelEditing) resetLabelEditing(false);

        applyGestureCancellation();

        if (editingId) resetTextEditing();

        if (keyboardTransaction && transaction) {
            resetTransaction();
        }

        hoveredId = null;
    }

    function setReadOnly(value: boolean) {
        if (value === configValues.readOnly) return;

        const revision = ++toolRevision;

        configValues.readOnly = value;
        configValues.tools.activeTool = getAvailableTool(configValues.tools.activeTool, configValues);
        if (value) resetToolInteraction();

        if (!isMutable() || revision !== toolRevision) {
            return;
        }

        notify();
    }

    function applyConfigValues<Key extends Exclude<keyof CanvasConfigValues, "readOnly">>(key: Key, value: CanvasConfigValues[Key]) {
        if (!isMutable() || isEqual(configValues[key], value)) {
            return;
        }

        const previousTool = configValues.tools.activeTool;
        const previousViewport = configValues.viewport;
        const previousCamera = previousViewport.camera;

        configValues[key] = value;

        if (key === "tools") {
            const requestedTool = configValues.tools.activeTool;
            const available = getAvailableTool(previousTool, configValues) === previousTool;

            configValues.tools.activeTool = previousTool;

            if (!available) {
                const revision = ++toolRevision;

                configValues.tools.activeTool = requestedTool !== previousTool && getAvailableTool(requestedTool, configValues) === requestedTool ? requestedTool : getAvailableTool("select", configValues);

                resetToolInteraction();

                if (!isMutable() || revision !== toolRevision) {
                    return;
                }
            } else if (requestedTool === null || getAvailableTool(requestedTool, configValues) === requestedTool) {
                if (setTool(requestedTool)) return;
            }
        }

        if (key === "viewport") {
            const navigation = configValues.viewport;
            const requestedCamera = navigation.camera;

            if ((gesture?.mode === "panning" && (!navigation.pan.enabled || !navigation.pan.dragPan.enabled)) || (gesture?.mode === "pinching" && (!navigation.zoom.enabled || !navigation.zoom.pinch.enabled))) {
                applyGestureCancellation();

                if (!isEqual(previousCamera, requestedCamera)) {
                    navigation.camera = requestedCamera;
                }
            }

            navigation.camera.zoom = Math.max(navigation.zoom.min, Math.min(navigation.zoom.max, navigation.camera.zoom));

            if (gesture?.mode === "pinching" && previousViewport.pan.enabled && !navigation.pan.enabled && pointers.size >= 2) {
                const [a, b] = Array.from(pointers.values());
                const midpoint = {
                    x: (a.x + b.x) / 2,
                    y: (a.y + b.y) / 2,
                };

                gesture.camera = {
                    zoom: navigation.camera.zoom,
                    x: navigation.camera.x,
                    y: navigation.camera.y,
                };
                gesture.origin = midpoint;
                gesture.start = getCanvasPointFromViewport(midpoint.x, midpoint.y);
                gesture.pinchDistance = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
            }

            syncViewport();
        }

        if (key === "history") {
            if (!configValues.history.enabled) {
                if (transaction) {
                    transaction.recordHistory = false;
                }

                undoStack = [];
                redoStack = [];
            } else {
                undoStack.splice(0, Math.max(0, undoStack.length - configValues.history.limit));
                redoStack.splice(0, Math.max(0, redoStack.length - configValues.history.limit));
            }
        }

        if (key === "limits") {
            if (textEditor) {
                textEditor.maxLength = configValues.limits.maxTextLength;
            }

            if (labelEditor) {
                labelEditor.maxLength = configValues.limits.maxTextLength;
            }
        }

        if (key === "shortcuts" && !configValues.shortcuts.enabled) {
            if (keyboardTransaction) applyHistoryCommit();

            spacePressed = false;
        }

        if (key === "shapes") {
            shapeLabelCache = new WeakMap();
            annotationCache = null;

            if (!configValues.shapes.lock.enabled || !configValues.shapes.lock.icon.enabled) {
                labelIconClickId = null;
                labelIconDoubleClickId = null;
            }
        }

        if (key === "alignment" || key === "grid") {
            snapLines = [];
        }

        if (key === "events") {
            reportError = createErrorReporter(configValues.events.onError);
        }

        notify();
    }

    // endregion

    // region --- Camera -----------------------------------------------------------------------------------------------
    function setCamera(value: Partial<CanvasCamera>): boolean {
        if (!isMutable()) return false;

        const next = {
            x: value.x ?? configValues.viewport.camera.x,
            y: value.y ?? configValues.viewport.camera.y,
            zoom: Math.max(configValues.viewport.zoom.min, Math.min(configValues.viewport.zoom.max, value.zoom ?? configValues.viewport.camera.zoom)),
        };

        if (isEqual(next, configValues.viewport.camera)) {
            return false;
        }

        configValues.viewport.camera = next;

        notify();

        return true;
    }

    function setZoom(zoom: number): boolean {
        return zoomToPoint(zoom, viewport.width / 2, viewport.height / 2);
    }

    function zoomToPoint(zoom: number, x: number, y: number): boolean {
        if (!isMutable()) return false;

        validateNumber(zoom, "zoom", 1e-06, 1e6);

        const point = getCanvasPointFromViewport(x, y);
        const next = Math.max(configValues.viewport.zoom.min, Math.min(configValues.viewport.zoom.max, zoom));

        const pan = getClampedPan(x - point.x * next, y - point.y * next);

        return setCamera({
            x: pan.x,
            y: pan.y,
            zoom: next,
        });
    }

    function zoomIn(): boolean {
        return setZoom(configValues.viewport.camera.zoom * configValues.viewport.zoom.step);
    }

    function zoomOut(): boolean {
        return setZoom(configValues.viewport.camera.zoom / configValues.viewport.zoom.step);
    }

    function zoomToFit(padding = 40): boolean {
        return isMutable() ? applyFit(getDocumentBounds(), padding) : false;
    }

    function zoomToSelection(padding = 40): boolean {
        return isMutable() ? applyFit(getSelectionBounds(), padding) : false;
    }

    function reset(): boolean {
        return setCamera({
            x: 0,
            y: 0,
            zoom: 1,
        });
    }

    function getClampedPan(x: number, y: number): CanvasPoint {
        return {
            x: Math.max(-1e15, Math.min(1e15, x)),
            y: Math.max(-1e15, Math.min(1e15, y)),
        };
    }

    function applyFit(bounds: CanvasBounds | null, padding: number): boolean {
        validateNumber(padding, "padding", 0, 1e6);

        if (!bounds || !viewport.width || !viewport.height) {
            return false;
        }

        const zoom = Math.max(configValues.viewport.zoom.min, Math.min(configValues.viewport.zoom.max, Math.max(1, viewport.width - padding * 2) / Math.max(1, bounds.width), Math.max(1, viewport.height - padding * 2) / Math.max(1, bounds.height)));

        return setCamera({
            x: viewport.width / 2 - (bounds.x + bounds.width / 2) * zoom,
            y: viewport.height / 2 - (bounds.y + bounds.height / 2) * zoom,
            zoom: zoom,
        });
    }

    // endregion

    // region --- Tools and Style --------------------------------------------------------------------------------------
    function setTool(value: CanvasTool | null): boolean {
        if (!isMutable()) return false;

        if (getAvailableTool(value, configValues) !== value) {
            return false;
        }

        const revision = ++toolRevision;

        if (configValues.tools.activeTool === value) {
            return false;
        }

        if (labelEditing) resetLabelEditing(false);

        if (vertexEditingId) {
            if (gesture) {
                gesture = null;

                pointers.clear();

                for (const id of Array.from(capturedPointers)) clearPointerCapture(id);
            }

            applyVertexChanges();
        }

        if (gesture) {
            resetInteraction();
        }

        lineDraft = null;
        arrowDraft = null;

        if (!isMutable() || revision !== toolRevision) {
            return false;
        }

        if (editingId) {
            applyTextChanges();
        }

        if (!isMutable() || revision !== toolRevision) {
            return false;
        }

        configValues.tools.activeTool = value;
        hoveredId = null;

        notify();

        return true;
    }

    function getUpdatedStyle(base: CanvasStyle, patch: Partial<CanvasStyle> = {}, note = false): CanvasStyle {
        const fill = note ? "#fef08a" : base.fill;

        return {
            stroke: patch.stroke ?? base.stroke,
            textColor: patch.textColor ?? base.textColor,
            fill: patch.fill ?? fill,
            strokeWidth: patch.strokeWidth ?? base.strokeWidth,
            dash: patch.dash ?? base.dash,
            fontFamily: patch.fontFamily ?? base.fontFamily,
            fontSize: patch.fontSize ?? base.fontSize,
            fontWeight: patch.fontWeight ?? base.fontWeight,
            textAlign: patch.textAlign ?? base.textAlign,
            lineHeight: patch.lineHeight ?? base.lineHeight,
        };
    }

    function getShapeStyle(): CanvasStyle {
        return getConfigStyle(configValues.shapes);
    }

    // endregion

    // region --- Measurements -----------------------------------------------------------------------------------------
    function formatMeasurement(value: number, unit?: CanvasMeasurementUnit): CanvasMeasurement | null {
        validateNumber(value, "measurement value", 0, Number.MAX_VALUE);

        const measurement = configValues.measurements;

        if (destroyed) return null;

        const units = getMeasurementUnits(measurement.system);

        if (unit !== undefined && !units.includes(unit)) {
            throw new TypeError(`createCanvas: display unit must belong to the configured measurement system.`);
        }

        const meters = value * getMeasurementFactor(measurement.baseUnit);

        if (!Number.isFinite(meters)) {
            throw new TypeError(`createCanvas: measurement exceeds numeric limits.`);
        }

        let display = unit ?? measurement.display;

        if (display === "auto") {
            display = units[0];

            for (const candidate of units) {
                if (meters >= getMeasurementFactor(candidate)) {
                    display = candidate;
                }
            }
        }

        const converted = meters / getMeasurementFactor(display);

        if (!Number.isFinite(converted)) {
            throw new TypeError(`createCanvas: measurement exceeds numeric limits.`);
        }

        const text = formatMeasurementNumber(converted, measurement.precision);

        return {
            value: converted,
            unit: display,
            text: `${text} ${display}`,
        };
    }

    function getDistanceMeasurement(start: CanvasPoint, end: CanvasPoint, unit?: CanvasMeasurementUnit): CanvasMeasurement | null {
        validatePoint(start, "start");
        validatePoint(end, "end");

        const measurement = configValues.measurements;

        if (destroyed) return null;

        return formatMeasurement(Math.hypot(end.x - start.x, end.y - start.y) / configValues.grid.size * measurement.unitsPerGridSpace, unit);
    }

    function applyMeasurements(target: CanvasRenderingContext2D, layout = getAnnotationLayout(), zoom = configValues.viewport.camera.zoom, bounds?: CanvasBounds) {
        target.save();

        try {
            target.font = `${configValues.measurements.text.fontSize / zoom}px ${configValues.measurements.text.fontFamily}`;
            target.textAlign = "center";
            target.textBaseline = "middle";
            target.lineWidth = 1 / zoom;
            target.lineCap = "butt";

            target.setLineDash([]);

            for (const label of layout.measurements) {
                const box = getAnnotationBounds(label);
                const anchor = label.connectorAnchor;
                const paintBounds = anchor ? getExpandedBounds(getPointBounds([...getBoundsCorners(box), anchor]), 0.5) : box;

                if (bounds && !isBoundsIntersecting({
                    x: paintBounds.x / zoom,
                    y: paintBounds.y / zoom,
                    width: paintBounds.width / zoom,
                    height: paintBounds.height / zoom,
                }, bounds)) {
                    continue;
                }

                target.globalAlpha = label.opacity;

                if (anchor) {
                    const dx = anchor.x - label.center.x, dy = anchor.y - label.center.y;
                    const distance = Math.max(Math.abs(dx) / (label.width / 2), Math.abs(dy) / (label.height / 2));

                    if (distance > 1) {
                        target.strokeStyle = resolveColor(configValues.measurements.connector ?? label.connectorColor ?? label.color);

                        target.beginPath();
                        target.moveTo(anchor.x / zoom, anchor.y / zoom);
                        target.lineTo((label.center.x + dx / distance) / zoom, (label.center.y + dy / distance) / zoom);
                        target.stroke();
                    }
                }

                target.fillStyle = resolveColor(label.color);

                target.fillText(label.text, label.center.x / zoom, label.center.y / zoom);
            }
        } finally {
            target.restore();
        }
    }

    // endregion

    // region --- Annotation Placement ---------------------------------------------------------------------------------
    function getAnnotationLayout(exporting = false): CanvasAnnotationLayout {
        if (destroyed) {
            return {
                labels: new Map(),
                measurements: [],
                offsets: new Map(),
            };
        }

        const zoom = exporting ? 1 : configValues.viewport.camera.zoom;
        const collection = exporting ? getPublishedShapes() : shapes;
        const groups = exporting ? overlapPreview?.groups ?? shapeGroups : shapeGroups;
        const signature = [zoom, configValues.viewport.camera.x, configValues.viewport.camera.y, viewport.width, viewport.height, JSON.stringify(configValues.shapes.label), JSON.stringify(configValues.shapes.groupLabel), JSON.stringify(configValues.shapes.lock), configValues.grid.size, JSON.stringify(configValues.measurements), configValues.shapes.stroke.color, configValues.selection.outline, annotationDraftRevision].join("|");

        if (!exporting && annotationCache?.shapes === shapes && annotationCache.groups === groups && annotationCache.signature === signature) {
            return annotationCache.layout;
        }

        const labelGroups = groups === shapeGroups ? groupsById : new Map(groups.map(function (group) { return [group.id, group]; }));
        const labels = new Map<string, CanvasShapeLabel>();
        const annotations: CanvasAnnotation[] = [];
        const obstacles: CanvasAnnotationObstacle[] = [];
        const polygons: CanvasAnnotationObstacle[] = [];
        const measurementBounds = exporting
            ? null
            : {
                    x: -configValues.viewport.camera.x - 240,
                    y: -configValues.viewport.camera.y - 240,
                    width: viewport.width + 480,
                    height: viewport.height + 480,
                };

        for (const shape of collection) {
            if (!shape.visible || shape.opacity <= 0) {
                continue;
            }

            addAnnotationGeometry(obstacles, shape, zoom, configValues.measurements.enabled ? polygons : undefined);

            const label = getPreferredShapeLabel(shape, zoom, labelGroups, !exporting);

            if (!label) continue;

            labels.set(shape.id, label);

            const bounds = getBounds(shape);

            annotations.push({
                key: `label:${shape.id}`,
                shapeId: shape.id,
                kind: "label",
                text: label.text,
                center: {
                    x: label.center.x * zoom,
                    y: label.center.y * zoom + (label.height - label.firstHeight - label.iconRise) / 2,
                },
                width: label.width,
                height: label.height + label.iconRise,
                color: shape.style.stroke,
                opacity: shape.opacity,
                interior: shape.type === "polygon"
                    ? {
                            x: bounds.x * zoom,
                            y: bounds.y * zoom,
                            width: bounds.width * zoom,
                            height: bounds.height * zoom,
                        }
                    : undefined,
            });
        }

        if (!exporting && arrowDraft) {
            addAnnotationGeometry(obstacles, arrowDraft, zoom);
        }

        if (!exporting && lineDraft) {
            if (isColorVisible(configValues.selection.outline)) {
                addAnnotationEdges(obstacles, [lineDraft.start, lineDraft.preview], false, 1 / zoom, zoom);
            }
        }

        if (configValues.measurements.enabled) {
            context.save();

            try {
                context.font = `${configValues.measurements.text.fontSize}px ${configValues.measurements.text.fontFamily}`;

                // Shape names always reserve their space before transient or completed measurements.
                const limit = annotations.length + 500;

                if (!exporting && lineDraft) {
                    addMeasurementAnnotations(annotations, [lineDraft.start, lineDraft.preview], false, "draft:line", configValues.shapes.stroke.color, 1, zoom, limit, measurementBounds, true);
                }

                if (!exporting && arrowDraft) {
                    addMeasurementAnnotations(annotations, arrowDraft.points.map(function (point) { return getWorldPoint(arrowDraft!, point); }), false, "draft:arrow", arrowDraft.style.stroke, arrowDraft.opacity, zoom, limit, measurementBounds, true);
                }

                for (const shape of collection) {
                    if (annotations.length >= limit) break;

                    if (!shape.visible || shape.opacity <= 0 || !["polygon", "rectangle", "diamond", "triangle", "line", "arrow"].includes(shape.type)) {
                        continue;
                    }

                    const closed = shape.type !== "line" && shape.type !== "arrow";
                    const points = (closed ? getLocalShapePolygon(shape) : shape.points).map(function (point) { return getWorldPoint(shape, point); });

                    addMeasurementAnnotations(annotations, points, closed, `measurement:${shape.id}`, shape.style.stroke, shape.opacity, zoom, limit, measurementBounds, false, shape.id, shape.style.strokeWidth);
                }
            } finally {
                context.restore();
            }
        }

        const placed = getAnnotationPlacements(annotations, obstacles, polygons, exporting ? new Map() : annotationCache?.layout.offsets ?? new Map());
        const layout: CanvasAnnotationLayout = {
            labels: new Map(),
            measurements: [],
            offsets: placed.offsets,
        };

        for (const annotation of placed.annotations) {
            if (annotation.kind === "label" && annotation.shapeId !== null) {
                const label = labels.get(annotation.shapeId)!;

                layout.labels.set(annotation.shapeId, {
                    text: label.text,
                    groupText: label.groupText,
                    nameWidth: label.nameWidth,
                    groupWidth: label.groupWidth,
                    nameHeight: label.nameHeight,
                    groupHeight: label.groupHeight,
                    firstHeight: label.firstHeight,
                    groupOffset: label.groupOffset,
                    iconWidth: label.iconWidth,
                    iconRise: label.iconRise,
                    width: label.width,
                    height: label.height,
                    center: {
                        x: annotation.center.x / zoom,
                        y: (annotation.center.y - (label.height - label.firstHeight - label.iconRise) / 2) / zoom,
                    },
                });
            } else {
                layout.measurements.push(annotation);
            }
        }

        if (!exporting) {
            annotationCache = {
                shapes: shapes,
                groups: groups,
                signature: signature,
                layout: layout,
            };
        }

        return layout;
    }

    function addMeasurementAnnotations(annotations: CanvasAnnotation[], points: CanvasPoint[], closed: boolean, key: string, color: string, opacity: number, zoom: number, limit: number, bounds: CanvasBounds | null, draft: boolean, shapeId?: string, strokeWidth = 0) {
        if (!isColorVisible(configValues.measurements.text.color)) {
            return;
        }

        if (closed && !draft) {
            const tolerance = getGeometryTolerance(points);

            // Collapse straight runs only for annotations, including across the ring's closing seam.
            points = points.filter(function (point, index, ring) {
                const previous = ring[(index + ring.length - 1) % ring.length], next = ring[(index + 1) % ring.length];
                const forward = (point.x - previous.x) * (next.x - point.x) + (point.y - previous.y) * (next.y - point.y);

                return forward <= 0 || getSegmentDistance(point, previous, next) > tolerance;
            });
        }

        const area = closed
            ? points.reduce(
                    function (sum, point, index) {
                        const next = points[(index + 1) % points.length];

                        return sum + point.x * next.y - next.x * point.y;
                    },
                    0,
                )
            : 0;
        const direction = area < 0 ? -1 : 1;
        const polygon = closed && !draft && points.length <= 512
            ? points.map(function (point) {
                    return {
                        x: point.x * zoom,
                        y: point.y * zoom,
                    };
                })
            : undefined;

        for (let i = 0; i < points.length - (closed ? 0 : 1) && annotations.length < limit; i++) {
            const a = points[i], b = points[(i + 1) % points.length];
            const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);

            if (length <= 1e-9) continue;

            const midpoint = {
                x: (a.x + b.x) / 2 * zoom,
                y: (a.y + b.y) / 2 * zoom,
            };

            if (bounds && !isPointInBounds(midpoint, bounds)) {
                continue;
            }

            const measurement = getDistanceMeasurement(a, b);

            if (!measurement) continue;

            const width = context.measureText(measurement.text).width + 12;
            const height = configValues.measurements.text.fontSize + 8;

            // Keep names readable at distant zooms; completed edge lengths yield when the edge is shorter than their text.
            if (!draft && length * zoom < width) continue;

            const normal = {
                x: direction * dy / length,
                y: -direction * dx / length,
            };
            const offset = Math.abs(normal.x) * width / 2 + Math.abs(normal.y) * height / 2 + 6;

            annotations.push({
                key: `${key}:${i}`,
                shapeId: shapeId ?? null,
                kind: "measurement",
                text: measurement.text,
                center: {
                    x: midpoint.x + normal.x * offset,
                    y: midpoint.y + normal.y * offset,
                },
                width: width,
                height: height,
                color: configValues.measurements.text.color,
                opacity: opacity,
                connectorAnchor: midpoint,
                connectorColor: color,
                normal: normal,
                polygon: polygon,
                edge: closed && !draft
                    ? [
                            {
                                x: a.x * zoom,
                                y: a.y * zoom,
                            },
                            {
                                x: b.x * zoom,
                                y: b.y * zoom,
                            },
                        ]
                    : undefined,
                edgeRadius: strokeWidth * zoom / 2,
            });
        }
    }

    function addAnnotationGeometry(obstacles: CanvasAnnotationObstacle[], shape: CanvasShape, zoom: number, polygons?: CanvasAnnotationObstacle[]) {
        const stroke = isColorVisible(shape.style.stroke);
        const fill = isColorVisible(shape.style.fill);
        const open = ["draw", "line", "arrow"].includes(shape.type);
        const text = !!shape.text && isColorVisible(shape.style.textColor) && !open;

        if (!text && (!stroke || shape.style.strokeWidth <= 0) && (open || !fill) && !(shape.type === "arrow" && stroke)) {
            return;
        }

        // Text content has no path geometry. Reserve its bounds conservatively.
        if (text || shape.points.length > 512 || obstacles.length >= 20000) {
            const bounds = getPaintBounds(shape);
            const scaled = {
                x: bounds.x * zoom,
                y: bounds.y * zoom,
                width: bounds.width * zoom,
                height: bounds.height * zoom,
            };

            obstacles.push({
                bounds: scaled,
            });

            if (shape.type === "polygon") {
                polygons?.push({
                    bounds: scaled,
                    shapeId: shape.id,
                });
            }

            return;
        }

        const points = (open ? shape.points : getLocalShapePolygon(shape)).map(function (point) { return getWorldPoint(shape, point); });

        if (polygons && shape.type === "polygon") {
            const polygon = points.map(function (point) {
                return {
                    x: point.x * zoom,
                    y: point.y * zoom,
                };
            });
            const radius = Math.max(0, shape.style.strokeWidth * zoom / 2);

            polygons.push({
                bounds: getExpandedBounds(getPointBounds(polygon), radius),
                polygon: polygon,
                radius: radius,
                shapeId: shape.id,
            });
        }

        const strokeScale = shape.type === "draw" ? 2 : 1;

        addAnnotationEdges(obstacles, points, !open, shape.style.strokeWidth * strokeScale, zoom, shape.type === "polygon" ? shape.id : undefined);

        if (shape.type === "arrow" && stroke) {
            const head = getArrowHead(shape).map(function (point) { return getWorldPoint(shape, point); });
            const bounds = getPointBounds(head);

            obstacles.push({
                bounds: {
                    x: bounds.x * zoom,
                    y: bounds.y * zoom,
                    width: bounds.width * zoom,
                    height: bounds.height * zoom,
                },
            });
        }
    }

    function addAnnotationEdges(obstacles: CanvasAnnotationObstacle[], points: CanvasPoint[], closed: boolean, strokeWidth: number, zoom: number, shapeId?: string) {
        if (!points.length) return;

        if (points.length > 512 || obstacles.length >= 20000) {
            const bounds = getExpandedBounds(getPointBounds(points), strokeWidth / 2);

            obstacles.push({
                bounds: {
                    x: bounds.x * zoom,
                    y: bounds.y * zoom,
                    width: bounds.width * zoom,
                    height: bounds.height * zoom,
                },
            });

            return;
        }

        const direction = shapeId && getPolygonArea(points) < 0 ? -1 : 1;

        for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
            const a = points[i], b = points[(i + 1) % points.length];
            const radius = Math.max(0, strokeWidth * zoom / 2);
            const start = {
                    x: a.x * zoom,
                    y: a.y * zoom,
                }, end = {
                    x: b.x * zoom,
                    y: b.y * zoom,
                };
            const length = Math.hypot(end.x - start.x, end.y - start.y);
            const normal = shapeId && length > 0
                ? {
                        x: direction * (end.y - start.y) / length,
                        y: -direction * (end.x - start.x) / length,
                    }
                : undefined;

            obstacles.push({
                start: start,
                end: end,
                radius: radius,
                shapeId: shapeId,
                normal: normal,
                bounds: {
                    x: Math.min(start.x, end.x) - radius,
                    y: Math.min(start.y, end.y) - radius,
                    width: Math.abs(end.x - start.x) + radius * 2,
                    height: Math.abs(end.y - start.y) + radius * 2,
                },
            });
        }
    }

    // endregion

    // region --- Grid -------------------------------------------------------------------------------------------------
    function applyGrid(target: CanvasRenderingContext2D) {
        const spacing = configValues.grid.size * configValues.viewport.camera.zoom;
        const { start: start, end: end } = configValues.grid.fade;

        if (spacing <= end) return;

        const opacity = Math.min(1, (spacing - end) / (start - end));
        const size = configValues.grid.dot.size;

        if (!size || (Math.ceil(viewport.width / spacing) + 1) * (Math.ceil(viewport.height / spacing) + 1) > 250000) {
            return;
        }

        const x = ((configValues.viewport.camera.x % spacing) + spacing) % spacing, y = ((configValues.viewport.camera.y % spacing) + spacing) % spacing;

        target.save();

        try {
            target.globalAlpha *= opacity;
            target.fillStyle = resolveColor(configValues.grid.dot.color);

            for (let row = y; row <= viewport.height; row += spacing) {
                for (let column = x; column <= viewport.width; column += spacing) {
                    target.fillRect(column - size / 2, row - size / 2, size, size);
                }
            }
        } finally {
            target.restore();
        }
    }

    // endregion

    // region --- Snapping ---------------------------------------------------------------------------------------------
    function getSnappedDelta(bounds: CanvasBounds, delta: CanvasPoint, excluded: Set<string>, axis: "x" | "y" | null): CanvasPoint {
        snapLines = [];
        const { x: x, y: y } = getGridTranslation(bounds, delta, axis);

        if (!(configValues.alignment.enabled && configValues.alignment.snapping.enabled)) {
            return {
                x: x,
                y: y,
            };
        }

        const moved = {
            width: bounds.width,
            height: bounds.height,
            x: bounds.x + x,
            y: bounds.y + y,
        };
        const horizontalGuides = axis === "y" ? [] : [moved.x, moved.x + moved.width / 2, moved.x + moved.width];
        const adjustment = getAlignmentDelta(
            moved,
            horizontalGuides,
            axis === "x" ? [] : [moved.y, moved.y + moved.height / 2, moved.y + moved.height],
            excluded,
            {
                x: moved.x - bounds.x,
                y: moved.y - bounds.y,
            },
            function (direction, candidate) {
                return !isGridSnappingEnabled() || isGridCoordinate(bounds[direction] + candidate);
            },
        );

        return {
            x: adjustment.x ?? x,
            y: adjustment.y ?? y,
        };
    }

    function getAlignmentDelta(bounds: CanvasBounds, sourcesX: number[], sourcesY: number[], excluded: Set<string>, delta: CanvasPoint = {
        x: 0,
        y: 0,
    }, accepts: (axis: "x" | "y", candidate: number) => boolean = function () { return true; }): Partial<CanvasPoint> {
        snapLines = [];
        let x: number | undefined, y: number | undefined;

        if (!(configValues.alignment.enabled && configValues.alignment.snapping.enabled)) {
            return {
                x: x,
                y: y,
            };
        }

        const threshold = configValues.alignment.snapping.distance / configValues.viewport.camera.zoom;
        let bestX = threshold + 1e-8, bestY = threshold + 1e-8;
        let guideX: CanvasSnapLine | null = null, guideY: CanvasSnapLine | null = null;
        const visible = {
            x: -configValues.viewport.camera.x / configValues.viewport.camera.zoom,
            y: -configValues.viewport.camera.y / configValues.viewport.camera.zoom,
            width: viewport.width / configValues.viewport.camera.zoom,
            height: viewport.height / configValues.viewport.camera.zoom,
        };
        const candidates = getCandidates(getExpandedBounds(visible, threshold));

        for (const shape of shapes) {
            if (!shape.visible || excluded.has(shape.id) || !candidates.has(shape.id)) {
                continue;
            }

            const box = getBounds(shape);

            if (sourcesX.length) {
                for (const source of sourcesX) {
                    for (const target of [box.x, box.x + box.width / 2, box.x + box.width]) {
                        const distance = Math.abs(target - source);
                        const candidate = delta.x + target - source;

                        if (!accepts("x", candidate)) {
                            continue;
                        }

                        if (distance < bestX) {
                            bestX = distance;
                            x = candidate;
                            guideX = {
                                axis: "x",
                                value: target,
                                from: Math.min(bounds.y, box.y),
                                to: Math.max(bounds.y + bounds.height, box.y + box.height),
                            };
                        }
                    }
                }
            }

            if (sourcesY.length) {
                for (const source of sourcesY) {
                    for (const target of [box.y, box.y + box.height / 2, box.y + box.height]) {
                        const distance = Math.abs(target - source);
                        const candidate = delta.y + target - source;

                        if (!accepts("y", candidate)) {
                            continue;
                        }

                        if (distance < bestY) {
                            bestY = distance;
                            y = candidate;
                            guideY = {
                                axis: "y",
                                value: target,
                                from: Math.min(bounds.x, box.x),
                                to: Math.max(bounds.x + bounds.width, box.x + box.width),
                            };
                        }
                    }
                }
            }
        }

        if (guideX) {
            snapLines.push(guideX);
        }

        if (guideY) {
            snapLines.push(guideY);
        }

        return {
            x: x,
            y: y,
        };
    }

    // endregion

    // region --- Selection --------------------------------------------------------------------------------------------
    function setSelection(ids: string[]): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        validateIds(ids);

        const next = getNormalizedSelection(ids);

        if (isEqual(next, selectedIds)) return false;

        selectedIds = next;

        notify();

        return true;
    }

    function selectAll(): boolean {
        return setSelection(shapes
            .filter(function (shape) {
                return shape.visible;
            })
            .map(function (shape) {
                return shape.id;
            }),
        );
    }

    function clearSelection(): boolean {
        return setSelection([]);
    }

    function removeSelection(): boolean {
        return removeShapes(selectedIds);
    }

    function addSelectionCopies(offset: CanvasPoint = getCopyOffset()): string[] | false {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        validatePoint(offset, "offset");

        return addClones(getSelectionShapes().filter(function (shape) {
            return !shape.locked;
        }), offset);
    }

    function setSelectionGroup(): string | false {
        if (!isMutable()) return false;

        const selected = getSelectionShapes();

        if (selected.length < 2 || selected.some(function (shape) {
            return shape.locked;
        })) {
            return false;
        }

        return createGroup("Group", selected.map(function (shape) { return shape.id; }));
    }

    function clearSelectionGroup(): boolean {
        return setShapes(getSelectionShapes()
            .filter(function (shape) {
                return !shape.locked && shape.groupId;
            })
            .map(function (shape) {
                return ({
                    id: shape.id,
                    changes: {
                        groupId: null,
                    },
                });
            }),
        );
    }

    function validateGroupLabel(label: string) {
        if (typeof label !== "string" || !label.trim() || label.length > configValues.limits.maxTextLength) {
            throw new TypeError(`createCanvas: group label must be a nonblank string within maxTextLength.`);
        }
    }

    function getGroupsForShapes(entries: CanvasShape[], groups: CanvasGroup[]): CanvasGroup[] {
        const next = new Map(groups.map(function (group): [string, CanvasGroup] {
            return [
                group.id,
                {
                    id: group.id,
                    label: group.label,
                    shapeIds: [],
                },
            ];
        }));

        for (const shape of entries) {
            if (!shape.groupId) continue;

            let group = next.get(shape.groupId);

            if (!group) {
                group = {
                    id: shape.groupId,
                    label: "Group",
                    shapeIds: [],
                };

                next.set(group.id, group);
            }

            group.shapeIds.push(shape.id);
        }

        return Array.from(next.values());
    }

    function createGroup(label: string, shapeIds: string[] = []): string | false {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        validateGroupLabel(label);
        validateIds(shapeIds);

        const members = new Set(shapeIds);

        if (shapeIds.some(function (id) { return !shapesById.has(id) || shapesById.get(id)!.locked; })) {
            return false;
        }

        const id = createId("group");
        const next = shapes.map(function (shape) {
            return members.has(shape.id) ? createShapeCopy(shape, { groupId: id }) : shape;
        });

        return applyDocument(next, documentBackground, true, undefined, false, shapeGroups.concat({
            id: id,
            label: label,
            shapeIds: [],
        }))
            ? id
            : false;
    }

    function setGroupLabel(id: string, label: string): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        validateGroupLabel(label);

        if (!shapeGroups.some(function (group) { return group.id === id; })) {
            return false;
        }

        const groups = shapeGroups.map(function (group) {
            return group.id === id
                ? {
                        id: group.id,
                        shapeIds: group.shapeIds,
                        label: label,
                    }
                : group;
        });

        return applyDocument(shapes, documentBackground, true, undefined, false, groups);
    }

    function removeGroup(id: string): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        if (!shapeGroups.some(function (group) { return group.id === id; }) || shapes.some(function (shape) { return shape.groupId === id && shape.locked; })) {
            return false;
        }

        const next = shapes.map(function (shape) {
            return shape.groupId === id ? createShapeCopy(shape, { groupId: null }) : shape;
        });

        return applyDocument(next, documentBackground, true, undefined, false, shapeGroups.filter(function (group) { return group.id !== id; }));
    }

    function setGroupShapes(id: string, shapeIds: string[]): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        validateIds(shapeIds);

        if (!shapeGroups.some(function (group) { return group.id === id; }) || shapeIds.some(function (shapeId) { return !shapesById.has(shapeId); })) {
            return false;
        }

        const members = new Set(shapeIds);

        if (shapes.some(function (shape) { return shape.locked && (shape.groupId === id) !== members.has(shape.id); })) {
            return false;
        }

        const next = shapes.map(function (shape) {
            let groupId;

            if (members.has(shape.id)) {
                groupId = id;
            } else if (shape.groupId === id) {
                groupId = null;
            } else {
                groupId = shape.groupId;
            }

            return groupId === shape.groupId ? shape : createShapeCopy(shape, { groupId: groupId });
        });

        return applyDocument(next);
    }

    function addShapesToGroup(id: string, shapeIds: string[]): boolean {
        if (!isMutable()) return false;

        validateIds(shapeIds);

        const group = shapeGroups.find(function (group) { return group.id === id; });

        return group ? setGroupShapes(id, [...group.shapeIds, ...shapeIds]) : false;
    }

    function removeShapesFromGroup(id: string, shapeIds: string[]): boolean {
        if (!isMutable()) return false;

        validateIds(shapeIds);

        const group = shapeGroups.find(function (group) { return group.id === id; });
        const removed = new Set(shapeIds);

        return group ? setGroupShapes(id, group.shapeIds.filter(function (shapeId) { return !removed.has(shapeId); })) : false;
    }

    function setSelectionOrder(order: "front" | "back" | "forward" | "backward"): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        if (!["front", "back", "forward", "backward"].includes(order)) {
            throw new TypeError(`createCanvas: invalid selection order.`);
        }

        const ids = new Set(getSelectionShapes()
            .filter(function (shape) {
                return !shape.locked;
            })
            .map(function (shape) {
                return shape.id;
            }));
        let next = shapes.slice();

        if (order === "front") {
            next = next
                .filter(function (shape) {
                    return !ids.has(shape.id);
                })
                .concat(next.filter(function (shape) {
                    return ids.has(shape.id);
                }));
        }

        if (order === "back") {
            next = next
                .filter(function (shape) {
                    return ids.has(shape.id);
                })
                .concat(next.filter(function (shape) {
                    return !ids.has(shape.id);
                }));
        }

        if (order === "forward") {
            for (let i = next.length - 2; i >= 0; i--) {
                if (ids.has(next[i].id) && !ids.has(next[i + 1].id)) {
                    [next[i], next[i + 1]] = [next[i + 1], next[i]];
                }
            }
        }

        if (order === "backward") {
            for (let i = 1; i < next.length; i++) {
                if (ids.has(next[i].id) && !ids.has(next[i - 1].id)) {
                    [next[i], next[i - 1]] = [next[i - 1], next[i]];
                }
            }
        }

        return applyDocument(next);
    }

    function setSelectionAlignment(alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"): boolean {
        if (!isMutable()) return false;

        if (!["left", "center", "right", "top", "middle", "bottom"].includes(alignment)) {
            throw new TypeError(`createCanvas: invalid alignment.`);
        }

        const units = getSelectionUnits();
        const bounds = getCollectionBounds(units.flat());

        if (!bounds || units.length < 2) return false;

        const transformed = new Set(units
            .flat()
            .map(function (shape) {
                return shape.id;
            }));

        return setShapes(units.flatMap(function (unit) {
            const box = getCollectionBounds(unit)!;
            let x = 0, y = 0;

            if (alignment === "left") {
                x = bounds.x - box.x;
            }

            if (alignment === "center") {
                x = bounds.x + bounds.width / 2 - box.x - box.width / 2;
            }

            if (alignment === "right") {
                x = bounds.x + bounds.width - box.x - box.width;
            }

            if (alignment === "top") {
                y = bounds.y - box.y;
            }

            if (alignment === "middle") {
                y = bounds.y + bounds.height / 2 - box.y - box.height / 2;
            }

            if (alignment === "bottom") {
                y = bounds.y + bounds.height - box.y - box.height;
            }

            return unit.map(function (shape) {
                return ({
                    id: shape.id,
                    changes: {
                        x: shape.x + x,
                        y: shape.y + y,
                        bindings: getTransformBindings(shape, transformed),
                    },
                });
            });
        }));
    }

    function setSelectionDistribution(axis: "x" | "y"): boolean {
        if (!isMutable()) return false;

        if (axis !== "x" && axis !== "y") {
            throw new TypeError(`createCanvas: distribution axis must be 'x' or 'y'.`);
        }

        const selected = getSelectionUnits()
            .map(function (unit) {
                return ({
                    shapes: unit,
                    bounds: getCollectionBounds(unit)!,
                });
            })
            .sort(function (a, b) {
                return a.bounds[axis] - b.bounds[axis];
            });

        if (selected.length < 3) return false;

        const size = axis === "x" ? "width" : "height";
        const first = selected[0].bounds, last = selected[selected.length - 1].bounds;
        const gap = (last[axis] + last[size] - first[axis] - selected.reduce(
            function (sum, unit) {
                return sum + unit.bounds[size];
            },
            0,
        )) / (selected.length - 1);
        const transformed = new Set(selected.flatMap(function (unit) {
            return unit.shapes.map(function (shape) {
                return shape.id;
            });
        }));
        let position = first[axis];

        return setShapes(selected.flatMap(function (unit) {
            const offset = position - unit.bounds[axis];

            position += unit.bounds[size] + gap;
            return unit.shapes.map(function (shape) {
                return ({
                    id: shape.id,
                    changes: {
                        [axis]: shape[axis] + offset,
                        bindings: getTransformBindings(shape, transformed),
                    },
                });
            });
        }));
    }

    function getNormalizedSelection(ids: string[]): string[] {
        const selected = new Set(ids);

        return shapes
            .filter(function (shape) {
                return shape.visible && selected.has(shape.id);
            })
            .map(function (shape) {
                return shape.id;
            });
    }

    function getSelectionShapes(): CanvasShape[] {
        const ids = new Set(selectedIds);

        return shapes.filter(function (shape) {
            return ids.has(shape.id) && shape.visible;
        });
    }

    function getSelectionUnits(): CanvasShape[][] {
        const units: CanvasShape[][] = [];
        const groups = new Map<string, CanvasShape[]>();

        for (const shape of getSelectionShapes()) {
            if (shape.locked) continue;

            const group = shape.groupId ? groups.get(shape.groupId) : null;

            if (group) {
                group.push(shape);
            } else {
                const unit = [shape];

                units.push(unit);

                if (shape.groupId) {
                    groups.set(shape.groupId, unit);
                }
            }
        }

        return units;
    }

    function getSelectionBounds(): CanvasBounds | null {
        return getCollectionBounds(getSelectionShapes());
    }

    function addClones(originals: CanvasShape[], offset: CanvasPoint, sourceGroups = shapeGroups): string[] | false {
        if (!originals.length || shapes.length + originals.length > configValues.limits.maxShapes) {
            return false;
        }

        offset = getGridTranslation(getTranslationBounds(originals), offset, null);

        const ids = new Map(originals.map(function (shape) {
            return [shape.id, createId()];
        }));
        const groups = new Map<string, string>();
        let copies = originals.map(function (shape) {
            if (shape.groupId && !groups.has(shape.groupId)) {
                groups.set(shape.groupId, createId("group"));
            }

            const bindings = {
                start: null,
                end: null,
            } as CanvasShape["bindings"];

            for (const end of ["start", "end"] as const) {
                const binding = shape.bindings[end];

                if (binding && ids.has(binding.shapeId)) {
                    bindings[end] = {
                        anchorX: binding.anchorX,
                        anchorY: binding.anchorY,
                        shapeId: ids.get(binding.shapeId)!,
                    };
                }
            }

            return createShapeCopy(shape, {
                id: ids.get(shape.id)!,
                x: shape.x + offset.x,
                y: shape.y + offset.y,
                locked: false,
                groupId: shape.groupId ? groups.get(shape.groupId)! : null,
                bindings: bindings,
            });
        });

        if (!isMutable()) return false;

        if (!configValues.shapes.overlap.enabled && copies.some(isOverlapShape)) {
            const placed = getAvailableClonePlacement(copies);

            if (!placed) return false;

            copies = placed;
        }

        const before = getSnapshot();
        const ownsTransaction = !transaction;

        if (ownsTransaction) {
            transaction = before;
        }

        const copiedGroups = sourceGroups
            .filter(function (group) { return groups.has(group.id); })
            .map(function (group) {
                return {
                    id: groups.get(group.id)!,
                    label: group.label,
                    shapeIds: [],
                };
            });
        const changed = applyDocument(shapes.concat(copies), documentBackground, false, undefined, false, shapeGroups.concat(copiedGroups));

        if (!changed) {
            if (ownsTransaction && transaction === before) {
                transaction = null;
            }

            return false;
        }

        if (changed && !destroyed) {
            selectedIds = copies.map(function (shape) {
                return shape.id;
            });
        }

        if (ownsTransaction) {
            applyHistoryCommit();
        }

        notify();

        return changed
            ? copies.map(function (shape) {
                    return shape.id;
                })
            : false;
    }

    function getAvailableClonePlacement(copies: CanvasShape[]): CanvasShape[] | null {
        const budget: CanvasOverlapBudget = {
            remaining: 1000000,
        };
        const internalFailure = getOverlapFailure(copies, undefined, budget);

        if (internalFailure) {
            if (internalFailure.id === "overlap-check-limit") {
                reportOverlapFailure(internalFailure);
            } else {
                reportError("shape-overlap", "The copied polygons or ellipses overlap each other. Adjust them before copying; moving the copies together cannot remove their overlap.", {
                    shapeIds: internalFailure.shapeIds.slice(),
                });
            }

            return null;
        }

        const bounds = getTranslationBounds(copies);
        const interval = isGridSnappingEnabled() ? configValues.grid.size : 20;
        const stepX = Math.max(interval, Math.ceil(bounds.width / interval) * interval);
        const stepY = Math.max(interval, Math.ceil(bounds.height / interval) * interval);
        const offsets: CanvasPoint[] = [
            {
                x: 0,
                y: 0,
            },
        ];

        for (let ring = 1; ring <= 8; ring++) {
            const perimeter: CanvasPoint[] = [];

            for (let x = -ring; x <= ring; x++) {
                for (let y = -ring; y <= ring; y++) {
                    if (Math.abs(x) === ring || Math.abs(y) === ring) {
                        perimeter.push({
                            x: x * stepX,
                            y: y * stepY,
                        });
                    }
                }
            }

            perimeter.sort(function (first, second) { return first.x * first.x + first.y * first.y - second.x * second.x - second.y * second.y; });
            offsets.push(...perimeter);
        }

        const ids = new Set(copies.map(function (shape) { return shape.id; }));

        for (const offset of offsets.slice(0, 256)) {
            const moved = offset.x || offset.y
                ? copies.map(function (shape) {
                        return createShapeCopy(shape, {
                            x: shape.x + offset.x,
                            y: shape.y + offset.y,
                        });
                    })
                : copies;
            const next = getBoundShapes(shapes.concat(moved));

            if (next.some(function (shape) { return shape !== shapesById.get(shape.id) && !hasValidGeometry(shape); })) {
                continue;
            }

            const failure = getOverlapFailure(next, undefined, budget);

            if (!failure) {
                return next.filter(function (shape) { return ids.has(shape.id); });
            }

            if (failure.id === "overlap-check-limit") {
                reportOverlapFailure(failure);

                return null;
            }
        }

        reportError("copy-placement-unavailable", "No valid non-overlapping position was found within the nearby copy/paste search. Choose another paste position or free some space.", {
            shapeIds: Array.from(ids),
            attempts: 256,
        });

        return null;
    }

    // endregion

    // region --- Selection Overlays -----------------------------------------------------------------------------------
    function getSelectionFrame(): {
        bounds: CanvasBounds
        rotation: number
    } | null {
        const selected = getSelectionShapes();

        if (!selected.length) return null;

        if (selected.length === 1) {
            return {
                bounds: {
                    x: selected[0].x,
                    y: selected[0].y,
                    width: selected[0].width,
                    height: selected[0].height,
                },
                rotation: selected[0].rotation,
            };
        }

        return {
            bounds: getCollectionBounds(selected)!,
            rotation: 0,
        };
    }

    function getHandles(): Array<{
        handle: CanvasHandle
        point: CanvasPoint
    }> {
        const selection = getSelectionFrame();
        const selected = getSelectionShapes();

        if (configValues.readOnly || vertexEditingId || !selection || selected.some(function (shape) {
            return shape.locked;
        })) {
            return [];
        }

        if (selected.length === 1 && ["line", "arrow"].includes(selected[0].type)) {
            return [
                {
                    handle: "start",
                    point: getWorldPoint(selected[0], selected[0].points[0]),
                },
                {
                    handle: "end",
                    point: getWorldPoint(selected[0], selected[0].points[1]),
                },
            ];
        }

        if (selection.bounds.width * configValues.viewport.camera.zoom < 12 && selection.bounds.height * configValues.viewport.camera.zoom < 12) {
            return [];
        }

        const { bounds: bounds, rotation: rotation } = selection;
        const center = {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
        };

        return ([
            ["nw", 0, 0],
            ["n", 0.5, 0],
            ["ne", 1, 0],
            ["e", 1, 0.5],
            ["se", 1, 1],
            ["s", 0.5, 1],
            ["sw", 0, 1],
            ["w", 0, 0.5],
            ["rotate", 0.5, 0],
        ] as const).map(function ([handle, x, y]) {
            const point = getRotatedPoint({
                x: bounds.x + x * bounds.width,
                y: bounds.y + y * bounds.height - (handle === "rotate" ? 28 / configValues.viewport.camera.zoom : 0),
            }, center, rotation);

            return {
                handle: handle,
                point: point,
            };
        });
    }

    function getHandleAtPoint(point: CanvasPoint): CanvasHandle | null {
        const threshold = (configValues.selection.handle.size / 2 + 5) / configValues.viewport.camera.zoom;

        for (const entry of getHandles()) {
            if (Math.hypot(entry.point.x - point.x, entry.point.y - point.y) <= threshold) {
                return entry.handle;
            }
        }

        return null;
    }

    function applyOverlays(target: CanvasRenderingContext2D) {
        target.save();

        target.strokeStyle = resolveColor(configValues.selection.outline);
        target.fillStyle = resolveColor(configValues.selection.handle.fill);
        target.lineWidth = 1 / configValues.viewport.camera.zoom;

        target.setLineDash([]);

        const selection = getSelectionFrame();

        if (selection && !editingId) {
            const { bounds: bounds, rotation: rotation } = selection;
            const center = {
                x: bounds.x + bounds.width / 2,
                y: bounds.y + bounds.height / 2,
            };
            const corners = getBoundsCorners(bounds).map(function (point) {
                return getRotatedPoint(point, center, rotation);
            });

            target.beginPath();
            target.moveTo(corners[0].x, corners[0].y);

            for (const point of corners.slice(1)) {
                target.lineTo(point.x, point.y);
            }

            target.closePath();
            target.stroke();

            if (configValues.tools.activeTool === "select") {
                for (const entry of getHandles()) {
                    const size = configValues.selection.handle.size / configValues.viewport.camera.zoom;

                    target.strokeStyle = resolveColor(configValues.selection.handle.border);

                    if (entry.handle === "rotate") {
                        target.beginPath();
                        target.arc(entry.point.x, entry.point.y, size / 2, 0, Math.PI * 2);
                        target.fill();
                        target.stroke();
                    } else {
                        target.fillRect(entry.point.x - size / 2, entry.point.y - size / 2, size, size);
                        target.strokeRect(entry.point.x - size / 2, entry.point.y - size / 2, size, size);
                    }
                }
            }
        }

        target.strokeStyle = resolveColor(configValues.selection.outline);

        if (marquee) {
            target.fillStyle = resolveColor(configValues.selection.marquee);

            target.fillRect(marquee.x, marquee.y, marquee.width, marquee.height);
            target.strokeRect(marquee.x, marquee.y, marquee.width, marquee.height);
        }

        if (vertexEditingId) {
            const shape = shapesById.get(vertexEditingId);

            if (shape) {
                for (let i = 0; i < shape.points.length; i++) {
                    const point = getWorldPoint(shape, shape.points[i]);
                    const radius = (configValues.selection.handle.size / 2 + (selectedVertexIndex === i ? 1 : 0)) / configValues.viewport.camera.zoom;

                    target.strokeStyle = resolveColor(configValues.selection.handle.border);
                    target.fillStyle = resolveColor(selectedVertexIndex === i ? configValues.selection.outline : configValues.selection.handle.fill);

                    target.beginPath();
                    target.arc(point.x, point.y, radius, 0, Math.PI * 2);
                    target.fill();
                    target.stroke();
                }
            }
        }

        if (arrowDraft) {
            const start = getWorldPoint(arrowDraft, arrowDraft.points[0]);

            target.beginPath();
            target.arc(start.x, start.y, configValues.selection.handle.size / (2 * configValues.viewport.camera.zoom), 0, Math.PI * 2);

            target.strokeStyle = resolveColor(configValues.selection.handle.border);
            target.fillStyle = resolveColor(configValues.selection.handle.fill);

            target.fill();
            target.stroke();
        }

        if (lineDraft) {
            target.strokeStyle = resolveColor(configValues.selection.outline);

            target.beginPath();
            target.moveTo(lineDraft.start.x, lineDraft.start.y);
            target.lineTo(lineDraft.preview.x, lineDraft.preview.y);
            target.stroke();

            target.fillStyle = resolveColor(configValues.selection.handle.fill);

            target.beginPath();
            target.arc(lineDraft.start.x, lineDraft.start.y, configValues.selection.handle.size / (2 * configValues.viewport.camera.zoom), 0, Math.PI * 2);

            target.strokeStyle = resolveColor(configValues.selection.handle.border);

            target.fill();
            target.stroke();
        }

        const guide = configValues.alignment.guide;

        target.strokeStyle = resolveColor(guide.color);
        target.lineWidth = guide.width / configValues.viewport.camera.zoom;

        const pattern = guide.dash === "dashed" ? [4, 3] : [1, 3];
        const dash = guide.dash === "dashed" || guide.dash === "dotted" ? pattern : [];

        target.setLineDash(dash.map(function (value) { return value / configValues.viewport.camera.zoom; }));

        target.lineCap = guide.dash === "dotted" ? "round" : "butt";
        target.globalAlpha = getPulseOpacity(guide.pulse);
        const guides = configValues.alignment.enabled && configValues.alignment.snapping.enabled && guide.width > 0 && isColorVisible(guide.color) ? snapLines : [];

        selectionPulseVisible ||= guides.length > 0 && isPulseAnimated(guide.pulse);

        for (const line of guides) {
            target.beginPath();

            if (line.axis === "x") {
                target.moveTo(line.value, line.from);
                target.lineTo(line.value, line.to);
            } else {
                target.moveTo(line.from, line.value);
                target.lineTo(line.to, line.value);
            }

            target.stroke();
        }

        target.restore();
    }

    // endregion

    // region --- Arrow Bindings ---------------------------------------------------------------------------------------
    function setArrowBinding(id: string, end: "start" | "end", binding: CanvasBinding | null): boolean {
        if (!isMutable()) return false;

        if (end !== "start" && end !== "end") {
            throw new TypeError(`createCanvas: arrow end must be 'start' or 'end'.`);
        }

        const shape = shapesById.get(id);

        if (!shape || shape.type !== "arrow" || shape.locked) {
            return false;
        }

        return setShape(id, {
            bindings: {
                start: shape.bindings.start,
                end: shape.bindings.end,
                [end]: binding,
            },
        });
    }

    function getBinding(id: string, point: CanvasPoint): CanvasBinding {
        const target = shapesById.get(id)!;
        const local = getLocalPoint(target, point);

        return {
            shapeId: id,
            anchorX: Math.max(0, Math.min(1, local.x / target.width)),
            anchorY: Math.max(0, Math.min(1, local.y / target.height)),
        };
    }

    function getInteractiveBinding(id: string, point: CanvasPoint): CanvasBinding | null {
        const binding = getBinding(id, point);
        const target = shapesById.get(id)!;
        const anchor = getWorldPoint(target, {
            x: target.width * binding.anchorX,
            y: target.height * binding.anchorY,
        });

        if (isGridSnappingEnabled() && (!isGridCoordinate(anchor.x) || !isGridCoordinate(anchor.y))) {
            return null;
        }

        return binding;
    }

    function getTransformBindings(shape: CanvasShape, transformed: Set<string>): CanvasShape["bindings"] {
        return {
            start: shape.bindings.start && transformed.has(shape.bindings.start.shapeId) ? shape.bindings.start : null,
            end: shape.bindings.end && transformed.has(shape.bindings.end.shapeId) ? shape.bindings.end : null,
        };
    }

    function getBoundShapes(next: CanvasShape[], snapToGrid = false): CanvasShape[] {
        const lookup = new Map(next.map(function (shape) {
            return [shape.id, shape];
        }));

        return next.map(function (shape) {
            if (shape.type !== "arrow" || (!shape.bindings.start && !shape.bindings.end)) {
                return shape;
            }

            const bindings = {
                start: shape.bindings.start,
                end: shape.bindings.end,
            };

            if (shape.locked) {
                for (const end of ["start", "end"] as const) {
                    const binding = bindings[end];

                    if (binding && !lookup.has(binding.shapeId)) {
                        bindings[end] = null;
                    }
                }

                return isEqual(shape.bindings, bindings)
                    ? shape
                    : createShapeCopy(shape, {
                            bindings: bindings,
                        });
            }

            const points = shape.points.map(function (point) {
                return getWorldPoint(shape, point);
            });

            for (const [index, end] of [
                [0, "start"],
                [1, "end"],
            ] as const) {
                const binding = bindings[end];

                if (!binding) continue;

                const target = lookup.get(binding.shapeId);

                if (!target) {
                    bindings[end] = null;
                    continue;
                }

                const previous = points[index];

                points[index] = getWorldPoint(target, {
                    x: target.width * binding.anchorX,
                    y: target.height * binding.anchorY,
                });

                if (snapToGrid && isGridSnappingEnabled() && (!shapesById.has(shape.id) || Math.hypot(previous.x - points[index].x, previous.y - points[index].y) > getGeometryTolerance([previous, points[index]]))) {
                    points[index] = getSnappedPoint(points[index]);
                    const local = getLocalPoint(target, points[index]);
                    const anchorX = local.x / target.width, anchorY = local.y / target.height;

                    bindings[end] = anchorX >= 0 && anchorX <= 1 && anchorY >= 0 && anchorY <= 1
                        ? {
                                shapeId: binding.shapeId,
                                anchorX: anchorX,
                                anchorY: anchorY,
                            }
                        : null;
                }
            }

            const bounds = getPointBounds(points);
            const updated = createShapeCopy(shape, {
                x: bounds.x,
                y: bounds.y,
                width: Math.max(0.01, bounds.width),
                height: Math.max(0.01, bounds.height),
                rotation: 0,
                bindings: bindings,
                points: points.map(function (point) {
                    return ({
                        x: point.x - bounds.x,
                        y: point.y - bounds.y,
                        pressure: 0.5,
                    });
                }),
            });

            return isEqual(shape, updated) ? shape : updated;
        });
    }

    // endregion

    // region --- Rendering --------------------------------------------------------------------------------------------
    function isPulseAnimated(pulse: CanvasPulseConfig): boolean {
        return !reducedMotion?.matches && !!ownerWindow?.requestAnimationFrame && pulse.minOpacity < 1;
    }

    function getPulseOpacity(pulse: CanvasPulseConfig): number {
        return isPulseAnimated(pulse) ? pulse.minOpacity + (1 - pulse.minOpacity) * (1 + Math.cos((Date.now() % pulse.duration) / pulse.duration * Math.PI * 2)) / 2 : 1;
    }

    function applyRender(): boolean {
        if (destroyed || rendering) return false;

        if (frame !== null) {
            ownerWindow?.cancelAnimationFrame?.(frame);

            frame = null;
        }

        rendering = true;
        selectedPaintIds = new Set(selectedIds);
        selectionPulseVisible = false;
        try {
            const target = context!;

            target.save();

            try {
                target.setTransform(1, 0, 0, 1, 0, 0);
                target.clearRect(0, 0, canvas.width, canvas.height);
                target.setTransform(viewport.pixelRatio, 0, 0, viewport.pixelRatio, 0, 0);

                target.fillStyle = resolveColor(documentBackground);

                target.fillRect(0, 0, viewport.width, viewport.height);

                if (configValues.grid.enabled) {
                    applyGrid(target);
                }

                target.translate(configValues.viewport.camera.x, configValues.viewport.camera.y);
                target.scale(configValues.viewport.camera.zoom, configValues.viewport.camera.zoom);

                const bounds = {
                    x: -configValues.viewport.camera.x / configValues.viewport.camera.zoom,
                    y: -configValues.viewport.camera.y / configValues.viewport.camera.zoom,
                    width: viewport.width / configValues.viewport.camera.zoom,
                    height: viewport.height / configValues.viewport.camera.zoom,
                };
                const candidates = getCandidates(bounds);
                const layout = getAnnotationLayout();

                for (const shape of shapes) {
                    if (destroyed) return false;

                    if (shape.visible && shape.opacity && candidates.has(shape.id)) {
                        applyShape(target, shape, false);
                    }
                }

                if (!destroyed) {
                    if (arrowDraft) {
                        applyShape(target, arrowDraft, false);
                    }

                    applyOverlays(target);

                    for (const shape of shapes) {
                        const labelBounds = getShapeLabelBounds(shape, configValues.viewport.camera.zoom, layout);

                        if (labelBounds && isBoundsIntersecting(labelBounds, bounds)) {
                            applyShapeLabel(target, shape, configValues.viewport.camera.zoom, layout);
                        }
                    }

                    applyMeasurements(target, layout, configValues.viewport.camera.zoom, bounds);
                }
            } finally {
                target.restore();
            }
            return !destroyed;
        } catch {
            selectionPulseVisible = false;

            if (!destroyed) {
                reportError("render-failed", "The canvas could not be rendered.");
            }

            return false;
        } finally {
            rendering = false;

            if (selectionPulseVisible && !destroyed && ownerDocument.visibilityState !== "hidden" && ownerWindow?.requestAnimationFrame) {
                startRender();
            }
        }
    }

    function getArrowHead(shape: CanvasShape): CanvasPoint[] {
        const [a, b] = shape.points;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const size = Math.min(length, Math.max(10, shape.style.strokeWidth * 4));
        const angle = Math.atan2(b.y - a.y, b.x - a.x);

        return [
            b,
            {
                x: b.x - Math.cos(angle - Math.PI / 6) * size,
                y: b.y - Math.sin(angle - Math.PI / 6) * size,
            },
            {
                x: b.x - Math.cos(angle + Math.PI / 6) * size,
                y: b.y - Math.sin(angle + Math.PI / 6) * size,
            },
        ];
    }

    function getStrokeSamples(shape: CanvasShape): CanvasStrokePoint[] {
        const cached = strokeCache.get(shape);

        if (cached) return cached;

        const points = shape.points;

        if (shape.strokeSmoothing === false || points.length < 3) {
            return points;
        }

        const samples: CanvasStrokePoint[] = [points[0]];
        let start = points[0];

        for (let i = 1; i < points.length; i++) {
            const control = points[i - 1];
            const end = i === points.length - 1
                ? points[i]
                : {
                        x: (control.x + points[i].x) / 2,
                        y: (control.y + points[i].y) / 2,
                        pressure: (control.pressure + points[i].pressure) / 2,
                    };
            const count = Math.max(1, Math.min(16, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / Math.max(1, shape.style.strokeWidth / 2))));

            for (let step = 1; step <= count; step++) {
                const t = step / count, inverse = 1 - t;

                samples.push({
                    x: inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * end.x,
                    y: inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * end.y,
                    pressure: start.pressure + (end.pressure - start.pressure) * t,
                });
            }

            start = end;
        }

        strokeCache.set(shape, samples);

        return samples;
    }

    function applyShapePath(target: CanvasRenderingContext2D, shape: CanvasShape) {
        const w = shape.width, h = shape.height;

        target.beginPath();

        if (shape.type === "ellipse") {
            target.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        } else if (shape.type === "diamond" || shape.type === "triangle" || shape.type === "polygon") {
            const points = getLocalShapePolygon(shape);

            target.moveTo(points[0].x, points[0].y);

            for (const point of points.slice(1)) {
                target.lineTo(point.x, point.y);
            }

            target.closePath();
        } else {
            target.rect(0, 0, w, h);
        }
    }

    function applyStroke(target: CanvasRenderingContext2D, shape: CanvasShape) {
        if (!shape.style.strokeWidth) return;

        if (target === context && gesture?.mode === "drawing" && gesture.shapeId === shape.id && shape.style.dash === "solid" && shape.rotation === 0 && applyCachedStroke(target, shape)) {
            return;
        }

        const points = getStrokeSamples(shape);

        if (shape.style.dash !== "solid" && points.length > 1) {
            target.beginPath();
            target.moveTo(points[0].x, points[0].y);

            for (const point of points.slice(1)) {
                target.lineTo(point.x, point.y);
            }

            target.stroke();

            return;
        }

        target.beginPath();
        applyStrokeSamplePath(target, points, shape.style.strokeWidth);

        target.fillStyle = resolveColor(shape.style.stroke);

        target.fill();
    }

    function applyStrokeSamplePath(target: CanvasRenderingContext2D, points: CanvasStrokePoint[], width: number, skipFirst = false) {
        for (let i = 0; i < points.length; i++) {
            const point = points[i], radius = width * (0.25 + point.pressure * 0.75);

            if (i || !skipFirst) {
                target.moveTo(point.x + radius, point.y);
                target.arc(point.x, point.y, radius, 0, Math.PI * 2);
            }

            if (!i) continue;

            const previous = points[i - 1], oldRadius = width * (0.25 + previous.pressure * 0.75);
            const length = Math.hypot(point.x - previous.x, point.y - previous.y);

            if (!length) continue;

            const nx = (point.y - previous.y) / length, ny = (previous.x - point.x) / length;

            target.moveTo(previous.x + nx * oldRadius, previous.y + ny * oldRadius);
            target.lineTo(point.x + nx * radius, point.y + ny * radius);
            target.lineTo(point.x - nx * radius, point.y - ny * radius);
            target.lineTo(previous.x - nx * oldRadius, previous.y - ny * oldRadius);
            target.closePath();
        }
    }

    function getStrokePaintSegment(shape: CanvasShape, index: number): CanvasStrokePoint[] {
        const points = shape.points;

        if (shape.strokeSmoothing === false) {
            return [points[index - 1], points[index]];
        }

        if (points.length < 3) return points;

        const control = points[index - 1];
        const start = index === 1
            ? points[0]
            : {
                    x: (points[index - 2].x + control.x) / 2,
                    y: (points[index - 2].y + control.y) / 2,
                    pressure: (points[index - 2].pressure + control.pressure) / 2,
                };
        const end = index === points.length - 1
            ? points[index]
            : {
                    x: (control.x + points[index].x) / 2,
                    y: (control.y + points[index].y) / 2,
                    pressure: (control.pressure + points[index].pressure) / 2,
                };
        const count = Math.max(1, Math.min(16, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / Math.max(1, shape.style.strokeWidth / 2))));
        const samples = [start];

        for (let step = 1; step <= count; step++) {
            const t = step / count, inverse = 1 - t;

            samples.push({
                x: inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * end.x,
                y: inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * end.y,
                pressure: start.pressure + (end.pressure - start.pressure) * t,
            });
        }

        return samples;
    }

    function applyCachedStroke(target: CanvasRenderingContext2D, shape: CanvasShape): boolean {
        const camera = configValues.viewport.camera;
        const ratio = viewport.pixelRatio;
        const signature = [canvas.width, canvas.height, ratio, camera.x, camera.y, camera.zoom, shape.style.strokeWidth, shape.strokeSmoothing !== false].join("|");
        let cache = strokePaintCache;

        if (!cache || cache.shapeId !== shape.id || cache.signature !== signature) {
            clearStrokePaintCache();

            const prefix = ownerDocument.createElement("canvas"), composite = ownerDocument.createElement("canvas");

            try {
                prefix.width = composite.width = canvas.width;
                prefix.height = composite.height = canvas.height;
                const prefixContext = prefix.getContext("2d"), compositeContext = composite.getContext("2d");

                if (!prefixContext || !compositeContext) {
                    prefix.width = prefix.height = composite.width = composite.height = 0;
                    return false;
                }

                cache = {
                    shapeId: shape.id,
                    signature: signature,
                    prefix: prefix,
                    prefixContext: prefixContext,
                    composite: composite,
                    compositeContext: compositeContext,
                    nextSegment: 1,
                };
                strokePaintCache = cache;

                prefixContext.setTransform(ratio * camera.zoom, 0, 0, ratio * camera.zoom, ratio * (camera.x + shape.x * camera.zoom), ratio * (camera.y + shape.y * camera.zoom));
                prefixContext.beginPath();
                applyStrokeSamplePath(prefixContext, [shape.points[0]], shape.style.strokeWidth);
                prefixContext.fill();
            } catch {
                prefix.width = prefix.height = composite.width = composite.height = 0;
                strokePaintCache = null;
                return false;
            }
        }

        const prefix = cache.prefixContext;

        prefix.setTransform(ratio * camera.zoom, 0, 0, ratio * camera.zoom, ratio * (camera.x + shape.x * camera.zoom), ratio * (camera.y + shape.y * camera.zoom));
        prefix.beginPath();

        while (cache.nextSegment < shape.points.length - 1) {
            applyStrokeSamplePath(prefix, getStrokePaintSegment(shape, cache.nextSegment), shape.style.strokeWidth, true);

            cache.nextSegment++;
        }

        prefix.fill();

        // Accumulate opaque coverage, then apply the stroke color and opacity once to the combined mask.
        const composite = cache.compositeContext;

        composite.setTransform(1, 0, 0, 1, 0, 0);

        composite.globalCompositeOperation = "source-over";

        composite.clearRect(0, 0, cache.composite.width, cache.composite.height);
        composite.drawImage(cache.prefix, 0, 0);

        if (shape.points.length > 1) {
            composite.setTransform(ratio * camera.zoom, 0, 0, ratio * camera.zoom, ratio * (camera.x + shape.x * camera.zoom), ratio * (camera.y + shape.y * camera.zoom));

            composite.fillStyle = "#000000";

            composite.beginPath();
            applyStrokeSamplePath(composite, getStrokePaintSegment(shape, shape.points.length - 1), shape.style.strokeWidth, true);
            composite.fill();
        }

        composite.setTransform(1, 0, 0, 1, 0, 0);

        composite.globalCompositeOperation = "source-in";
        composite.fillStyle = target.strokeStyle;

        composite.fillRect(0, 0, cache.composite.width, cache.composite.height);
        target.save();

        try {
            target.setTransform(1, 0, 0, 1, 0, 0);
            target.drawImage(cache.composite, 0, 0);
        } finally {
            target.restore();
        }
        return true;
    }

    function clearStrokePaintCache() {
        if (!strokePaintCache) return;

        strokePaintCache.prefix.width = strokePaintCache.prefix.height = 0;
        strokePaintCache.composite.width = strokePaintCache.composite.height = 0;
        strokePaintCache = null;
    }

    function applyShape(target: CanvasRenderingContext2D, shape: CanvasShape, includeEditing: boolean) {
        target.save();

        try {
            target.translate(shape.x + shape.width / 2, shape.y + shape.height / 2);
            target.rotate(shape.rotation * Math.PI / 180);
            target.translate(-shape.width / 2, -shape.height / 2);

            target.globalAlpha = shape.opacity;
            target.strokeStyle = resolveColor(shape.style.stroke);
            target.fillStyle = resolveColor(shape.style.fill);
            target.lineWidth = shape.style.strokeWidth;
            target.lineCap = "round";
            target.lineJoin = "round";

            if (shape.style.dash === "dashed") {
                target.setLineDash([shape.style.strokeWidth * 4, shape.style.strokeWidth * 3]);
            } else if (shape.style.dash === "dotted") {
                target.setLineDash([0, shape.style.strokeWidth * 2]);
            } else {
                target.setLineDash([]);
            }

            if (shape.type === "draw") {
                applyStroke(target, shape);

                return;
            }

            if (shape.type === "line" || shape.type === "arrow") {
                target.beginPath();
                target.moveTo(shape.points[0].x, shape.points[0].y);
                target.lineTo(shape.points[1].x, shape.points[1].y);

                if (shape.style.strokeWidth) {
                    target.stroke();
                }

                if (shape.type === "arrow") {
                    const head = getArrowHead(shape);

                    target.beginPath();
                    target.moveTo(head[0].x, head[0].y);
                    target.lineTo(head[1].x, head[1].y);
                    target.lineTo(head[2].x, head[2].y);
                    target.closePath();

                    target.fillStyle = resolveColor(shape.style.stroke);

                    target.fill();
                }

                return;
            }

            if (shape.type !== "text") {
                applyShapePath(target, shape);

                const interactive = target === context;
                const selected = interactive && selectedPaintIds.has(shape.id);
                let fill;

                if (selected) {
                    fill = configValues.shapes.selected.fill ?? shape.style.fill;
                } else if (interactive && hoveredId === shape.id) {
                    fill = configValues.shapes.hover.fill ?? shape.style.fill;
                } else {
                    fill = shape.style.fill;
                }

                target.fillStyle = resolveColor(fill);

                if (fill !== "transparent") {
                    if ((selected || (interactive && hoveredId === shape.id)) && isColorVisible(fill)) {
                        const pulse = selected ? configValues.shapes.selected.pulse : configValues.shapes.hover.pulse;

                        target.globalAlpha = shape.opacity * getPulseOpacity(pulse);
                        const camera = configValues.viewport.camera;

                        if (viewport.width > 0 && viewport.height > 0 && isBoundsIntersecting(getPaintBounds(shape), {
                            x: -camera.x / camera.zoom,
                            y: -camera.y / camera.zoom,
                            width: viewport.width / camera.zoom,
                            height: viewport.height / camera.zoom,
                        })) {
                            selectionPulseVisible ||= isPulseAnimated(pulse);
                        }
                    }

                    target.fill();

                    target.globalAlpha = shape.opacity;
                }

                if (shape.style.strokeWidth) {
                    target.stroke();
                }
            }

            if (shape.text && (includeEditing || shape.id !== editingId)) {
                const padding = shape.type === "note" ? 12 : 0;

                target.font = `${shape.style.fontWeight} ${shape.style.fontSize}px ${shape.style.fontFamily}`;
                target.textBaseline = "top";
                target.textAlign = shape.style.textAlign;
                target.fillStyle = resolveColor(shape.style.textColor);
                let x;

                if (shape.style.textAlign === "left") {
                    x = padding;
                } else if (shape.style.textAlign === "center") {
                    x = shape.width / 2;
                } else {
                    x = shape.width - padding;
                }

                const lines = getTextLines(target, shape);

                if (shape.type === "polygon") {
                    applyShapePath(target, shape);
                } else {
                    target.beginPath();
                    target.rect(0, 0, shape.width, shape.height);
                }

                target.clip();
                lines.forEach(function (line, index) {
                    return target.fillText(line, x, padding + index * shape.style.fontSize * shape.style.lineHeight);
                });
            }
        } finally {
            target.restore();
        }
    }

    function startRender() {
        if (destroyed || rendering || frame !== null) {
            return;
        }

        if (ownerWindow?.requestAnimationFrame) {
            frame = ownerWindow.requestAnimationFrame(function () {
                frame = null;

                applyRender();
            });
        } else {
            applyRender();
        }
    }

    function handleShapeAnimationChange() {
        if (destroyed) return;

        if (ownerDocument.visibilityState === "hidden") {
            if (frame !== null) {
                ownerWindow?.cancelAnimationFrame?.(frame);
            }

            frame = null;
            return;
        }

        startRender();
    }

    // endregion

    // region --- Polygon Editing --------------------------------------------------------------------------------------
    function isGridSnappingEnabled(): boolean {
        return configValues.grid.enabled && configValues.grid.snapping.enabled;
    }

    function isGridCoordinate(value: number): boolean {
        return Math.abs(value - Math.round(value / configValues.grid.size) * configValues.grid.size) <= Math.max(1e-8, Math.abs(value) * Number.EPSILON * 64);
    }

    function getSnappedPoint(point: CanvasPoint): CanvasPoint {
        if (!isGridSnappingEnabled()) {
            return {
                x: point.x,
                y: point.y,
            };
        }

        return {
            x: Math.round(point.x / configValues.grid.size) * configValues.grid.size,
            y: Math.round(point.y / configValues.grid.size) * configValues.grid.size,
        };
    }

    function getGridTranslation(bounds: CanvasBounds, delta: CanvasPoint, axis: "x" | "y" | null): CanvasPoint {
        if (!isGridSnappingEnabled()) {
            return {
                x: delta.x,
                y: delta.y,
            };
        }

        const snapped = getSnappedPoint({
            x: bounds.x + delta.x,
            y: bounds.y + delta.y,
        });

        return {
            x: axis === "y" ? delta.x : snapped.x - bounds.x,
            y: axis === "x" ? delta.y : snapped.y - bounds.y,
        };
    }

    function getTranslationBounds(collection: CanvasShape[]): CanvasBounds {
        return getPointBounds(collection.flatMap(function (shape) {
            return ["polygon", "line", "arrow", "draw"].includes(shape.type) ? shape.points.map(function (point) { return getWorldPoint(shape, point); }) : getBoundsCorners(getBounds(shape));
        }));
    }

    function getCopyOffset(): CanvasPoint {
        const distance = isGridSnappingEnabled() ? Math.max(1, Math.round(20 / configValues.grid.size)) * configValues.grid.size : 20;

        return {
            x: distance,
            y: distance,
        };
    }

    function getDirectionalPoint(start: CanvasPoint, point: CanvasPoint, constrained: boolean): CanvasPoint {
        let next = getSnappedPoint(point);

        if (constrained) {
            const dx = next.x - start.x, dy = next.y - start.y;
            const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
            const length = Math.hypot(dx, dy);

            next = getSnappedPoint({
                x: start.x + Math.cos(angle) * length,
                y: start.y + Math.sin(angle) * length,
            });
        }

        return next;
    }

    function getGridSnappedShape(shape: CanvasShape): CanvasShape | null {
        if (!["polygon", "line", "arrow", "draw"].includes(shape.type) || !isGridSnappingEnabled()) {
            return shape;
        }

        const snapped = shape.points.map(function (vertex) { return getSnappedPoint(getWorldPoint(shape, vertex)); });

        if (!snapped.every(isDocumentPoint) || (shape.type === "polygon" && !isValidPolygon(snapped))) {
            return null;
        }

        if (["line", "arrow"].includes(shape.type) && Math.hypot(snapped[0].x - snapped[1].x, snapped[0].y - snapped[1].y) < 0.01) {
            return null;
        }

        const local = snapped.map(function (vertex) { return getLocalPoint(shape, vertex); });

        if (shape.type === "polygon" && getPolygonArea(shape.points) * getPolygonArea(local) <= 0) {
            return null;
        }

        const next = getRebasedPolygon(shape, local);

        next.points = next.points.map(function (vertex, index) {
            return {
                x: vertex.x,
                y: vertex.y,
                pressure: shape.points[index].pressure,
            };
        });
        return hasValidGeometry(next) && (shape.type !== "polygon" || isValidPolygon(next.points)) ? next : null;
    }

    function hasGridGeometry(shape: CanvasShape): boolean {
        let points;

        if (shape.points.length) {
            points = shape.points;
        } else if (["text", "note"].includes(shape.type)) {
            points = [
                {
                    x: 0,
                    y: 0,
                },
            ];
        } else {
            points = [
                {
                    x: 0,
                    y: 0,
                },
                {
                    x: shape.width,
                    y: 0,
                },
                {
                    x: shape.width,
                    y: shape.height,
                },
                {
                    x: 0,
                    y: shape.height,
                },
            ];
        }

        return points.every(function (point) {
            const world = getWorldPoint(shape, point);

            return isGridCoordinate(world.x) && isGridCoordinate(world.y);
        });
    }

    function getGridEdgePoint(shape: CanvasShape, edge: number, point: CanvasPoint): CanvasPoint | null {
        const a = getWorldPoint(shape, shape.points[edge]), b = getWorldPoint(shape, shape.points[(edge + 1) % shape.points.length]);
        const projected = getClosestSegmentPoint(point, a, b);

        if (!isGridSnappingEnabled()) return projected;

        let next = getSnappedPoint(projected);

        if ([a.x, a.y, b.x, b.y].every(isGridCoordinate)) {
            const dx = Math.round((b.x - a.x) / configValues.grid.size), dy = Math.round((b.y - a.y) / configValues.grid.size);
            let count = Math.abs(dx), remainder = Math.abs(dy);

            while (remainder) {
                const value = count % remainder;

                count = remainder;
                remainder = value;
            }
            if (count < 2) return null;

            const ratio = ((projected.x - a.x) * (b.x - a.x) + (projected.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
            const step = Math.max(1, Math.min(count - 1, Math.round(ratio * count)));

            next = getSnappedPoint({
                x: a.x + (b.x - a.x) * step / count,
                y: a.y + (b.y - a.y) * step / count,
            });
        }

        const tolerance = getGeometryTolerance([a, b, next]);

        return getSegmentDistance(next, a, b) <= tolerance && Math.hypot(next.x - a.x, next.y - a.y) > tolerance && Math.hypot(next.x - b.x, next.y - b.y) > tolerance ? next : null;
    }

    function getLineInputPoint(point: CanvasPoint): CanvasPoint {
        if (isGridSnappingEnabled()) {
            return getSnappedPoint(point);
        }

        if (!(configValues.alignment.enabled && configValues.alignment.snapping.enabled)) {
            return {
                x: point.x,
                y: point.y,
            };
        }

        const distance = configValues.alignment.snapping.distance / configValues.viewport.camera.zoom;
        const candidates = getCandidates({
            x: point.x - distance,
            y: point.y - distance,
            width: distance * 2,
            height: distance * 2,
        });
        let vertex: CanvasPoint | null = null;
        let edge: CanvasPoint | null = null;
        let vertexDistance = distance, edgeDistance = distance;
        let remaining = 20000;

        for (const id of candidates) {
            const shape = shapesById.get(id)!;

            if (!shape.visible || (shape.type !== "polygon" && shape.type !== "line")) {
                continue;
            }

            if ((remaining -= shape.points.length) < 0) {
                break;
            }

            const points = shape.points.map(function (current) { return getWorldPoint(shape, current); });

            for (let index = 0; index < points.length; index++) {
                const current = points[index];
                const currentDistance = Math.hypot(current.x - point.x, current.y - point.y);

                if (currentDistance <= vertexDistance) {
                    vertex = current;
                    vertexDistance = currentDistance;
                }

                if (shape.type === "line" && index === points.length - 1) {
                    continue;
                }

                const closest = getClosestSegmentPoint(point, current, points[(index + 1) % points.length]);
                const closestDistance = Math.hypot(closest.x - point.x, closest.y - point.y);

                if (closestDistance <= edgeDistance) {
                    edge = closest;
                    edgeDistance = closestDistance;
                }
            }
        }

        return vertex ?? edge ?? {
            x: point.x,
            y: point.y,
        };
    }

    function getConnectedLineSegments(line: CanvasShape, budget: CanvasOverlapBudget): CanvasLineSegment[] | null {
        const segments: CanvasLineSegment[] = [
            {
                shapeId: line.id,
                start: getWorldPoint(line, line.points[0]),
                end: getWorldPoint(line, line.points[1]),
                boundary: false,
            },
        ];
        const included = new Set<string>();

        for (let index = 0; index < segments.length; index++) {
            const segment = segments[index];
            const tolerance = getGeometryTolerance([segment.start, segment.end]);

            for (const id of getCandidates(getExpandedBounds(getPointBounds([segment.start, segment.end]), tolerance))) {
                if (--budget.remaining < 0) return null;
                if (included.has(id)) continue;

                const shape = shapesById.get(id)!;

                if (!shape.visible || (shape.type !== "line" && shape.type !== "polygon")) {
                    continue;
                }

                if (!isBoundsIntersecting(getExpandedBounds(getBounds(shape), tolerance), getPointBounds([segment.start, segment.end]))) {
                    continue;
                }

                if ((budget.remaining -= shape.points.length) < 0) {
                    return null;
                }

                const points = shape.points.map(function (point) { return getWorldPoint(shape, point); });
                const edges = points
                    .slice(0, shape.type === "line" ? 1 : undefined)
                    .map(function (point, edge) {
                        return {
                            shapeId: id,
                            start: point,
                            end: points[(edge + 1) % points.length],
                            boundary: shape.type === "polygon",
                        };
                    });

                if (!edges.some(function (edge) { return isPolygonEdgeIntersection(segment.start, segment.end, edge.start, edge.end, Math.max(tolerance, getGeometryTolerance([edge.start, edge.end]))); })) {
                    continue;
                }

                included.add(id);

                for (const edge of edges) segments.push(edge);
            }
        }

        return segments;
    }

    function applyLineSegment(start: CanvasPoint, end: CanvasPoint): boolean {
        if (!isMutable() || configValues.readOnly || gesture || transaction) {
            return false;
        }

        if (isGridSnappingEnabled() && [start, end].some(function (point) { return !isGridCoordinate(point.x) || !isGridCoordinate(point.y); })) {
            reportError("grid-constraint", "The pending line start is between grid points. Cancel the pending segment and place its start on the grid, or disable snapping.");

            return false;
        }

        const tolerance = getGeometryTolerance([start, end]);

        if (Math.hypot(end.x - start.x, end.y - start.y) <= tolerance) {
            reportError("invalid-line", "Place the endpoint away from the start of the line.");

            return false;
        }

        const bounds = getPointBounds([start, end]);

        if (bounds.width > 1e9 || bounds.height > 1e9) {
            reportError("geometry-limit", "The line exceeds the canvas document limits.");

            return false;
        }

        const budget = {
            remaining: 1000000,
        };
        const selected = selectedIds.length === 1 ? shapesById.get(selectedIds[0]) : undefined;
        const candidates = getCandidates(getExpandedBounds(bounds, tolerance));
        const splitTargets: CanvasShape[] = [];

        for (const id of candidates) {
            if (--budget.remaining < 0) {
                return reportLineCheckLimit();
            }

            const shape = shapesById.get(id)!;

            if (shape.type !== "polygon" || !shape.visible || shape.locked || shape.groupId) {
                continue;
            }

            const geometry = getPolygonGeometry(shape);

            if (!isBoundsIntersecting(getExpandedBounds(geometry.bounds, geometry.tolerance), bounds)) {
                continue;
            }

            const crosses = hasLinePolygonInterior(start, end, geometry.points, budget);

            if (crosses === null) {
                return reportLineCheckLimit();
            }

            if (!crosses) continue;

            if ((budget.remaining -= (shape.points.length + 4) ** 2) < 0) {
                return reportLineCheckLimit();
            }

            const split = getPolygonSplit(shape.points, getLocalPoint(shape, start), getLocalPoint(shape, end));

            if (typeof split !== "string") {
                splitTargets.push(shape);
            }
        }

        const splitTarget = splitTargets.find(function (shape) { return shape === selected; }) ?? (splitTargets.length === 1 ? splitTargets[0] : undefined);

        if (splitTarget) {
            return !!applyShapeSplit(splitTarget.id, start, end, true, true);
        }

        const line = parseShape({
            type: "line",
            x: bounds.x,
            y: bounds.y,
            width: Math.max(0.01, bounds.width),
            height: Math.max(0.01, bounds.height),
            points: [start, end].map(function (point) {
                return {
                    x: point.x - bounds.x,
                    y: point.y - bounds.y,
                };
            }),
        });
        const segments = getConnectedLineSegments(line, budget);
        const topology = segments && getLineTopology(segments, line.id, budget);

        if (!topology) return reportLineCheckLimit();

        const polygons: CanvasShape[] = [];
        const consumed = new Set<number>();

        for (const face of topology.faces) {
            const faceBounds = getPointBounds(face.points);
            const faceTolerance = getGeometryTolerance(face.points);
            let occupied = false;

            for (const id of face.boundaries) {
                const boundary = getPolygonGeometry(shapesById.get(id)!);
                const area = getPolygonOverlapArea({
                    points: face.points,
                    bounds: faceBounds,
                    tolerance: faceTolerance,
                }, boundary, budget);

                if (area === null) {
                    return reportLineCheckLimit();
                }

                if (area > Math.max(faceTolerance, boundary.tolerance) * Math.max(faceBounds.width, faceBounds.height, faceTolerance) * 8) {
                    occupied = true;
                    break;
                }
            }

            if (occupied) continue;

            if (face.points.length > configValues.limits.maxPointsPerShape) {
                reportError("point-limit", "The completed boundary would exceed the polygon vertex limit.");

                return false;
            }

            if (isGridSnappingEnabled() && face.points.some(function (point) { return !isGridCoordinate(point.x) || !isGridCoordinate(point.y); })) {
                reportError("grid-constraint", "This boundary meets an edge between grid points. Align the intersection to the grid or disable snapping.");

                return false;
            }

            if (faceBounds.width > 1e9 || faceBounds.height > 1e9 || face.points.some(function (point) { return !isDocumentPoint(point); })) {
                reportError("geometry-limit", "The completed boundary exceeds the canvas document limits.");

                return false;
            }

            const polygon = parseShape({
                type: "polygon",
                x: faceBounds.x,
                y: faceBounds.y,
                width: Math.max(0.01, faceBounds.width),
                height: Math.max(0.01, faceBounds.height),
                points: face.points.map(function (point) {
                    return {
                        x: point.x - faceBounds.x,
                        y: point.y - faceBounds.y,
                    };
                }),
            });

            polygons.push(polygon);

            for (const edge of face.edges) consumed.add(edge);
        }

        const changed = new Set<string>();

        for (const index of consumed) {
            for (const id of topology.edges[index].sources) changed.add(id);
        }

        const replacements = new Map<string, CanvasShape[]>();

        for (const id of changed) {
            const source = id === line.id ? line : shapesById.get(id)!;

            if (source.locked || source.groupId) {
                reportError("line-target-unavailable", "Unlock and ungroup the lines before using them to complete a polygon.", {
                    shapeIds: [source.id],
                });

                return false;
            }

            const remainders = getLineRemainders(source, topology, consumed);

            if (isGridSnappingEnabled() && remainders.some(function (points) { return points.some(function (point) { return !isGridCoordinate(point.x) || !isGridCoordinate(point.y); }); })) {
                reportError("grid-constraint", "This boundary would leave a line endpoint between grid points. Align the intersection to the grid or disable snapping.");

                return false;
            }

            replacements.set(id, remainders.map(function (points) {
                const result = getRebasedPolygon(createShapeCopy(source, {
                    id: createId(),
                }), points.map(function (point) { return getLocalPoint(source, point); }));
                const first = getWorldPoint(source, source.points[0]), last = getWorldPoint(source, source.points[1]);
                const lengthSquared = (last.x - first.x) ** 2 + (last.y - first.y) ** 2;

                result.points = result.points.map(function (point, vertex) {
                    const fraction = Math.max(0, Math.min(1, ((points[vertex].x - first.x) * (last.x - first.x) + (points[vertex].y - first.y) * (last.y - first.y)) / lengthSquared));

                    return {
                        x: point.x,
                        y: point.y,
                        pressure: source.points[0].pressure + (source.points[1].pressure - source.points[0].pressure) * fraction,
                    };
                });
                return result;
            }));
        }

        const next = shapes
            .flatMap(function (shape) { return replacements.get(shape.id) ?? [shape]; })
            .concat(replacements.get(line.id) ?? [line], polygons);

        if (next.length > configValues.limits.maxShapes) {
            reportError("shape-limit", "Completing this line would exceed the canvas shape limit.");

            return false;
        }

        if (!applyDocument(next, documentBackground, false)) {
            return false;
        }

        lineDraft = polygons.length
            ? null
            : {
                    start: {
                        x: end.x,
                        y: end.y,
                    },
                    preview: {
                        x: end.x,
                        y: end.y,
                    },
                };
        return true;
    }

    function reportLineCheckLimit(): false {
        reportError("line-check-limit", "The connected geometry is too complex to complete this line. Simplify the connected lines or polygons first.");

        return false;
    }

    function addLineDraftPoint(point: CanvasPoint) {
        const next = getLineInputPoint(point);

        if (!isDocumentPoint(next)) {
            reportError("geometry-limit", "The line endpoint is outside the canvas document limits.");

            return;
        }

        if (!lineDraft) {
            lineDraft = {
                start: next,
                preview: {
                    x: next.x,
                    y: next.y,
                },
            };
            return;
        }

        applyLineSegment(lineDraft.start, next);
    }

    function startVertexEditing(id: string): boolean {
        if (!isMutable() || configValues.tools.activeTool === null || !configValues.tools.select.enabled || configValues.readOnly || gesture || transaction || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        const shape = shapesById.get(id);

        if (!shape || shape.type !== "polygon" || !shape.visible || shape.locked) {
            return false;
        }

        transaction = getSnapshot();
        vertexEditingId = id;
        selectedVertexIndex = null;
        selectedIds = [id];
        configValues.tools.activeTool = getAvailableTool("select", configValues);

        notify();

        return true;
    }

    function applyVertexChanges(): boolean {
        if (!isMutable() || gesture || !vertexEditingId) {
            return false;
        }

        vertexEditingId = null;
        selectedVertexIndex = null;

        applyHistoryCommit();
        notify();

        return true;
    }

    function resetVertexEditing(): boolean {
        if (!isMutable() || !vertexEditingId) return false;

        applyGestureCancellation();
        notify();

        return true;
    }

    function getVertexAtPoint(shape: CanvasShape, point: CanvasPoint): number | null {
        const local = getLocalPoint(shape, point);
        const threshold = (configValues.selection.handle.size / 2 + 5) / configValues.viewport.camera.zoom;
        let index: number | null = null;
        let distance = threshold;

        for (let i = 0; i < shape.points.length; i++) {
            const next = Math.hypot(shape.points[i].x - local.x, shape.points[i].y - local.y);

            if (next > distance) continue;

            distance = next;
            index = i;
        }

        return index;
    }

    function getPolygonEdgeAtPoint(shape: CanvasShape, point: CanvasPoint): number | null {
        const local = getLocalPoint(shape, point);
        let distance = 6 / configValues.viewport.camera.zoom;
        let index: number | null = null;

        for (let i = 0; i < shape.points.length; i++) {
            const next = getSegmentDistance(local, shape.points[i], shape.points[(i + 1) % shape.points.length]);

            if (next > distance) continue;

            distance = next;
            index = i;
        }

        return index;
    }

    function applyPolygonPoints(shape: CanvasShape, points: CanvasPoint[], reportFailure: boolean): boolean {
        if (!isValidPolygon(points)) {
            if (reportFailure) {
                reportError("invalid-polygon", "The vertex change would make the polygon cross, touch itself, or collapse.");
            }

            return false;
        }

        const next = getRebasedPolygon(shape, points);

        if (!hasValidGeometry(next)) {
            if (reportFailure) {
                reportError("geometry-limit", "The polygon exceeds the canvas document limits.");
            }

            return false;
        }

        return applyDocument(shapes.map(function (current) {
            return current.id === shape.id ? next : current;
        }), documentBackground, false);
    }

    function addPolygonVertex(id: string, edgeIndex: number, point?: CanvasPoint): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || lineDraft || arrowDraft || (vertexEditingId && vertexEditingId !== id)) {
            return false;
        }

        const shape = shapesById.get(id);

        if (!shape || shape.type !== "polygon" || shape.locked) {
            return false;
        }

        validateNumber(edgeIndex, "edgeIndex", 0, shape.points.length - 1);

        if (!Number.isInteger(edgeIndex)) {
            throw new TypeError(`createCanvas: edgeIndex must be an integer.`);
        }

        if (point !== undefined) {
            validatePoint(point, "point");
        }

        if (shape.points.length >= configValues.limits.maxPointsPerShape) {
            reportError("point-limit", "The polygon has reached its vertex limit.");

            return false;
        }

        const a = shape.points[edgeIndex], b = shape.points[(edgeIndex + 1) % shape.points.length];
        const vertex = point
            ? getLocalPoint(shape, point)
            : {
                    x: (a.x + b.x) / 2,
                    y: (a.y + b.y) / 2,
                };
        const points = shape.points.slice();

        points.splice(edgeIndex + 1, 0, {
            x: vertex.x,
            y: vertex.y,
            pressure: 0.5,
        });

        if (!applyPolygonPoints(shape, points, true)) {
            return false;
        }

        if (vertexEditingId === id) {
            selectedVertexIndex = edgeIndex + 1;
        }

        notify();

        return true;
    }

    function removePolygonVertex(id: string, vertexIndex: number): boolean {
        if (!isMutable() || gesture || editingId || labelEditing || lineDraft || arrowDraft || (vertexEditingId && vertexEditingId !== id)) {
            return false;
        }

        const shape = shapesById.get(id);

        if (!shape || shape.type !== "polygon" || shape.locked) {
            return false;
        }

        validateNumber(vertexIndex, "vertexIndex", 0, shape.points.length - 1);

        if (!Number.isInteger(vertexIndex)) {
            throw new TypeError(`createCanvas: vertexIndex must be an integer.`);
        }

        if (shape.points.length <= 3) {
            reportError("polygon-vertex-limit", "A polygon must retain at least three vertices.");

            return false;
        }

        const points = shape.points.filter(function (_, index) { return index !== vertexIndex; });

        if (!applyPolygonPoints(shape, points, true)) {
            return false;
        }

        if (vertexEditingId === id) {
            selectedVertexIndex = null;
        }

        notify();

        return true;
    }

    function applyVertexMovement(point: CanvasPoint) {
        const current = gesture!;
        const shape = current.shapes[0];
        const next = getSnappedPoint(point);

        if (!isDocumentPoint(next) || current.vertexIndex === null) {
            return;
        }

        const local = getLocalPoint(shape, next);
        const points = shape.points.map(function (vertex, index) {
            return index === current.vertexIndex ? local : vertex;
        });

        applyPolygonPoints(shape, points, false);
    }

    // endregion

    // region --- Shape Splitting and Merging --------------------------------------------------------------------------
    function validateSplitTarget(shape: CanvasShape | undefined): boolean {
        if (!shape || !shape.visible || shape.locked) {
            reportError("split-target-unavailable", "Only visible, unlocked shapes can be split.");

            return false;
        }

        if (shape.groupId) {
            reportError("split-grouped-shape", "Ungroup the shape before splitting it.");

            return false;
        }

        if (!["polygon", "rectangle", "diamond", "triangle"].includes(shape.type)) {
            reportError("split-unsupported-shape", "Only polygons, rectangles, diamonds, and triangles can be split.");

            return false;
        }

        return true;
    }

    function applyShapeMerge(ids: string[]): string | false {
        if (!isMutable()) return false;

        if (gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft || keyboardTransaction || overlapPreview) {
            reportError("merge-unavailable", "Finish the current canvas interaction before merging shapes.");

            return false;
        }

        validateIds(ids);

        const removed = new Set(ids);
        const sources = shapes.filter(function (shape) { return removed.has(shape.id); });

        if (removed.size < 2 || sources.length !== removed.size || sources.some(function (shape) { return shape.type !== "polygon" || shape.locked; })) {
            reportError("merge-unsupported-shapes", "Select at least two unlocked polygons to merge.");

            return false;
        }

        const pointCount = sources.reduce(function (count, shape) { return count + shape.points.length; }, 0);
        const budget = {
            remaining: 1000000,
        };

        if (pointCount * pointCount > budget.remaining) {
            reportError("merge-check-limit", "These shapes are too complex to merge. Simplify their outlines first.");

            return false;
        }

        for (let index = 0; index < sources.length; index++) {
            for (let other = index + 1; other < sources.length; other++) {
                const first = getPolygonGeometry(sources[index]), second = getPolygonGeometry(sources[other]);
                const area = getShapeOverlapArea(sources[index], sources[other], budget);

                if (area === null) {
                    reportError("merge-check-limit", "These shapes are too complex to merge. Simplify their outlines first.");

                    return false;
                }

                const tolerance = Math.max(first.tolerance, second.tolerance);
                const width = Math.min(first.bounds.x + first.bounds.width, second.bounds.x + second.bounds.width) - Math.max(first.bounds.x, second.bounds.x);
                const height = Math.min(first.bounds.y + first.bounds.height, second.bounds.y + second.bounds.height) - Math.max(first.bounds.y, second.bounds.y);

                if (area > tolerance * Math.max(width, height, tolerance) * 8) {
                    reportError("invalid-shape-merge", "Merged shapes must share edges without overlapping interiors.");

                    return false;
                }
            }
        }

        const points = getMergedPolygon(sources.map(function (shape) { return getPolygonGeometry(shape).points; }), budget);

        if (typeof points === "string") {
            const errorId = points === "limit" ? "merge-check-limit" : "invalid-shape-merge";

            reportError(errorId, points === "limit" ? "These shapes are too complex to merge. Simplify their outlines first." : "Select shapes connected by shared edges that form one outline without holes or self-contact.");

            return false;
        }

        if (points.length > configValues.limits.maxPointsPerShape) {
            reportError("point-limit", "The merged outline would exceed the polygon vertex limit.");

            return false;
        }

        if (isGridSnappingEnabled() && points.some(function (point) { return !isGridCoordinate(point.x) || !isGridCoordinate(point.y); })) {
            reportError("grid-constraint", "The merged outline contains vertices between grid points. Align the shapes to the grid or disable snapping.");

            return false;
        }

        const bounds = getPointBounds(points);

        if (!hasValidGeometry(createShapeCopy(sources[0], {
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
        })) || points.some(function (point) { return !isDocumentPoint(point); })) {
            reportError("geometry-limit", "The merged outline exceeds the canvas document limits.");

            return false;
        }

        const merged = parseShape({
            type: "polygon",
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
            points: points.map(function (point) {
                return {
                    x: point.x - bounds.x,
                    y: point.y - bounds.y,
                };
            }),
        });
        const next: CanvasShape[] = [];
        let insertionIndex = 0;

        for (const shape of shapes) {
            if (removed.has(shape.id)) {
                insertionIndex = next.length;
            } else {
                next.push(shape);
            }
        }

        next.splice(insertionIndex, 0, merged);

        const before = getSnapshot();
        const ownsTransaction = !transaction;

        if (ownsTransaction) transaction = before;

        if (!applyDocument(next, documentBackground, false, new Map([
            [merged.id, sources.map(function (shape) { return shape.id; })],
        ]))) {
            if (ownsTransaction && transaction === before) {
                transaction = null;
            }

            return false;
        }

        selectedIds = [merged.id];
        if (ownsTransaction) applyHistoryCommit();

        notify();

        return merged.id;
    }

    function applyShapeSplit(id: string, start: CanvasPoint, end: CanvasPoint, snapToGrid = false, lineAction = false): [string, string] | false {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || (lineDraft && !lineAction) || arrowDraft) {
            return false;
        }

        validatePoint(start, "start");
        validatePoint(end, "end");

        const shape = shapesById.get(id);

        if (!validateSplitTarget(shape) || !shape) {
            return false;
        }

        const result = getPolygonSplit(getLocalShapePolygon(shape), getLocalPoint(shape, start), getLocalPoint(shape, end));

        if (typeof result === "string") {
            let message;

            if (result === "incomplete") {
                message = "Draw the cut from one boundary or outside edge to another, crossing the shape twice.";
            } else if (result === "ambiguous") {
                message = "This cut touches an edge or vertex ambiguously, overlaps the boundary, or crosses it more than twice. Choose a different cut.";
            } else {
                message = "This cut would create a collapsed or too-small polygon. Choose a different cut.";
            }

            reportError("invalid-shape-split", message);

            return false;
        }

        if (snapToGrid && isGridSnappingEnabled() && result.some(function (points) {
            return points.some(function (point) {
                const world = getWorldPoint(shape, point);

                return !isGridCoordinate(world.x) || !isGridCoordinate(world.y);
            });
        })) {
            reportError("grid-constraint", "This cut meets an edge between grid points. Draw the cut through grid points on both edges, or disable snapping.");

            return false;
        }

        if (shapes.length + 1 > configValues.limits.maxShapes) {
            reportError("shape-limit", "Splitting this shape would exceed the canvas shape limit.");

            return false;
        }

        if (result.some(function (points) { return points.length > configValues.limits.maxPointsPerShape; })) {
            reportError("point-limit", "A split result would exceed the polygon vertex limit.");

            return false;
        }

        const output = result.map(function (points) {
            return getRebasedPolygon(createShapeCopy(shape, {
                type: "polygon",
                id: createId(),
                groupId: null,
            }), points);
        });

        if (output.some(function (polygon) { return !hasValidGeometry(polygon); })) {
            reportError("geometry-limit", "A split result exceeds the canvas document limits.");

            return false;
        }

        const copies = output.map(function (polygon) { return getCopy(polygon); });
        const ids: [string, string] = [copies[0].id, copies[1].id];
        const before = getSnapshot();
        const ownsTransaction = !transaction;

        if (ownsTransaction) transaction = before;

        const next = shapes.flatMap(function (current) { return current.id === id ? copies : [current]; });

        if (!applyDocument(next, documentBackground, false, new Map(ids.map(function (copyId) { return [copyId, id]; })))) {
            if (ownsTransaction && transaction === before) {
                transaction = null;
            }

            return false;
        }

        selectedIds = ids.slice();
        if (lineAction) lineDraft = null;
        if (ownsTransaction) applyHistoryCommit();

        notify();

        return ids;
    }

    // endregion

    // region --- Shape Drawing ----------------------------------------------------------------------------------------
    function applyDrawPoints(events: PointerEvent[]) {
        const shape = shapesById.get(gesture!.shapeId!)!;
        const gridSize = gesture!.drawGridSize;

        if (shape.points.length >= configValues.limits.maxPointsPerShape) {
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const added: CanvasStrokePoint[] = [];
        let last: CanvasPoint = {
            x: shape.x + shape.points[shape.points.length - 1].x,
            y: shape.y + shape.points[shape.points.length - 1].y,
        };
        let lastPressure = shape.points[shape.points.length - 1].pressure;

        for (const event of events) {
            if (shape.points.length + added.length >= configValues.limits.maxPointsPerShape) {
                break;
            }

            const raw = {
                x: (event.clientX - rect.left - configValues.viewport.camera.x) / configValues.viewport.camera.zoom,
                y: (event.clientY - rect.top - configValues.viewport.camera.y) / configValues.viewport.camera.zoom,
            };
            const point = gridSize
                ? {
                        x: Math.round(raw.x / gridSize) * gridSize,
                        y: Math.round(raw.y / gridSize) * gridSize,
                    }
                : raw;

            if (!isDocumentPoint(point) || (gridSize ? Math.round(point.x / gridSize) === Math.round(last.x / gridSize) && Math.round(point.y / gridSize) === Math.round(last.y / gridSize) : Math.hypot(point.x - last.x, point.y - last.y) < 0.5 / configValues.viewport.camera.zoom)) {
                continue;
            }

            const pressure = getPressure(event);

            if (gridSize) {
                addGridStrokePoints(added, last, point, lastPressure, pressure, gridSize, configValues.limits.maxPointsPerShape - shape.points.length);
            } else {
                added.push({
                    x: point.x,
                    y: point.y,
                    pressure: pressure,
                });
            }

            last = added[added.length - 1];
            lastPressure = added[added.length - 1].pressure;
        }

        if (!added.length) return;

        const old = getPointBounds(shape.points), extra = getPointBounds(added);
        const x = Math.min(shape.x + old.x, extra.x), y = Math.min(shape.y + old.y, extra.y);
        const right = Math.max(shape.x + old.x + old.width, extra.x + extra.width), bottom = Math.max(shape.y + old.y + old.height, extra.y + extra.height);
        const points = shape.points.map(function (point) {
            return ({
                x: shape.x + point.x - x,
                y: shape.y + point.y - y,
                pressure: point.pressure,
            });
        });

        for (const point of added) {
            points.push({
                x: point.x - x,
                y: point.y - y,
                pressure: point.pressure,
            });
        }

        const next = createShapeCopy(shape, {
            x: x,
            y: y,
            width: Math.max(0.01, right - x),
            height: Math.max(0.01, bottom - y),
            points: points,
        });

        applyDocument(shapes.map(function (current) {
            return current.id === next.id ? next : current;
        }), documentBackground, false);
    }

    function addGridStrokePoints(points: CanvasStrokePoint[], start: CanvasPoint, end: CanvasPoint, startPressure: number, endPressure: number, gridSize: number, limit: number) {
        const startX = Math.round(start.x / gridSize), startY = Math.round(start.y / gridSize);
        const endX = Math.round(end.x / gridSize), endY = Math.round(end.y / gridSize);
        const countX = Math.abs(endX - startX), countY = Math.abs(endY - startY);
        const directionX = Math.sign(endX - startX), directionY = Math.sign(endY - startY);
        let stepsX = 0, stepsY = 0;

        // Follow crossed grid cells with one axis per step; exact corner ties take the horizontal edge first.
        while ((stepsX < countX || stepsY < countY) && points.length < limit) {
            if (stepsY === countY || (stepsX < countX && (stepsX + 0.5) * countY <= (stepsY + 0.5) * countX)) {
                stepsX++;
            } else {
                stepsY++;
            }

            const progress = (stepsX + stepsY) / (countX + countY);

            points.push({
                x: (startX + stepsX * directionX) * gridSize,
                y: (startY + stepsY * directionY) * gridSize,
                pressure: progress === 1 ? endPressure : startPressure + (endPressure - startPressure) * progress,
            });
        }
    }

    function getArrowDraftShape(point: CanvasPoint, event: PointerEvent): CanvasShape | null {
        const draft = arrowDraft;

        if (!draft || !isDocumentPoint(point)) return null;

        const start = getWorldPoint(draft, draft.points[0]);
        const end = getDirectionalPoint(start, point, event.shiftKey);

        if (!isDocumentPoint(end)) return null;

        const bounds = getPointBounds([start, end]);
        const target = event.altKey
            ? null
            : shapes
                    .slice()
                    .reverse()
                    .find(function (candidate) {
                        return candidate.type !== "arrow" && !candidate.locked && candidate.visible && candidate.opacity > 0 && isShapeHit(candidate, end, 6 / configValues.viewport.camera.zoom);
                    });

        if (!isMutable() || arrowDraft !== draft) {
            return null;
        }

        const next = getBoundShapes(shapes.concat(createShapeCopy(draft, {
            x: bounds.x,
            y: bounds.y,
            width: Math.max(0.01, bounds.width),
            height: Math.max(0.01, bounds.height),
            points: [start, end].map(function (vertex) {
                return {
                    x: vertex.x - bounds.x,
                    y: vertex.y - bounds.y,
                    pressure: 0.5,
                };
            }),
            bindings: {
                start: draft.bindings.start,
                end: target ? getInteractiveBinding(target.id, end) : null,
            },
        })), true).at(-1)!;

        return hasValidGeometry(next) ? next : null;
    }

    function addArrowDraftPoint(point: CanvasPoint, event: PointerEvent) {
        if (shapes.length >= configValues.limits.maxShapes) {
            reportError("shape-limit", "The canvas has reached its shape limit.");

            return;
        }

        if (!arrowDraft) {
            const start = getSnappedPoint(point);

            if (!isDocumentPoint(start)) {
                reportError("geometry-limit", "The snapped pointer is outside the canvas document limits.");

                return;
            }

            const target = event.altKey ? null : getShapeAtPoint(point.x, point.y);

            if (!isMutable() || configValues.readOnly || configValues.tools.activeTool !== "arrow" || !pointers.has(event.pointerId)) {
                return;
            }

            const shape = parseShape({
                type: "arrow",
                x: start.x,
                y: start.y,
                width: 0.01,
                height: 0.01,
                points: [
                    {
                        x: 0,
                        y: 0,
                    },
                    {
                        x: 0,
                        y: 0,
                    },
                ],
            });
            const bound = target ? shapesById.get(target) : null;

            if (bound && !bound.locked && bound.type !== "arrow") {
                shape.bindings.start = getInteractiveBinding(bound.id, start);
                const binding = shape.bindings.start;

                if (binding) {
                    const anchor = getWorldPoint(bound, {
                        x: bound.width * binding.anchorX,
                        y: bound.height * binding.anchorY,
                    });

                    shape.x = anchor.x;
                    shape.y = anchor.y;
                }
            }

            arrowDraft = shape;
            return;
        }

        const draft = arrowDraft;
        const next = getArrowDraftShape(point, event);

        if (!isMutable() || arrowDraft !== draft) return;

        if (!next) {
            reportError("geometry-limit", "The arrow exceeds the canvas document limits.");

            return;
        }

        if (Math.hypot(next.points[1].x - next.points[0].x, next.points[1].y - next.points[0].y) < 0.01) {
            reportError("invalid-arrow", "Choose a different endpoint to finish the arrow.");

            return;
        }

        if (!applyDocument(shapes.concat(next), documentBackground, false)) {
            return;
        }

        arrowDraft = null;
    }

    function isCreationConstrained(event: Pick<PointerEvent, "ctrlKey" | "metaKey">): boolean {
        return (event.ctrlKey || event.metaKey) && ["rectangle", "diamond", "ellipse", "triangle"].includes(configValues.tools.activeTool ?? "");
    }

    function applyCreation(point: CanvasPoint, event: Pick<PointerEvent, "shiftKey" | "ctrlKey" | "metaKey">, current: CanvasGesture = gesture!) {
        const shape = current.shapes[0];

        if (shape.type === "text" || shape.type === "note") {
            return;
        }

        let { x: x, y: y } = getSnappedPoint(point);
        const constrained = isCreationConstrained(event);

        if (constrained) {
            const dx = x - current.start.x, dy = y - current.start.y;
            const ratio = configValues.tools.activeTool === "triangle" ? Math.sqrt(3) / 2 : 1;
            let width = Math.max(0.01 / ratio, Math.abs(dx), Math.abs(dy) / ratio);

            if (isGridSnappingEnabled()) {
                const interval = configValues.grid.size * (["diamond", "triangle"].includes(configValues.tools.activeTool ?? "") ? 2 : 1);

                width = Math.max(interval, Math.ceil(width / interval) * interval);
            }

            let height = width * ratio;

            if (configValues.tools.activeTool === "triangle" && isGridSnappingEnabled()) {

                // Keep every vertex on-grid and minimize side-length error for this base width.
                const lower = Math.max(configValues.grid.size, Math.floor(height / configValues.grid.size) * configValues.grid.size);
                const upper = Math.max(configValues.grid.size, Math.ceil(height / configValues.grid.size) * configValues.grid.size);

                height = Math.abs(Math.hypot(width / 2, lower) - width) <= Math.abs(Math.hypot(width / 2, upper) - width) ? lower : upper;
            }

            x = current.start.x + (dx < 0 ? -width : width);
            y = current.start.y + (dy < 0 ? -height : height);
        } else if (event.shiftKey) {
            const dx = x - current.start.x, dy = y - current.start.y;

            if (shape.type === "line" || shape.type === "arrow") {
                ({ x: x, y: y } = getDirectionalPoint(current.start, {
                    x: x,
                    y: y,
                }, true));
            } else {
                const size = Math.max(Math.abs(dx), Math.abs(dy));

                x = current.start.x + (dx < 0 ? -size : size);
                y = current.start.y + (dy < 0 ? -size : size);
            }
        }

        const bounds = getPointBounds([
            current.start,
            {
                x: x,
                y: y,
            },
        ]);
        const next = createShapeCopy(shape, {
            x: bounds.x,
            y: bounds.y,
            width: Math.max(0.01, bounds.width),
            height: Math.max(0.01, bounds.height),
        });

        if (shape.type === "polygon") {
            next.points = shape.points.map(function (vertex) {
                return {
                    pressure: vertex.pressure,
                    x: vertex.x / shape.width * next.width,
                    y: vertex.y / shape.height * next.height,
                };
            });
        }

        if (shape.type === "line" || shape.type === "arrow") {
            next.points = [
                {
                    x: current.start.x - bounds.x,
                    y: current.start.y - bounds.y,
                    pressure: 0.5,
                },
                {
                    x: x - bounds.x,
                    y: y - bounds.y,
                    pressure: 0.5,
                },
            ];
        }

        const snapped = getGridSnappedShape(next);

        if (!snapped) return;

        const entries = shapesById.has(snapped.id)
            ? shapes.map(function (old) {
                    if (old.id === snapped.id) {
                        return snapped;
                    }

                    return old;
                })
            : shapes.concat(snapped);

        applyDocument(entries, documentBackground, false, undefined, true);
    }

    function applyEraser(start: CanvasPoint, end: CanvasPoint) {
        const tolerance = 8 / configValues.viewport.camera.zoom;
        const candidates = getCandidates(getExpandedBounds(getPointBounds([start, end]), tolerance));
        const removed = new Set<string>();

        for (const shape of shapes) {
            if (!shape.visible || !shape.opacity || shape.locked || !candidates.has(shape.id) || !hasShapePaint(shape)) {
                continue;
            }

            const radius = isColorVisible(shape.style.stroke) ? shape.style.strokeWidth / 2 : 0;
            let hit = isShapeHit(shape, start, tolerance) || isShapeHit(shape, end, tolerance);

            if (destroyed) return;

            if (!hit && shape.type === "draw") {
                hit = isStrokeHit(shape, getLocalPoint(shape, start), getLocalPoint(shape, end), tolerance);
            } else if (!hit && shape.type === "ellipse") {
                hit = getEllipseSegmentDistance(getLocalPoint(shape, start), getLocalPoint(shape, end), shape.width, shape.height) <= tolerance + radius;
            } else if (!hit) {
                const path = shape.type === "line" || shape.type === "arrow";
                const points = path
                    ? shape.points.map(function (point) {
                            return getWorldPoint(shape, point);
                        })
                    : getShapePolygon(shape);

                hit = (!path || radius > 0) && isPathHitBySegment(points, start, end, tolerance + radius, false);

                if (!path && getSegmentSeparation(start, end, points[points.length - 1], points[0]) <= tolerance + radius) {
                    hit = true;
                }

                if (!hit && shape.type === "arrow") {
                    hit = isPathHitBySegment(getArrowHead(shape).map(function (point) {
                        return getWorldPoint(shape, point);
                    }), start, end, tolerance, true);
                }
            }

            if (hit) {
                removed.add(shape.id);
            }
        }

        applyDocument(shapes.filter(function (shape) {
            return !removed.has(shape.id);
        }), documentBackground, false);
    }

    // endregion

    // region --- Selection Transforms ---------------------------------------------------------------------------------
    function applyDrag(point: CanvasPoint, event: PointerEvent) {
        const current = gesture!;
        let delta = {
            x: point.x - current.start.x,
            y: point.y - current.start.y,
        };
        let axis: "x" | "y" | null;

        if (event.shiftKey) {
            if (Math.abs(delta.x) >= Math.abs(delta.y)) {
                axis = "x";
            } else {
                axis = "y";
            }
        } else {
            axis = null;
        }

        if (event.shiftKey) {
            if (axis === "x") {
                delta.y = 0;
            } else {
                delta.x = 0;
            }
        }

        const movable = current.shapes.filter(function (shape) {
            return !shape.locked;
        });

        const movableBounds = movable.length ? getTranslationBounds(movable) : null;

        if (movableBounds) {
            delta = getSnappedDelta(movableBounds, delta, new Set(movable.map(function (shape) {
                return shape.id;
            })), axis);
        }

        const transformed = new Set(movable.map(function (shape) {
            return shape.id;
        }));
        const updates = new Map(movable.map(function (shape) {
            return [
                shape.id,
                createShapeCopy(shape, {
                    x: shape.x + delta.x,
                    y: shape.y + delta.y,
                    bindings: getTransformBindings(shape, transformed),
                }),
            ];
        }));

        applyDocument(shapes.map(function (shape) {
            return updates.get(shape.id) ?? shape;
        }), documentBackground, false);
    }

    function applyResize(point: CanvasPoint, event: Pick<PointerEvent, "shiftKey" | "ctrlKey" | "metaKey" | "altKey">) {
        const current = gesture!;
        const previousSnapLines = snapLines;

        snapLines = [];
        if (!current.bounds) return;

        const bounds = current.bounds, handle = current.handle!;

        if (handle === "start" || handle === "end") {
            const shape = current.shapes[0];
            const points = shape.points.map(function (p) {
                return getWorldPoint(shape, p);
            });
            const index = handle === "start" ? 0 : 1, anchor = points[1 - index];
            const endpoint = getDirectionalPoint(anchor, point, event.shiftKey);

            points[index] = endpoint;
            const box = getPointBounds(points);
            const bindings = {
                start: shape.bindings.start,
                end: shape.bindings.end,
                [handle]: null,
            };

            if (shape.type === "arrow" && !event.altKey) {
                const target = shapes
                    .slice()
                    .reverse()
                    .find(function (candidate) {
                        return candidate.id !== shape.id && candidate.type !== "arrow" && candidate.visible && candidate.opacity > 0 && !candidate.locked && isShapeHit(candidate, endpoint, 6 / configValues.viewport.camera.zoom);
                    });

                if (target) {
                    bindings[handle] = getInteractiveBinding(target.id, endpoint);
                }
            }

            const next = createShapeCopy(shape, {
                x: box.x,
                y: box.y,
                width: Math.max(0.01, box.width),
                height: Math.max(0.01, box.height),
                rotation: 0,
                bindings: bindings,
                points: points.map(function (p) {
                    return ({
                        x: p.x - box.x,
                        y: p.y - box.y,
                        pressure: 0.5,
                    });
                }),
            });
            const changed = applyDocument(shapes.map(function (old) {
                return old.id === shape.id ? next : old;
            }), documentBackground, false);

            if (isMutable() && gesture === current) {
                if (changed) {
                    applyResizeGuides(handle);
                } else if (configValues.alignment.enabled && configValues.alignment.snapping.enabled) {
                    snapLines = previousSnapLines;
                }
            }

            return;
        }

        const single = current.shapes.length === 1;
        const rotation = single ? current.shapes[0].rotation : 0;
        const center = {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
        };
        const horizontal = handle.includes("w") || handle.includes("e"), vertical = handle.includes("n") || handle.includes("s");
        const proportional = event.shiftKey || event.ctrlKey || event.metaKey || (!single && current.shapes.some(function (shape) {
            return shape.rotation % 90 !== 0;
        }));
        const local = getRotatedPoint(point, center, -rotation), start = getRotatedPoint(current.start, center, -rotation);
        const dx = local.x - start.x, dy = local.y - start.y;
        let left = bounds.x, top = bounds.y, right = bounds.x + bounds.width, bottom = bounds.y + bounds.height;

        if (handle.includes("w")) {
            left += dx;
        }

        if (handle.includes("e")) {
            right += dx;
        }

        if (handle.includes("n")) {
            top += dy;
        }

        if (handle.includes("s")) {
            bottom += dy;
        }

        if (event.altKey) {
            if (handle.includes("w")) {
                right -= dx;
            }

            if (handle.includes("e")) {
                left -= dx;
            }

            if (handle.includes("n")) {
                bottom -= dy;
            }

            if (handle.includes("s")) {
                top -= dy;
            }
        }

        let scaleX = (right - left) / Math.max(0.01, bounds.width), scaleY = (bottom - top) / Math.max(0.01, bounds.height);

        if (proportional) {
            const axisScale = horizontal ? scaleX : scaleY;
            const scale = Math.max(horizontal && vertical ? Math.max(Math.abs(scaleX), Math.abs(scaleY)) : Math.abs(axisScale), 0.0001);

            scaleX = (scaleX < 0 ? -1 : 1) * scale;
            scaleY = (scaleY < 0 ? -1 : 1) * scale;

            if (event.altKey) {
                left = center.x - bounds.width * scaleX / 2;
                right = center.x + bounds.width * scaleX / 2;
                top = center.y - bounds.height * scaleY / 2;
                bottom = center.y + bounds.height * scaleY / 2;
            } else {
                if (!horizontal) {
                    left = center.x - bounds.width * scaleX / 2;
                    right = center.x + bounds.width * scaleX / 2;
                } else if (handle.includes("w")) {
                    left = right - bounds.width * scaleX;
                } else {
                    right = left + bounds.width * scaleX;
                }

                if (!vertical) {
                    top = center.y - bounds.height * scaleY / 2;
                    bottom = center.y + bounds.height * scaleY / 2;
                } else if (handle.includes("n")) {
                    top = bottom - bounds.height * scaleY;
                } else {
                    bottom = top + bounds.height * scaleY;
                }
            }
        }

        if (isGridSnappingEnabled()) {
            const active = {
                x: getHandlePosition(handle, "w", "e", left, right, (left + right) / 2),
                y: getHandlePosition(handle, "n", "s", top, bottom, (top + bottom) / 2),
            };
            const world = getRotatedPoint(active, center, rotation);

            if (horizontal && vertical && !proportional) {
                const snapped = getRotatedPoint(getSnappedPoint(world), center, -rotation);

                if (handle.includes("w")) left = snapped.x;
                if (handle.includes("e")) right = snapped.x;
                if (handle.includes("n")) top = snapped.y;

                if (handle.includes("s")) {
                    bottom = snapped.y;
                }

                if (event.altKey) {
                    if (handle.includes("w")) {
                        right = center.x * 2 - left;
                    }

                    if (handle.includes("e")) {
                        left = center.x * 2 - right;
                    }

                    if (handle.includes("n")) {
                        bottom = center.y * 2 - top;
                    }

                    if (handle.includes("s")) {
                        top = center.y * 2 - bottom;
                    }
                }
            } else {

                // Constrained handles can meet a grid line without changing their rotation or aspect ratio.
                const anchor = event.altKey
                    ? center
                    : {
                            x: getHandlePosition(handle, "w", "e", bounds.x + bounds.width, bounds.x, center.x),
                            y: getHandlePosition(handle, "n", "s", bounds.y + bounds.height, bounds.y, center.y),
                        };
                const origin = getRotatedPoint(anchor, center, rotation);
                const distance = Math.hypot(world.x - origin.x, world.y - origin.y);
                let factor = 1, error = Infinity;

                for (const axis of ["x", "y"] as const) {
                    const direction = world[axis] - origin[axis];

                    if (Math.abs(direction) <= Math.max(1e-10, distance * 1e-10)) {
                        continue;
                    }

                    const nearest = Math.round(world[axis] / configValues.grid.size);

                    for (const offset of [-1, 0, 1]) {
                        const candidate = ((nearest + offset) * configValues.grid.size - origin[axis]) / direction;

                        if (candidate <= 1e-10) continue;

                        const nextError = Math.abs(candidate - 1) * distance;

                        if (nextError >= error) continue;

                        error = nextError;
                        factor = candidate;
                    }
                }

                if (horizontal || proportional) {
                    left = anchor.x + (left - anchor.x) * factor;
                    right = anchor.x + (right - anchor.x) * factor;
                }

                if (vertical || proportional) {
                    top = anchor.y + (top - anchor.y) * factor;
                    bottom = anchor.y + (bottom - anchor.y) * factor;
                }
            }

            if (Math.abs(right - left) < 0.01 || Math.abs(bottom - top) < 0.01) {
                return;
            }

            scaleX = (right - left) / Math.max(0.01, bounds.width);
            scaleY = (bottom - top) / Math.max(0.01, bounds.height);
        }

        const updates = new Map<string, CanvasShape>();
        const transformed = new Set(current.shapes
            .filter(function (shape) {
                return !shape.locked;
            })
            .map(function (shape) {
                return shape.id;
            }));

        for (const shape of current.shapes) {
            if (shape.locked) continue;

            const swapped = !single && shape.rotation % 180 === 90;
            const width = Math.max(0.01, shape.width * Math.abs(swapped ? scaleY : scaleX)), height = Math.max(0.01, shape.height * Math.abs(swapped ? scaleX : scaleY));
            let nextCenter = {
                x: left + (shape.x + shape.width / 2 - bounds.x) * scaleX,
                y: top + (shape.y + shape.height / 2 - bounds.y) * scaleY,
            };

            if (single) {
                nextCenter = getRotatedPoint({
                    x: (left + right) / 2,
                    y: (top + bottom) / 2,
                }, center, rotation);
            }

            const points = shape.points.map(function (p) {
                return ({
                    x: (scaleX < 0 ? 1 - p.x / shape.width : p.x / shape.width) * width,
                    y: (scaleY < 0 ? 1 - p.y / shape.height : p.y / shape.height) * height,
                    pressure: p.pressure,
                });
            });
            let nextRotation = !single && (scaleX < 0) !== (scaleY < 0) ? (360 - shape.rotation) % 360 : shape.rotation;

            if (shape.type === "triangle" && scaleY < 0) {
                nextRotation = (nextRotation + 180) % 360;
            }

            let next: CanvasShape = createShapeCopy(shape, {
                x: nextCenter.x - width / 2,
                y: nextCenter.y - height / 2,
                width: width,
                height: height,
                rotation: nextRotation,
                points: points,
                bindings: getTransformBindings(shape, transformed),
            });

            const snapped = getGridSnappedShape(next);

            if (!snapped) return;

            next = snapped;

            if (isGridSnappingEnabled() && !hasGridGeometry(next)) {
                current.gridFailure = true;
                return;
            }

            updates.set(shape.id, next);
        }

        const changed = applyDocument(shapes.map(function (shape) {
            return updates.get(shape.id) ?? shape;
        }), documentBackground, false);

        if (isMutable() && gesture === current) {
            if (changed) {
                applyResizeGuides(handle, scaleX < 0, scaleY < 0);
            } else if (configValues.alignment.enabled && configValues.alignment.snapping.enabled) {
                snapLines = previousSnapLines;
            }
        }
    }

    function applyResizeGuides(handle: CanvasHandle, flipHorizontal = false, flipVertical = false) {
        const selected = getSelectionShapes();
        const selection = getSelectionFrame();
        const bounds = getCollectionBounds(selected);

        if (!selection || !bounds || !(configValues.alignment.enabled && configValues.alignment.snapping.enabled)) {
            return;
        }

        const excluded = new Set(selected.map(function (shape) { return shape.id; }));
        let point: CanvasPoint;
        let changesX = true, changesY = true;

        if (handle === "start" || handle === "end") {
            const shape = selected[0];

            point = getWorldPoint(shape, shape.points[handle === "start" ? 0 : 1]);
        } else {
            const horizontal = handle.includes("w") || handle.includes("e"), vertical = handle.includes("n") || handle.includes("s");
            const frame = selection.bounds;
            const center = {
                x: frame.x + frame.width / 2,
                y: frame.y + frame.height / 2,
            };
            let x;

            if (horizontal) {
                if (handle.includes("w") !== flipHorizontal) {
                    x = frame.x;
                } else {
                    x = frame.x + frame.width;
                }
            } else {
                x = center.x;
            }

            let y;

            if (vertical) {
                if (handle.includes("n") !== flipVertical) {
                    y = frame.y;
                } else {
                    y = frame.y + frame.height;
                }
            } else {
                y = center.y;
            }

            point = getRotatedPoint({
                x: x,
                y: y,
            }, center, selection.rotation);
            const radians = selection.rotation * Math.PI / 180;

            changesX = (horizontal && Math.abs(Math.cos(radians)) > 1e-10) || (vertical && Math.abs(Math.sin(radians)) > 1e-10);
            changesY = (horizontal && Math.abs(Math.sin(radians)) > 1e-10) || (vertical && Math.abs(Math.cos(radians)) > 1e-10);
        }

        // Resize guides require coincidence; alignment never changes resize geometry.
        const xGuides = changesX ? [point.x] : [];

        getAlignmentDelta(
            bounds,
            xGuides,
            changesY ? [point.y] : [],
            excluded,
            {
                x: 0,
                y: 0,
            },
            function (axis, offset) {
                return Math.abs(offset) <= Math.max(1e-8, Math.abs(point[axis]) * Number.EPSILON * 64);
            },
        );
    }

    function applyRotation(point: CanvasPoint, event: PointerEvent) {
        const current = gesture!;
        const bounds = current.bounds;

        if (!bounds) return;

        const center = {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
        };
        let angle = (Math.atan2(point.y - center.y, point.x - center.x) - Math.atan2(current.start.y - center.y, current.start.x - center.x)) * 180 / Math.PI;

        if (isGridSnappingEnabled()) {
            angle = Math.round(angle / 90) * 90;
        } else if (event.shiftKey) {
            angle = Math.round(angle / 15) * 15;
        }

        const transformed = new Set(current.shapes
            .filter(function (shape) {
                return !shape.locked;
            })
            .map(function (shape) {
                return shape.id;
            }));
        const updates = new Map(current.shapes
            .filter(function (shape) {
                return !shape.locked;
            })
            .map(function (shape) {
                const nextCenter = getRotatedPoint({
                    x: shape.x + shape.width / 2,
                    y: shape.y + shape.height / 2,
                }, center, angle);

                return [
                    shape.id,
                    createShapeCopy(shape, {
                        x: nextCenter.x - shape.width / 2,
                        y: nextCenter.y - shape.height / 2,
                        rotation: getNormalizedRotation(shape.rotation + angle),
                        bindings: getTransformBindings(shape, transformed),
                    }),
                ] as const;
            }));

        if (isGridSnappingEnabled()) {
            current.gridFailure = Array
                .from(updates.values())
                .some(function (shape) {
                    return !hasGridGeometry(shape);
                });
            if (current.gridFailure) return;
        }

        applyDocument(shapes.map(function (shape) {
            return updates.get(shape.id) ?? shape;
        }), documentBackground, false);
    }

    // endregion

    // region --- Pointer Gestures -------------------------------------------------------------------------------------
    function resetInteraction(): boolean {
        if (!isMutable() || (!gesture && !lineDraft && !arrowDraft && !vertexEditingId && !labelEditing)) {
            return false;
        }

        if (labelEditing) resetLabelEditing(false);

        applyGestureCancellation();
        notify();

        return true;
    }

    function exitTool() {
        applyGestureCancellation();

        if (editingId) resetTextEditing();
        if (labelEditing) resetLabelEditing(false);

        if (keyboardTransaction && transaction) {
            resetTransaction();
        }

        if (!isMutable()) return;

        toolRevision++;
        configValues.tools.activeTool = getAvailableTool("select", configValues);
        spacePressed = false;
        hoveredId = null;

        notify();
    }

    function getViewportPoint(event: Pick<MouseEvent, "clientX" | "clientY">): CanvasPoint {
        const rect = canvas.getBoundingClientRect();

        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
        };
    }

    function getPressure(event: PointerEvent): number {
        return event.pointerType === "pen" && Number.isFinite(event.pressure) && event.pressure > 0 ? Math.min(1, event.pressure) : 0.5;
    }

    function registerPointerCapture(id: number) {
        try {
            canvas.setPointerCapture?.(id);
            capturedPointers.add(id);
        } catch { /* Owning-document listeners also track pointers without capture support. */
        }
    }

    function clearPointerCapture(id: number) {
        if (!capturedPointers.delete(id)) return;

        try {
            canvas.releasePointerCapture?.(id);
        } catch { /* Native pointer cancellation may already have released capture. */
        }
    }

    function applyGestureCancellation(releasePointers = true) {
        clearStrokePaintCache();

        const current = gesture;

        gesture = null;

        if (current || vertexEditingId) {
            if (transaction) {
                const before = transaction;

                transaction = null;

                applySnapshot(before);
            } else if (current?.mode === "selecting") {
                selectedIds = current.selectedIds.slice();
            } else if (current?.mode === "pinching") {
                configValues.viewport.camera = {
                    zoom: current.camera.zoom,
                    x: current.camera.x,
                    y: current.camera.y,
                };
            }
        }

        vertexEditingId = null;
        selectedVertexIndex = null;
        lineDraft = null;
        arrowDraft = null;
        marquee = null;
        snapLines = [];

        if (releasePointers) {
            pointers.clear();

            for (const id of Array.from(capturedPointers)) {
                clearPointerCapture(id);
            }
        }
    }

    function getHandlePosition(handle: CanvasHandle, start: string, end: string, first: number, last: number, center: number): number {
        if (handle.includes(start)) return first;

        return handle.includes(end) ? last : center;
    }

    function getHandleCursor(handle: CanvasHandle, rotation: number): string {
        if (handle === "start" || handle === "end" || handle === "rotate") {
            return "crosshair";
        }

        let angle = rotation;

        if (handle === "n" || handle === "s") {
            angle += 90;
        } else if (handle === "nw" || handle === "se") {
            angle += 45;
        } else if (handle !== "e" && handle !== "w") {
            angle += 135;
        }

        const direction = (Math.round(angle / 45) % 4 + 4) % 4;

        return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][direction];
    }

    function applyCursor() {
        if (destroyed || !canvas.style) return;

        if (gesture?.mode === "panning" || gesture?.mode === "pinching") {
            canvas.style.cursor = "grabbing";
        } else if ((spacePressed || configValues.tools.activeTool === "hand") && configValues.viewport.pan.enabled && configValues.viewport.pan.dragPan.enabled) {
            canvas.style.cursor = "grab";
        } else if (gesture?.mode === "dragging") {
            canvas.style.cursor = "move";
        } else if (gesture?.mode === "rotating" || gesture?.mode === "vertex-dragging" || vertexEditingId) {
            canvas.style.cursor = "crosshair";
        } else if (gesture?.mode === "resizing") {
            canvas.style.cursor = getHandleCursor(gesture.handle!, gesture.shapes.length === 1 ? gesture.shapes[0].rotation : 0);
        } else if (configValues.tools.activeTool === "text") {
            canvas.style.cursor = "text";
        } else if (configValues.tools.activeTool === "select") {
            const point = cursorPoint ? getCanvasPointFromViewport(cursorPoint.x, cursorPoint.y) : null;
            const handle = point && !getShapeLabelIconAtPoint(point) && !getLabelTextAtPoint(point) ? getHandleAtPoint(point) : null;

            if (handle) {
                canvas.style.cursor = getHandleCursor(handle, getSelectionFrame()!.rotation);
            } else if (hoveredId) {
                canvas.style.cursor = configValues.readOnly || shapesById.get(hoveredId)?.locked ? "pointer" : "move";
            } else {
                canvas.style.cursor = "default";
            }
        } else {
            canvas.style.cursor = configValues.tools.activeTool === null || configValues.tools.activeTool === "hand" ? "default" : "crosshair";
        }
    }

    function isSelectionModifierPressed(event: PointerEvent): boolean {
        return event.shiftKey || event.ctrlKey || event.metaKey;
    }

    function createGesture(mode: CanvasInteraction, event: PointerEvent, point: CanvasPoint): CanvasGesture {
        return {
            mode: mode,
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            start: {
                x: point.x,
                y: point.y,
            },
            last: {
                x: point.x,
                y: point.y,
            },
            origin: getViewportPoint(event),
            camera: {
                zoom: configValues.viewport.camera.zoom,
                x: configValues.viewport.camera.x,
                y: configValues.viewport.camera.y,
            },
            shapes: getSelectionShapes(),
            selectedIds: selectedIds.slice(),
            bounds: getSelectionBounds(),
            handle: null,
            shapeId: null,
            additive: isSelectionModifierPressed(event),
            moved: false,
            pinchDistance: 0,
            vertexIndex: null,
            gridFailure: false,
        };
    }

    function handlePointerDown(event: PointerEvent) {
        const previousLabelIconId = labelIconClickId;

        labelIconClickId = null;
        labelIconDoubleClickId = null;

        if (!isMutable() || event.defaultPrevented || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
            return;
        }

        if (event.button !== 0 && event.button !== 1 && !(event.pointerType === "pen" && event.button === 5)) {
            return;
        }

        if (labelEditing) resetLabelEditing(false);

        if (editingId) {
            applyTextChanges();
        }

        if (!isMutable() || editingId || labelEditing) {
            return;
        }

        if ((gesture?.pointerType === "pen" && event.pointerType === "touch") || (gesture?.mode === "pinching" && pointers.size >= 2)) {
            return;
        }

        if (keyboardTransaction) {
            keyboardTransaction = false;

            applyHistoryCommit();
        }

        if (transaction && !gesture && !vertexEditingId) {
            return;
        }

        const viewportPoint = getViewportPoint(event);

        cursorPoint = viewportPoint;
        const point = getCanvasPointFromViewport(viewportPoint.x, viewportPoint.y);

        pointers.set(event.pointerId, viewportPoint);
        registerPointerCapture(event.pointerId);
        canvas.focus?.({
            preventScroll: true,
        });

        if (!isMutable()) return;

        if (event.pointerType === "touch" && pointers.size >= 2) {
            if (!configValues.viewport.zoom.enabled || !configValues.viewport.zoom.pinch.enabled) {
                pointers.delete(event.pointerId);
                clearPointerCapture(event.pointerId);

                return;
            }

            applyGestureCancellation(false);

            const [a, b] = Array.from(pointers.values());
            const midpoint = {
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
            };

            gesture = createGesture("pinching", event, getCanvasPointFromViewport(midpoint.x, midpoint.y));
            gesture.origin = midpoint;
            gesture.pinchDistance = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));

            event.preventDefault();
            notify();

            return;
        }

        if (gesture) {
            pointers.delete(event.pointerId);
            clearPointerCapture(event.pointerId);

            return;
        }

        if (configValues.viewport.pan.enabled && configValues.viewport.pan.dragPan.enabled && (configValues.tools.activeTool === "hand" || spacePressed || event.button === 1)) {
            if (vertexEditingId) applyVertexChanges();

            if (!isMutable() || !pointers.has(event.pointerId)) {
                return;
            }

            event.preventDefault();

            gesture = createGesture("panning", event, point);

            notify();

            return;
        }

        if (configValues.tools.activeTool === null || configValues.tools.activeTool === "hand" || spacePressed || event.button === 1 || (event.button === 5 && !configValues.tools.eraser.enabled)) {
            if (event.pointerType !== "touch" || (!configValues.viewport.zoom.enabled || !configValues.viewport.zoom.pinch.enabled)) {
                pointers.delete(event.pointerId);
                clearPointerCapture(event.pointerId);
            }

            return;
        }

        event.preventDefault();

        if (!isDocumentPoint(point)) {
            pointers.delete(event.pointerId);
            clearPointerCapture(event.pointerId);
            reportError("geometry-limit", "The pointer is outside the canvas document limits.");

            return;
        }

        if (event.button === 5 && (lineDraft || arrowDraft || vertexEditingId)) {
            applyGestureCancellation(false);
        }

        const labelIcon = configValues.tools.activeTool === "select" && event.button === 0 ? getShapeLabelIconAtPoint(point) : null;
        const labelText = configValues.tools.activeTool === "select" && event.button === 0 && !labelIcon ? getLabelTextAtPoint(point) : null;

        if (!isMutable()) return;

        if (labelIcon) {
            labelIconClickId = labelIcon.id;

            if (previousLabelIconId === labelIcon.id) {
                labelIconDoubleClickId = labelIcon.id;
            }
        }

        if ((labelIcon || labelText) && vertexEditingId) {
            applyVertexChanges();

            if (!isMutable() || !pointers.has(event.pointerId)) {
                return;
            }
        }

        if (vertexEditingId) {
            const shape = shapesById.get(vertexEditingId)!;
            const index = getVertexAtPoint(shape, point);

            if (index !== null) {
                selectedVertexIndex = index;
                gesture = createGesture("vertex-dragging", event, point);
                gesture.shapeId = shape.id;
                gesture.shapes = [shape];
                gesture.vertexIndex = index;

                notify();

                return;
            }

            if (getPolygonEdgeAtPoint(shape, point) !== null) {
                selectedVertexIndex = null;

                pointers.delete(event.pointerId);
                clearPointerCapture(event.pointerId);
                notify();

                return;
            }

            applyVertexChanges();

            if (!isMutable() || !pointers.has(event.pointerId)) {
                return;
            }
        }

        if (configValues.tools.activeTool === "arrow" && !configValues.readOnly && event.button !== 5) {
            addArrowDraftPoint(point, event);
            notify();

            return;
        }

        if (configValues.tools.activeTool === "line" && !configValues.readOnly && event.button !== 5) {
            addLineDraftPoint(point);
            notify();

            return;
        }

        if ((configValues.tools.activeTool === "select" && event.button !== 5) || configValues.readOnly) {
            const handle = labelIcon || labelText ? null : getHandleAtPoint(point);

            if (handle) {
                transaction = getSnapshot();
                gesture = createGesture(handle === "rotate" ? "rotating" : "resizing", event, point);
                gesture.handle = handle;
                gesture.bounds = getSelectionFrame()!.bounds;

                notify();

                return;
            }

            const hit = labelIcon?.id ?? getShapeAtPoint(point.x, point.y);

            if (!isMutable()) return;

            const previous = selectedIds.slice();
            const additive = isSelectionModifierPressed(event);

            if (hit) {
                if (additive && selectedIds.includes(hit)) {
                    selectedIds = selectedIds.filter(function (id) {
                        return id !== hit;
                    });

                    pointers.delete(event.pointerId);
                    clearPointerCapture(event.pointerId);
                    notify();

                    return;
                }

                if (!selectedIds.includes(hit)) {
                    selectedIds = getNormalizedSelection(additive ? selectedIds.concat(hit) : [hit]);
                }

                if (labelIcon || configValues.readOnly || shapesById.get(hit)?.locked) {
                    if (event.pointerType !== "touch" || (!configValues.viewport.zoom.enabled || !configValues.viewport.zoom.pinch.enabled)) {
                        pointers.delete(event.pointerId);
                        clearPointerCapture(event.pointerId);
                    }

                    notify();

                    return;
                }

                transaction = getSnapshot();
                gesture = createGesture("dragging", event, point);
            } else {
                gesture = createGesture("selecting", event, point);
                gesture.selectedIds = previous;

                if (!additive) {
                    selectedIds = [];
                }

                marquee = {
                    x: point.x,
                    y: point.y,
                    width: 0,
                    height: 0,
                };
            }

            notify();

            return;
        }

        transaction = getSnapshot();

        if (configValues.tools.activeTool === "eraser" || event.button === 5) {
            gesture = createGesture("erasing", event, point);

            applyEraser(point, point);
            notify();

            return;
        }

        if (shapes.length >= configValues.limits.maxShapes) {
            transaction = null;

            pointers.delete(event.pointerId);
            clearPointerCapture(event.pointerId);
            reportError("shape-limit", "The canvas has reached its shape limit.");

            return;
        }

        const type = configValues.tools.activeTool;
        const start = getSnappedPoint(point);

        if (!isDocumentPoint(start)) {
            transaction = null;

            pointers.delete(event.pointerId);
            clearPointerCapture(event.pointerId);
            reportError("geometry-limit", "The snapped pointer is outside the canvas document limits.");

            return;
        }

        const input: CanvasShapeConfig = {
            type: type as CanvasShape["type"],
            x: start.x,
            y: start.y,
        };

        if (type === "draw") {
            input.width = 0.01;
            input.height = 0.01;
            input.strokeSmoothing = !isGridSnappingEnabled();
            input.points = [
                {
                    x: 0,
                    y: 0,
                    pressure: getPressure(event),
                },
            ];
        }

        if (!["draw", "text", "note"].includes(type)) {
            input.width = 0.01;
            input.height = 0.01;
        }

        const shape = parseShape(input);

        if (!isMutable()) return;

        selectedIds = [];
        gesture = createGesture(type === "draw" ? "drawing" : "creating", event, start);
        gesture.shapeId = shape.id;

        if (type === "draw" && isGridSnappingEnabled()) {
            gesture.drawGridSize = configValues.grid.size;
        }

        gesture.shapes = [shape];
        const current = gesture;

        if (!applyDocument(shapes.concat(shape), documentBackground, false) && gesture === current) {
            applyGestureCancellation();
        }

        notify();
    }

    function handlePointerMove(event: PointerEvent) {
        if (!isMutable() || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
            return;
        }

        const viewportPoint = getViewportPoint(event);

        cursorPoint = event.target === canvas ? viewportPoint : null;

        if (pointers.has(event.pointerId)) {
            pointers.set(event.pointerId, viewportPoint);
        }

        if (!gesture) {
            if (arrowDraft && event.target === canvas) {
                const next = getArrowDraftShape(getCanvasPointFromViewport(viewportPoint.x, viewportPoint.y), event);

                if (next && !isEqual(next, arrowDraft)) {
                    arrowDraft = next;

                    notify();
                }

                return;
            }

            if (lineDraft && event.target === canvas) {
                const point = getLineInputPoint(getCanvasPointFromViewport(viewportPoint.x, viewportPoint.y));

                if (isDocumentPoint(point) && !isEqual(point, lineDraft.preview)) {
                    lineDraft.preview = point;

                    notify();
                }

                return;
            }

            if (event.target !== canvas || configValues.tools.activeTool !== "select") {
                return;
            }

            const point = getCanvasPointFromViewport(viewportPoint.x, viewportPoint.y);

            if (!isDocumentPoint(point)) return;

            const next = getShapeAtPoint(point.x, point.y);

            if (!isMutable()) return;

            if (next !== hoveredId) {
                hoveredId = next;

                notify();
            } else {
                applyCursor();
            }

            return;
        }

        const current = gesture;

        if (current.mode === "pinching") {
            if (!pointers.has(event.pointerId) || pointers.size < 2) {
                return;
            }

            const [a, b] = Array.from(pointers.values());
            const zoom = Math.max(configValues.viewport.zoom.min, Math.min(configValues.viewport.zoom.max, current.camera.zoom * Math.hypot(b.x - a.x, b.y - a.y) / current.pinchDistance));
            const midpoint = configValues.viewport.pan.enabled
                ? {
                        x: (a.x + b.x) / 2,
                        y: (a.y + b.y) / 2,
                    }
                : current.origin;

            const pan = getClampedPan(midpoint.x - current.start.x * zoom, midpoint.y - current.start.y * zoom);

            configValues.viewport.camera = {
                x: pan.x,
                y: pan.y,
                zoom: zoom,
            };

            event.preventDefault();
            notify();

            return;
        }

        if (current.pointerId !== event.pointerId) return;

        event.preventDefault();

        if (current.mode === "panning") {
            const pan = getClampedPan(current.camera.x + viewportPoint.x - current.origin.x, current.camera.y + viewportPoint.y - current.origin.y);

            configValues.viewport.camera = {
                zoom: current.camera.zoom,
                x: pan.x,
                y: pan.y,
            };

            notify();

            return;
        }

        const point = getCanvasPointFromViewport(viewportPoint.x, viewportPoint.y);

        if (!isDocumentPoint(point)) return;

        current.gridFailure = false;
        current.moved ||= Math.hypot(viewportPoint.x - current.origin.x, viewportPoint.y - current.origin.y) >= 2;

        if (current.mode === "drawing") {
            const coalesced = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [];

            applyDrawPoints([...coalesced, event]);
        }

        if (current.mode === "creating" && current.moved) {
            applyCreation(point, event);
        }

        if (current.mode === "dragging" && current.moved) {
            applyDrag(point, event);
        }

        if (current.mode === "resizing" && current.moved) {
            applyResize(point, event);
        }

        if (current.mode === "rotating" && current.moved) {
            applyRotation(point, event);
        }

        if (current.mode === "vertex-dragging" && current.moved) {
            applyVertexMovement(point);
        }

        if (current.mode === "erasing") {
            applyEraser(current.last, point);
        }

        if (current.mode === "selecting") {
            const bounds = getPointBounds([current.start, point]);

            if (bounds.width > 1e12 || bounds.height > 1e12) {
                return;
            }

            marquee = bounds;
            selectedIds = getNormalizedSelection((current.additive ? current.selectedIds : []).concat(getShapesInBounds(marquee)));
        }

        if (!isMutable() || gesture !== current) return;

        current.last = point;

        notify();
    }

    function handlePointerUp(event: PointerEvent) {
        if (!isMutable() || !pointers.has(event.pointerId)) {
            return;
        }

        const current = gesture;

        if (current && current.pointerId === event.pointerId && current.mode !== "pinching") {
            handlePointerMove(event);
        }

        if (!isMutable() || gesture !== current) return;

        pointers.delete(event.pointerId);

        if (current?.mode === "pinching") {
            gesture = null;

            clearPointerCapture(event.pointerId);

            if (configValues.viewport.pan.enabled && configValues.viewport.pan.dragPan.enabled && pointers.size === 1) {
                const [id, point] = Array.from(pointers)[0];

                gesture = createGesture("panning", event, getCanvasPointFromViewport(point.x, point.y));
                gesture.pointerId = id;
                gesture.origin = point;
            }

            notify();

            return;
        }

        if (!current || current.pointerId !== event.pointerId) {
            clearPointerCapture(event.pointerId);

            return;
        }

        clearStrokePaintCache();

        gesture = null;

        clearPointerCapture(event.pointerId);

        marquee = null;
        snapLines = [];
        let shape = current.shapeId ? shapesById.get(current.shapeId) ?? null : null;

        if (!shape && current.shapeId && current.mode === "creating") {
            shape = current.shapes[0];
        }

        if (current.mode === "vertex-dragging") {
            const overlapFailure = applyOverlapPreview();

            notify();

            if (overlapFailure) {
                reportOverlapFailure(overlapFailure);
            }

            return;
        }

        if (shape && current.mode === "creating") {
            if (!current.moved && !["text", "note"].includes(shape.type)) {
                if (isCreationConstrained(event)) {
                    applyCreation({
                        x: current.start.x + 120,
                        y: current.start.y + 80,
                    }, event, current);
                } else {
                    const size = getSnappedPoint({
                        x: 120,
                        y: 80,
                    });
                    const next = getGridSnappedShape(parseUpdate(shape, {
                        width: Math.max(isGridSnappingEnabled() ? configValues.grid.size : 0.01, size.x),
                        height: Math.max(isGridSnappingEnabled() ? configValues.grid.size : 0.01, size.y),
                    }));

                    if (!next) {
                        resetTransaction();

                        return;
                    }

                    const entries = shapesById.has(next.id)
                        ? shapes.map(function (old) {
                                if (old.id === next.id) {
                                    return next;
                                }

                                return old;
                            })
                        : shapes.concat(next);

                    applyDocument(entries, documentBackground, false, undefined, true);
                }
            }

            if (!isMutable()) return;

            if (shape.type === "text" || shape.type === "note") {
                if (applyTextEditing(shape.id, true)) {
                    notify();

                    return;
                }
            }
        }

        if (transaction) {
            applyHistoryCommit();
        }

        notify();

        if (current.gridFailure) {
            reportError("grid-constraint", "This transform cannot keep the shape on the grid without changing its geometry. Disable snapping to transform freely.");
        }
    }

    function handlePointerCancel(event: PointerEvent) {
        if (!isMutable() || !pointers.has(event.pointerId)) {
            return;
        }

        if (gesture || lineDraft || arrowDraft || vertexEditingId) {
            resetInteraction();
        } else {
            pointers.delete(event.pointerId);
            clearPointerCapture(event.pointerId);
        }
    }

    function handleWheel(event: WheelEvent) {
        if (!isMutable() || event.defaultPrevented || !Number.isFinite(event.deltaX) || !Number.isFinite(event.deltaY) || gesture) {
            return;
        }

        if (configValues.viewport.wheel.mode === "none") {
            return;
        }

        const pinching = event.ctrlKey || event.metaKey;
        const zooming = pinching || configValues.viewport.wheel.mode === "zoom";

        if ((zooming && (!configValues.viewport.zoom.enabled || (pinching && !configValues.viewport.zoom.pinch.enabled))) || (!zooming && !configValues.viewport.pan.enabled)) {
            return;
        }

        event.preventDefault();

        let unit;

        if (event.deltaMode === 1) {
            unit = 16;
        } else if (event.deltaMode === 2) {
            unit = viewport.height;
        } else {
            unit = 1;
        }

        if (zooming) {
            const point = getViewportPoint(event);

            zoomToPoint(Math.max(1e-06, Math.min(1e6, configValues.viewport.camera.zoom * Math.exp(-Math.max(-1000, Math.min(1000, event.deltaY * unit)) * 0.002))), point.x, point.y);
        } else {
            const x = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
            const y = event.shiftKey && !event.deltaX ? 0 : event.deltaY;

            setCamera(getClampedPan(configValues.viewport.camera.x - x * unit, configValues.viewport.camera.y - y * unit));
        }
    }

    function handleDoubleClick(event: MouseEvent) {
        const iconId = labelIconDoubleClickId;

        labelIconClickId = null;
        labelIconDoubleClickId = null;

        if (!isMutable() || gesture || event.defaultPrevented || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
            return;
        }

        if (configValues.tools.activeTool !== "select") {
            return;
        }

        const point = getCanvasPointFromClient(event.clientX, event.clientY);

        if (!isDocumentPoint(point)) return;

        const labelIcon = event.button === 0 && !spacePressed ? getShapeLabelIconAtPoint(point) : null;

        if (!isMutable()) return;

        if (labelIcon) {
            event.preventDefault();

            if (labelIcon.id !== iconId || !configValues.shapes.lock.enabled) {
                return;
            }

            if (configValues.events.onLockDoubleClick) {
                callConsumer(configValues.events.onLockDoubleClick, labelIcon.id);

                return;
            }

            if (configValues.readOnly) return;
            if (vertexEditingId) applyVertexChanges();

            if (!isMutable() || configValues.readOnly || configValues.tools.activeTool !== "select") {
                return;
            }

            const shape = shapesById.get(labelIcon.id);

            if (shape) {
                setShape(shape.id, {
                    locked: !shape.locked,
                });
            }

            return;
        }

        const labelText = event.button === 0 && !spacePressed ? getLabelTextAtPoint(point) : null;

        if (!isMutable()) return;

        if (labelText) {
            event.preventDefault();

            const callback = labelText.groupId ? configValues.events.onGroupLabelDoubleClick : configValues.events.onLabelDoubleClick;

            if (callback) {
                callConsumer(callback, labelText.groupId ?? labelText.shapeId);
            } else {
                startLabelEditing(labelText);
            }

            return;
        }

        let id = getShapeAtPoint(point.x, point.y);

        if (!isMutable()) return;

        if (!id && vertexEditingId) {
            const editingShape = shapesById.get(vertexEditingId);

            if (editingShape && (getVertexAtPoint(editingShape, point) !== null || getPolygonEdgeAtPoint(editingShape, point) !== null)) {
                id = editingShape.id;
            }
        }

        if (!id) return;

        const shape = shapesById.get(id);

        if (!shape) return;

        if (shape.type === "polygon") {
            const vertex = getVertexAtPoint(shape, point);
            const edge = getPolygonEdgeAtPoint(shape, point);

            if (vertex === null && edge === null) {
                if (isPointInPolygon(getLocalPoint(shape, point), shape.points)) {
                    event.preventDefault();

                    if (configValues.events.onShapeDoubleClick) {
                        callConsumer(configValues.events.onShapeDoubleClick, id);
                    }
                }

                return;
            }

            if (configValues.readOnly || shape.locked || (vertexEditingId && vertexEditingId !== id)) {
                return;
            }

            if (!vertexEditingId && !startVertexEditing(id)) {
                return;
            }

            if (!isMutable() || !vertexEditingId) return;

            event.preventDefault();

            if (vertex !== null) {
                selectedVertexIndex = vertex;

                notify();

                return;
            }

            if (edge !== null) {
                const vertex = getGridEdgePoint(shape, edge, point);

                if (vertex) {
                    addPolygonVertex(id, edge, vertex);
                } else {
                    reportError("grid-constraint", "This edge has no interior grid point for another vertex. Disable snapping to place a vertex between grid points.");
                }
            }

            return;
        }

        if (shape.type === "ellipse") {
            const local = getLocalPoint(shape, point);

            if (Math.hypot((local.x - shape.width / 2) / (shape.width / 2), (local.y - shape.height / 2) / (shape.height / 2)) < 1) {
                event.preventDefault();

                if (configValues.events.onShapeDoubleClick) {
                    callConsumer(configValues.events.onShapeDoubleClick, id);
                }
            }

            return;
        }

        if (!configValues.readOnly && ["text", "note"].includes(shape.type)) {
            if (startTextEditing(id)) {
                event.preventDefault();
            }
        }
    }

    // endregion

    // region --- Label Editing ----------------------------------------------------------------------------------------
    function createLabelEditor() {
        if (destroyed || !ownerDocument.body || typeof ownerDocument.createElement !== "function") {
            return;
        }

        labelEditor = ownerDocument.createElement("input");
        labelEditor.type = "text";
        labelEditor.maxLength = configValues.limits.maxTextLength;
        labelEditor.spellcheck = true;

        Object.assign(labelEditor.style, {
            display: "none",
            position: "fixed",
            margin: "0",
            padding: "0",
            border: "0",
            borderRadius: "0",
            outline: "1px solid #2563eb",
            background: "transparent",
            boxSizing: "border-box",
            zIndex: "2147483646",
        });
        ownerDocument.body.appendChild(labelEditor);
    }

    function startLabelEditing(editing: CanvasLabelEditing): boolean {
        if (!isMutable() || configValues.readOnly || gesture || transaction || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        const shape = shapesById.get(editing.shapeId);

        if (!shape || shape.locked || !shape.visible) {
            return false;
        }

        if (!labelEditor) {
            reportError("label-editing-unavailable", "Label editing requires a document body.");

            return false;
        }

        labelEditing = editing;
        labelEditor.value = editing.value;

        labelEditor.setAttribute("aria-label", editing.groupId ? "Edit canvas group label" : "Edit canvas shape label");
        labelEditor.removeAttribute("aria-invalid");

        labelEditor.style.display = "block";
        annotationDraftRevision++;

        syncLabelEditor();

        if (destroyed || !labelEditor || !labelEditing) {
            return false;
        }

        labelEditor.focus({
            preventScroll: true,
        });

        if (destroyed || !labelEditor || !labelEditing) {
            return false;
        }

        labelEditor.select();
        notify();

        return true;
    }

    function syncLabelEditor() {
        if (destroyed || !labelEditing || !labelEditor) {
            return;
        }

        const shape = shapesById.get(labelEditing.shapeId);
        const enabled = labelEditing.groupId ? configValues.shapes.groupLabel.enabled : configValues.shapes.label.enabled;

        if (!shape || !shape.visible || shape.opacity <= 0 || shape.locked || configValues.readOnly || !enabled || (labelEditing.groupId && shape.groupId !== labelEditing.groupId)) {
            resetLabelEditing(false);

            return;
        }

        const label = getShapeLabelLayout(shape);

        if (!label || (labelEditing.groupId ? !label.groupText : !label.text)) {
            resetLabelEditing(false);

            return;
        }

        const bounds = getLabelTextBounds(label, labelEditing.groupId !== null);
        const text = labelEditing.groupId ? configValues.shapes.groupLabel.text : configValues.shapes.label.text;
        const rect = canvas.getBoundingClientRect();
        const zoom = configValues.viewport.camera.zoom;

        Object.assign(labelEditor.style, {
            left: `${rect.left + configValues.viewport.camera.x + bounds.x * zoom}px`,
            top: `${rect.top + configValues.viewport.camera.y + bounds.y * zoom}px`,
            width: `${Math.max(24, bounds.width * zoom + 2)}px`,
            height: `${bounds.height * zoom}px`,
            font: getAnnotationFont(text),
            lineHeight: `${bounds.height * zoom}px`,
            color: resolveColor(text.color),
            opacity: String(shape.opacity),
            clipPath: getTextEditorClip(createShapeCopy(shape, {
                x: bounds.x,
                y: bounds.y,
                width: bounds.width,
                height: bounds.height,
                rotation: 0,
            }), rect),
        });
    }

    function handleLabelInput() {
        if (!isMutable() || !labelEditing || !labelEditor || configValues.readOnly) {
            return;
        }

        labelEditing.value = labelEditor.value.slice(0, configValues.limits.maxTextLength);

        labelEditor.setAttribute("aria-invalid", String(!labelEditing.value.trim()));

        annotationDraftRevision++;

        syncLabelEditor();
        startRender();
    }

    function resetLabelEditing(restoreFocus: boolean): boolean {
        if (!labelEditing) return false;

        labelEditing = null;

        if (labelEditor) {
            labelEditor.style.display = "none";
            labelEditor.value = "";
        }

        annotationDraftRevision++;

        if (restoreFocus) {
            canvas.focus?.({
                preventScroll: true,
            });
        }

        notify();

        return true;
    }

    function handleLabelKeyDown(event: KeyboardEvent) {
        if (!isMutable() || !labelEditing || !labelEditor || event.isComposing) {
            return;
        }

        if (event.key !== "Enter" && event.key !== "Escape") {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (event.key === "Escape") {
            resetLabelEditing(true);

            return;
        }

        const editing = labelEditing;
        const value = labelEditor.value;

        if (configValues.readOnly || !value.trim() || value.length > configValues.limits.maxTextLength) {
            labelEditor.setAttribute("aria-invalid", "true");

            return;
        }

        labelEditing = null;
        labelEditor.style.display = "none";
        labelEditor.value = "";
        annotationDraftRevision++;

        if (editing.groupId) {
            setGroupLabel(editing.groupId, value);
        } else {
            setShape(editing.shapeId, {
                label: value,
            });
        }

        if (destroyed) return;

        canvas.focus?.({
            preventScroll: true,
        });
        notify();
    }

    // endregion

    // region --- Text Editing -----------------------------------------------------------------------------------------
    function startTextEditing(id: string): boolean {
        if (!isMutable() || configValues.tools.activeTool === null || configValues.readOnly || gesture || transaction || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        const shape = shapesById.get(id);

        if (!shape || shape.locked || !shape.visible || !["text", "note"].includes(shape.type)) {
            return false;
        }

        transaction = getSnapshot();

        if (!applyTextEditing(id, true)) {
            transaction = null;
            return false;
        }

        notify();

        return true;
    }

    function applyTextChanges(): boolean {
        return applyTextCommit(true);
    }

    function resetTextEditing(): boolean {
        if (!isMutable() || !editingId) return false;

        editingId = null;

        if (textEditor) {
            textEditor.style.display = "none";
        }

        if (textEditingOwnsTransaction && transaction) {
            const before = transaction;

            transaction = null;

            applySnapshot(before);
        }

        textEditingOwnsTransaction = false;

        canvas.focus?.({
            preventScroll: true,
        });
        notify();

        return true;
    }

    function createTextEditor() {
        if (destroyed || !ownerDocument.body || typeof ownerDocument.createElement !== "function") {
            return;
        }

        textEditor = ownerDocument.createElement("textarea");

        textEditor.setAttribute("aria-label", "Edit canvas text");

        textEditor.maxLength = configValues.limits.maxTextLength;
        textEditor.spellcheck = true;

        Object.assign(textEditor.style, {
            display: "none",
            margin: "0",
            border: "0",
            outline: "1px solid #2563eb",
            background: "transparent",
            resize: "none",
            boxSizing: "border-box",
            overflow: "hidden",
            whiteSpace: "pre-wrap",
            overflowWrap: "break-word",
            zIndex: "2147483646",
        });
        ownerDocument.body.appendChild(textEditor);
    }

    function getTextLines(target: CanvasRenderingContext2D, shape: CanvasShape): string[] {
        const padding = shape.type === "note" ? 12 : 0;
        const width = Math.max(1, shape.width - padding * 2);
        const lines: string[] = [];

        for (const paragraph of shape.text
            .replace(/\r\n?/g, "\n")
            .split("\n")) {
            let line = "";

            for (const word of paragraph.split(/(\s+)/)) {
                if (line && target.measureText(line + word).width > width) {
                    lines.push(line.trimEnd());

                    line = "";
                }

                if (target.measureText(word).width <= width) {
                    line += word;
                    continue;
                }

                for (const character of word) {
                    if (line && target.measureText(line + character).width > width) {
                        lines.push(line);

                        line = "";
                    }

                    line += character;
                }
            }

            lines.push(line);
        }

        return lines;
    }

    function getTextHeight(shape: CanvasShape): number {
        context!.save();

        try {
            context!.font = `${shape.style.fontWeight} ${shape.style.fontSize}px ${shape.style.fontFamily}`;
            return Math.min(1e9, getTextLines(context!, shape).length * shape.style.fontSize * shape.style.lineHeight + (shape.type === "note" ? 24 : 0));
        } finally {
            context!.restore();
        }
    }

    function applyTextEditing(id: string, ownsTransaction: boolean): boolean {
        if (configValues.readOnly) return false;

        const shape = shapesById.get(id);

        if (!shape || shape.locked || !shape.visible || !["text", "note"].includes(shape.type)) {
            return false;
        }

        if (!textEditor) {
            reportError("text-editing-unavailable", "Text editing requires a document body.");

            return false;
        }

        editingId = id;
        textEditingOwnsTransaction = ownsTransaction;
        selectedIds = [id];
        textEditor.value = shape.text;
        textEditor.style.display = "block";

        syncTextEditor();
        textEditor.focus({
            preventScroll: true,
        });

        if (destroyed || !textEditor) return false;

        textEditor.setSelectionRange(textEditor.value.length, textEditor.value.length);

        return !destroyed;
    }

    function syncTextEditor() {
        if (destroyed || !editingId || !textEditor) return;

        const shape = shapesById.get(editingId);

        if (!shape) return;

        const rect = canvas.getBoundingClientRect();

        Object.assign(textEditor.style, {
            position: "fixed",
            left: `${rect.left + configValues.viewport.camera.x + shape.x * configValues.viewport.camera.zoom}px`,
            top: `${rect.top + configValues.viewport.camera.y + shape.y * configValues.viewport.camera.zoom}px`,
            width: `${shape.width * configValues.viewport.camera.zoom}px`,
            height: `${shape.height * configValues.viewport.camera.zoom}px`,
            transform: `rotate(${shape.rotation}deg)`,
            transformOrigin: "center",
            fontFamily: shape.style.fontFamily,
            fontSize: `${shape.style.fontSize * configValues.viewport.camera.zoom}px`,
            fontWeight: shape.style.fontWeight,
            lineHeight: String(shape.style.lineHeight),
            textAlign: shape.style.textAlign,
            color: resolveColor(shape.style.textColor),
            opacity: String(shape.opacity),
            padding: shape.type === "note" ? `${12 * configValues.viewport.camera.zoom}px` : "0px",
            clipPath: getTextEditorClip(shape, rect),
        });
    }

    function getTextEditorClip(shape: CanvasShape, rect: DOMRect): string {
        let left = rect.left, top = rect.top, right = rect.left + rect.width, bottom = rect.top + rect.height;

        for (let parent = canvas.parentElement; parent && ownerWindow?.getComputedStyle; parent = parent.parentElement) {
            const style = ownerWindow.getComputedStyle(parent);
            const clipsX = ["hidden", "clip", "auto", "scroll"].includes(style.overflowX);
            const clipsY = ["hidden", "clip", "auto", "scroll"].includes(style.overflowY);

            if (!clipsX && !clipsY) continue;

            const bounds = parent.getBoundingClientRect();

            if (clipsX) {
                left = Math.max(left, bounds.left + parent.clientLeft);
                right = Math.min(right, bounds.left + parent.clientLeft + parent.clientWidth);
            }

            if (clipsY) {
                top = Math.max(top, bounds.top + parent.clientTop);
                bottom = Math.min(bottom, bounds.top + parent.clientTop + parent.clientHeight);
            }
        }

        if (right <= left || bottom <= top) {
            return "inset(100%)";
        }

        const bounds = {
            x: (left - rect.left - configValues.viewport.camera.x) / configValues.viewport.camera.zoom,
            y: (top - rect.top - configValues.viewport.camera.y) / configValues.viewport.camera.zoom,
            width: (right - left) / configValues.viewport.camera.zoom,
            height: (bottom - top) / configValues.viewport.camera.zoom,
        };

        // Clip in the editor's local coordinates so its CSS rotation cannot rotate the viewport clip.
        const points = getBoundsCorners(bounds).map(function (point) {
            return getLocalPoint(shape, point);
        });

        return `polygon(${points
            .map(function (point) {
                return `${point.x * configValues.viewport.camera.zoom}px ${point.y * configValues.viewport.camera.zoom}px`;
            })
            .join(", ")})`;
    }

    function handleTextInput() {
        if (!isMutable() || configValues.readOnly || !editingId || !textEditor) {
            return;
        }

        const shape = shapesById.get(editingId);

        if (!shape) return;

        const text = textEditor.value
            .slice(0, configValues.limits.maxTextLength)
            .replace(/\r\n?/g, "\n");
        const height = Math.max(shape.type === "note" ? shape.height : 0.01, getTextHeight(createShapeCopy(shape, {
            text: text,
        })));
        const next = createShapeCopy(shape, {
            text: text,
            height: height,
        });

        applyDocument(shapes.map(function (old) {
            return old.id === shape.id ? next : old;
        }));
    }

    function applyTextCommit(restoreFocus: boolean): boolean {
        if (!isMutable() || configValues.readOnly || !editingId) {
            return false;
        }

        handleTextInput();

        if (!isMutable() || !editingId) return false;

        const shape = shapesById.get(editingId);

        editingId = null;

        if (textEditor) {
            textEditor.style.display = "none";
        }

        if (shape?.type === "text" && !shape.text.trim()) {
            applyDocument(shapes.filter(function (old) {
                return old.id !== shape.id;
            }), documentBackground, false);
        }

        if (textEditingOwnsTransaction) {
            if (shape && transaction && !transaction.shapes.some(function (before) { return before.id === shape.id; })) {
                selectedIds = selectedIds.filter(function (id) { return id !== shape.id; });
            }

            applyHistoryCommit();
        }

        textEditingOwnsTransaction = false;

        if (restoreFocus) {
            canvas.focus?.({
                preventScroll: true,
            });
        }

        notify();

        return true;
    }

    function handleTextKeyDown(event: KeyboardEvent) {
        if (!isMutable() || !editingId || event.isComposing) {
            return;
        }

        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            exitTool();
        }

        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            event.stopPropagation();
            applyTextChanges();
        }
    }

    // endregion

    // region --- Keyboard Shortcuts -----------------------------------------------------------------------------------
    function listKeyboardShortcuts(): Array<{
        key: string
        description: string
    }> {
        if (configValues.readOnly) {
            return [
                {
                    key: "V / H",
                    description: "Select or pan",
                },
                {
                    key: "Shift/Ctrl/Cmd + click / drag",
                    description: "Toggle a shape or add a marquee selection",
                },
                {
                    key: "Ctrl/Cmd + A / C",
                    description: "Select all or copy",
                },
                {
                    key: "Space + drag / Middle drag",
                    description: "Pan the canvas",
                },
                {
                    key: "Ctrl/Cmd + wheel / Pinch",
                    description: "Zoom around the pointer",
                },
                {
                    key: "+ / - / 0 / 1 / 2",
                    description: "Zoom in, zoom out, reset, fit all, or fit selection",
                },
                {
                    key: "Escape",
                    description: "Cancel navigation and return to select",
                },
            ];
        }

        return [
            {
                key: "V / H / B / E",
                description: "Select, pan, draw, or erase",
            },
            {
                key: "Shift/Ctrl/Cmd + click / drag",
                description: "Toggle a shape or add a marquee selection",
            },
            {
                key: "R / O / D / A",
                description: "Rectangle, ellipse, diamond, or arrow",
            },
            {
                key: "T / N",
                description: "Text or sticky note",
            },
            {
                key: "L",
                description: "Draw connected lines or divide a polygon",
            },
            {
                key: "Click",
                description: "Start a line, then complete each connected segment; closed boundaries become polygons",
            },
            {
                key: "Ctrl/Cmd + Z / Backspace in Line",
                description: "Undo the last completed line action",
            },
            {
                key: "Double-click polygon / Enter",
                description: "Edit polygon vertices",
            },
            {
                key: "Double-click polygon edge",
                description: "Insert a vertex",
            },
            {
                key: "Delete / Backspace in vertex editing",
                description: "Remove the selected vertex",
            },
            {
                key: "Enter / Escape in vertex editing",
                description: "Commit or cancel all vertex changes",
            },
            {
                key: "Space + drag / Middle drag",
                description: "Pan the canvas",
            },
            {
                key: "Ctrl/Cmd + wheel / Pinch",
                description: "Zoom around the pointer",
            },
            {
                key: "+ / - / 0 / 1 / 2",
                description: "Zoom in, zoom out, reset, fit all, or fit selection",
            },
            {
                key: "Ctrl/Cmd + A / D / G",
                description: "Select all, duplicate, or group",
            },
            {
                key: "Ctrl/Cmd + Shift + G",
                description: "Ungroup",
            },
            {
                key: "Ctrl/Cmd + C / X / V",
                description: "Copy, cut, or paste canvas shapes",
            },
            {
                key: "Ctrl/Cmd + Z / Shift + Z / Y",
                description: "Undo or redo",
            },
            {
                key: "Arrow / Shift + Arrow",
                description: "Move selection by 1 or 10 document units",
            },
            {
                key: "[ / ]",
                description: "Move backward or forward",
            },
            {
                key: "Shift + [ / ]",
                description: "Send to back or bring to front",
            },
            {
                key: "Delete / Backspace",
                description: "Delete selection",
            },
            {
                key: "Shift + drag",
                description: "Constrain drawing, movement, resize, or rotation",
            },
            {
                key: "Ctrl/Cmd + preset drawing",
                description: "Draw a square, circle, regular diamond, or equilateral triangle (approximated when snapping to the grid)",
            },
            {
                key: "Ctrl/Cmd + resize",
                description: "Preserve the shape or selection proportions (subject to grid snapping)",
            },
            {
                key: "Alt + resize",
                description: "Resize around the center",
            },
            {
                key: "Enter / Ctrl/Cmd + Enter",
                description: "Edit text or finish text editing",
            },
            {
                key: "Escape",
                description: "Cancel the active edit and return to select",
            },
        ];
    }

    function shouldIgnoreKeyboardShortcut(event: KeyboardEvent): boolean {
        if (event.defaultPrevented || event.isComposing || !configValues.shortcuts.enabled || editingId !== null) {
            return true;
        }

        for (const target of event.composedPath()) {
            if (target === canvas) break;

            const element = target as HTMLElement;

            if (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName?.toUpperCase())) {
                return true;
            }
        }

        return false;
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (!isMutable() || shouldIgnoreKeyboardShortcut(event)) {
            return;
        }

        const key = event.key.toLowerCase();
        const command = event.ctrlKey || event.metaKey;

        if (applyCreationModifier(event) || applyResizeModifier(event)) {
            return;
        }

        if (keyboardTransaction && !key.startsWith("arrow") && key !== "escape") {
            keyboardTransaction = false;

            applyHistoryCommit();
        }

        if (key === "escape") {
            event.preventDefault();

            if (!gesture && !lineDraft && !arrowDraft && !vertexEditingId) {
                clearSelection();
            }

            exitTool();

            return;
        }

        if (key === " " && !command && !event.altKey) {
            event.preventDefault();

            if (!spacePressed) {
                spacePressed = true;

                notify();
            }

            return;
        }

        if (gesture) return;

        if (configValues.readOnly && ((command && key !== "a" && key !== "c") || (!command && !["v", "h", "+", "=", "-", "0", "1", "2"].includes(key)))) {
            return;
        }

        if (arrowDraft) {
            if (!event.altKey && ((command && key === "z" && !event.shiftKey) || (!command && key === "backspace"))) {
                event.preventDefault();
                applyUndo();

                return;
            }

            if (command || ["enter", "delete", "arrowleft", "arrowright", "arrowup", "arrowdown", "[", "]", "{", "}"].includes(key)) {
                return;
            }
        }

        if (lineDraft || (configValues.tools.activeTool === "line" && !vertexEditingId)) {
            if (command && !event.altKey && (key === "z" || key === "y")) {
                event.preventDefault();

                key === "y" || event.shiftKey ? applyRedo() : applyUndo();
                return;
            }

            if (!command && !event.altKey && key === "backspace") {
                event.preventDefault();
                applyUndo();

                return;
            }

            if (lineDraft && (command || ["enter", "delete", "arrowleft", "arrowright", "arrowup", "arrowdown", "[", "]", "{", "}"].includes(key))) {
                return;
            }
        }

        if (vertexEditingId) {
            if (!command && !event.altKey && key === "enter") {
                event.preventDefault();
                applyVertexChanges();

                return;
            }

            if (!command && !event.altKey && (key === "delete" || key === "backspace")) {
                event.preventDefault();

                if (selectedVertexIndex !== null) {
                    removePolygonVertex(vertexEditingId, selectedVertexIndex);
                }

                return;
            }

            if (command) return;
        }

        if (configValues.tools.activeTool === null && (command || ["arrowleft", "arrowright", "arrowup", "arrowdown", "delete", "backspace", "enter", "[", "]", "{", "}"].includes(key))) {
            return;
        }

        if (command && !event.altKey) {
            if (key === "c" || key === "x") {
                clipboard = getClipboard();
                pasteCount = 0;
                return;
            }

            if (key === "z" || key === "y") {
                event.preventDefault();

                key === "y" || event.shiftKey ? applyRedo() : applyUndo();
                return;
            }

            if (key === "a") {
                event.preventDefault();
                selectAll();

                return;
            }

            if (key === "d") {
                event.preventDefault();
                addSelectionCopies();

                return;
            }

            if (key === "g") {
                event.preventDefault();

                event.shiftKey ? clearSelectionGroup() : setSelectionGroup();
                return;
            }

            return;
        }

        if (event.altKey) return;

        if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) {
            const selected = getSelectionShapes().filter(function (shape) {
                return !shape.locked;
            });

            if (!selected.length || (transaction && !keyboardTransaction)) {
                return;
            }

            event.preventDefault();

            if (!keyboardTransaction) {
                transaction = getSnapshot();
                keyboardTransaction = true;
            }

            pressedArrowKeys.add(key);

            const stepMultiplier = event.shiftKey ? 10 : 1;
            const step = stepMultiplier * (isGridSnappingEnabled() ? configValues.grid.size : 1);
            const delta = {
                x: 0,
                y: 0,
            };

            if (key === "arrowleft") delta.x = -step;
            if (key === "arrowright") delta.x = step;
            if (key === "arrowup") delta.y = -step;
            if (key === "arrowdown") delta.y = step;

            const { x: x, y: y } = getGridTranslation(getTranslationBounds(selected), delta, delta.x ? "x" : "y");
            const transformed = new Set(selected.map(function (shape) {
                return shape.id;
            }));
            const updates = new Map(selected.map(function (shape) {
                return [
                    shape.id,
                    createShapeCopy(shape, {
                        x: shape.x + x,
                        y: shape.y + y,
                        bindings: getTransformBindings(shape, transformed),
                    }),
                ];
            }));

            applyDocument(shapes.map(function (shape) {
                return updates.get(shape.id) ?? shape;
            }), documentBackground, true, undefined, true);

            return;
        }

        if (key === "delete" || key === "backspace") {
            event.preventDefault();
            removeSelection();

            return;
        }

        if (key === "enter" && selectedIds.length === 1) {
            if (shapesById.get(selectedIds[0])?.type === "polygon" ? startVertexEditing(selectedIds[0]) : startTextEditing(selectedIds[0])) {
                event.preventDefault();
            }

            return;
        }

        if (["[", "]", "{", "}"].includes(key)) {
            event.preventDefault();

            const backward = key === "[" || key === "{";
            const edge = event.shiftKey || key === "{" || key === "}";

            if (backward) {
                setSelectionOrder(edge ? "back" : "backward");
            } else {
                setSelectionOrder(edge ? "front" : "forward");
            }

            return;
        }

        if (["+", "=", "-", "0", "1", "2"].includes(key) && !configValues.viewport.zoom.enabled) {
            return;
        }

        if (key === "+" || key === "=") {
            event.preventDefault();
            zoomIn();

            return;
        }

        if (key === "-") {
            event.preventDefault();
            zoomOut();

            return;
        }

        if (key === "0") {
            event.preventDefault();
            reset();

            return;
        }

        if (key === "1") {
            event.preventDefault();
            zoomToFit();

            return;
        }

        if (key === "2") {
            event.preventDefault();
            zoomToSelection();

            return;
        }

        const tools: Record<string, CanvasTool> = {
            v: "select",
            h: "hand",
            b: "draw",
            p: "draw",
            e: "eraser",
            r: "rectangle",
            o: "ellipse",
            d: "diamond",
            l: "line",
            a: "arrow",
            t: "text",
            n: "note",
        };

        if (tools[key]) {
            event.preventDefault();
            setTool(tools[key]);
        }
    }

    function handleKeyUp(event: KeyboardEvent) {
        if (!isMutable()) return;

        if (!shouldIgnoreKeyboardShortcut(event) && (applyCreationModifier(event) || applyResizeModifier(event))) {
            return;
        }

        if (event.key === " " && spacePressed) {
            spacePressed = false;

            notify();
        }

        if (event.key.startsWith("Arrow") && keyboardTransaction) {
            pressedArrowKeys.delete(event.key.toLowerCase());

            if (pressedArrowKeys.size) return;

            keyboardTransaction = false;

            applyHistoryCommit();
            notify();
        }
    }

    function applyCreationModifier(event: KeyboardEvent): boolean {
        const current = gesture;

        if (current?.mode !== "creating" || !current.moved || !["rectangle", "diamond", "ellipse", "triangle"].includes(configValues.tools.activeTool ?? "") || !["Control", "Meta", "Shift"].includes(event.key)) {
            return false;
        }

        current.gridFailure = false;

        applyCreation(current.last, event, current);
        notify();

        return true;
    }

    function applyResizeModifier(event: KeyboardEvent): boolean {
        const current = gesture;

        if (current?.mode !== "resizing" || !current.moved || current.handle === "start" || current.handle === "end" || !["Control", "Meta", "Shift", "Alt"].includes(event.key)) {
            return false;
        }

        current.gridFailure = false;

        applyResize(current.last, event);

        if (isMutable() && gesture === current) notify();

        return true;
    }

    // endregion

    // region --- Clipboard --------------------------------------------------------------------------------------------
    function getClipboard(): CanvasSerializedDocument {
        const selectedSet = new Set(selectedIds);
        const selected = getCopy(getPublishedShapes().filter(function (shape) { return selectedSet.has(shape.id) && shape.visible; }));
        const ids = new Set(selected.map(function (shape) {
            return shape.id;
        }));

        for (const shape of selected) {
            for (const end of ["start", "end"] as const) {
                if (shape.bindings[end] && !ids.has(shape.bindings[end]!.shapeId)) {
                    shape.bindings[end] = null;
                }
            }
        }

        return {
            version: 1,
            background: documentBackground,
            shapes: selected,
            groups: getGroupsForShapes(selected, overlapPreview?.groups ?? shapeGroups).filter(function (group) { return group.shapeIds.length > 0; }),
        };
    }

    function addClipboardShapes(value: unknown, position?: CanvasPoint): string[] | false {
        if (!isMutable() || gesture || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft) {
            return false;
        }

        if (position !== undefined) {
            validatePoint(position, "position");
        }

        let document: CanvasSerializedDocument;

        try {
            document = parseDocument(value);
        } catch (error) {
            if (!destroyed) {
                reportError("invalid-clipboard", error instanceof Error ? error.message : "The clipboard does not contain a valid canvas document.");
            }

            return false;
        }
        if (!isMutable()) return false;
        if (!document.shapes.length) return false;

        const bounds = getTranslationBounds(document.shapes);
        const offset = position
            ? {
                    x: position.x - bounds.x,
                    y: position.y - bounds.y,
                }
            : getCopyOffset();

        return addClones(document.shapes, offset, document.groups);
    }

    function handleCopy(event: ClipboardEvent, cut: boolean) {
        if (!isMutable() || (cut && (configValues.readOnly || configValues.tools.activeTool === null)) || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft || gesture || event.defaultPrevented || !event.clipboardData || !selectedIds.length) {
            return;
        }

        const content = getClipboard();

        try {
            const serialized = JSON.stringify(content);

            event.clipboardData.setData("application/x-ui-interactions-canvas", serialized);
            event.clipboardData.setData("text/plain", serialized);
        } catch {
            reportError("clipboard-failed", "The selected shapes could not be copied.");

            return;
        }

        event.preventDefault();

        clipboard = content;
        pasteCount = 0;

        if (cut) {
            removeSelection();
        }
    }

    function handlePaste(event: ClipboardEvent) {
        if (!isMutable() || configValues.tools.activeTool === null || configValues.readOnly || editingId || labelEditing || vertexEditingId || lineDraft || arrowDraft || gesture || event.defaultPrevented || !event.clipboardData) {
            return;
        }

        const custom = event.clipboardData.getData("application/x-ui-interactions-canvas");
        const text = custom || event.clipboardData.getData("text/plain");

        if (!text) return;

        let data: unknown;

        try {
            data = JSON.parse(text);
        } catch {
            data = null;
        }

        if (custom || (data && typeof data === "object" && (data as CanvasSerializedDocument).version === 1 && typeof (data as CanvasSerializedDocument).background === "string" && Array.isArray((data as CanvasSerializedDocument).shapes))) {
            const same = clipboard && isEqual(clipboard, data);
            const bounds = clipboard?.shapes.length ? getTranslationBounds(clipboard.shapes) : null;
            const offset = getCopyOffset();
            const position = same && bounds
                ? {
                        x: bounds.x + offset.x * (pasteCount + 1),
                        y: bounds.y + offset.y * (pasteCount + 1),
                    }
                : undefined;

            if (addClipboardShapes(data, position)) {
                event.preventDefault();

                pasteCount++;
            }

            return;
        }

        if (text.length > configValues.limits.maxTextLength) {
            reportError("text-limit", "The pasted text exceeds the canvas text limit.");

            return;
        }

        const point = getCanvasPointFromViewport(viewport.width / 2, viewport.height / 2);

        if (!isDocumentPoint(point)) {
            reportError("geometry-limit", "The paste position is outside the canvas document limits.");

            return;
        }

        const id = addShape({
            type: "text",
            x: point.x,
            y: point.y,
            width: 300,
            text: text,
        });

        if (id && !destroyed) {
            setSelection([id]);
            event.preventDefault();
        }
    }

    // endregion

    // region --- Image Export -----------------------------------------------------------------------------------------
    async function createImageExport(options: CanvasExportOptions = {}): Promise<Blob | null> {
        if (!isMutable()) return null;

        if (!options || typeof options !== "object") {
            throw new TypeError(`createCanvas: export options must be an object.`);
        }

        const { scale: scale = 1, padding: padding = 16, background: exportBackground = documentBackground, type: type = "image/png", quality: quality = 0.92 } = options;

        validateNumber(scale, "scale", 0.01, 16);
        validateNumber(padding, "padding", 0, 10000);
        validateNumber(quality, "quality", 0, 1);
        validateColor(exportBackground, "background", canvas.ownerDocument);

        if (!["image/png", "image/jpeg", "image/webp"].includes(type)) {
            throw new TypeError(`createCanvas: unsupported image export type.`);
        }

        const visible = getPublishedShapes().filter(function (shape) {
            return shape.visible && shape.opacity;
        });
        const layout = getAnnotationLayout(true);
        const bounds = options.bounds ?? (visible.length
            ? getPointBounds(visible
                    .flatMap(function (shape) {
                        const labelBounds = getShapeLabelBounds(shape, 1, layout);

                        const corners = getBoundsCorners(getPaintBounds(shape));

                        if (labelBounds) {
                            return corners.concat(getBoundsCorners(labelBounds));
                        }

                        return corners;
                    })
                    .concat(layout.measurements.flatMap(function (label) { return getBoundsCorners(getAnnotationBounds(label)); })),
                )
            : {
                    x: 0,
                    y: 0,
                    width: 1,
                    height: 1,
                });

        if (options.bounds !== undefined) {
            validateBounds(bounds);
        }

        const expanded = getExpandedBounds(bounds, padding);
        const width = Math.max(1, Math.ceil(expanded.width * scale)), height = Math.max(1, Math.ceil(expanded.height * scale));

        if (width > 32768 || height > 32768 || width * height > 32_000_000) {
            reportError("export-too-large", "The requested image is too large. Reduce the export scale or bounds.");

            return null;
        }

        let output: HTMLCanvasElement | null = null;

        try {
            output = ownerDocument.createElement("canvas");
            output.width = width;
            output.height = height;
            const target = output.getContext("2d");

            if (!target) {
                reportError("export-unavailable", "Image export is unavailable in this browser.");

                return null;
            }

            target.fillStyle = resolveColor(exportBackground);

            target.fillRect(0, 0, width, height);
            target.scale(scale, scale);
            target.translate(-expanded.x, -expanded.y);

            rendering = true;
            try {
                for (const shape of visible) {
                    if (destroyed) return null;

                    applyShape(target, shape, true);
                }

                for (const shape of visible) applyShapeLabel(target, shape, 1, layout, true);

                applyMeasurements(target, layout, 1);
            } finally {
                rendering = false;
            }
            const blob = await new Promise<Blob | null>(function (resolve) {
                return output!.toBlob(resolve, type, quality);
            });

            if (destroyed) return null;

            if (!blob) {
                reportError("export-failed", "The canvas could not be exported as an image.");
            }

            return blob;
        } catch {
            if (!destroyed) {
                reportError("export-failed", "The canvas could not be exported as an image.");
            }

            return null;
        } finally {
            if (output) {
                output.width = 0;
                output.height = 0;
            }
        }
    }

    // endregion

    // region --- Viewport ---------------------------------------------------------------------------------------------
    function syncViewport() {
        if (destroyed) return;

        const rect = canvas.getBoundingClientRect();
        const ratio = configValues.viewport.rendering.pixelRatio ?? Math.max(0.1, Math.min(8, ownerWindow?.devicePixelRatio || 1));
        const width = Math.max(0, rect.width), height = Math.max(0, rect.height);
        const pixelRatio = Math.min(ratio, 32768 / Math.max(1, width, height), Math.sqrt(32_000_000 / Math.max(1, width * height)));
        const next = {
            width: width,
            height: height,
            pixelRatio: pixelRatio,
        };
        const changed = !isEqual(next, viewport);

        viewport = next;
        const pixelWidth = Math.max(1, Math.round(width * pixelRatio)), pixelHeight = Math.max(1, Math.round(height * pixelRatio));

        if (canvas.width !== pixelWidth) {
            canvas.width = pixelWidth;
        }

        if (canvas.height !== pixelHeight) {
            canvas.height = pixelHeight;
        }

        // An intrinsically-sized canvas must not grow when only its backing resolution changes.
        const after = canvas.getBoundingClientRect();

        if (canvas.style && width && after.width !== width && Math.abs(after.width - pixelWidth) < 1) {
            canvas.style.width = `${width}px`;
            ownsWidth = true;
        }

        if (canvas.style && height && after.height !== height && Math.abs(after.height - pixelHeight) < 1) {
            canvas.style.height = `${height}px`;
            ownsHeight = true;
        }

        if (changed) {
            notify();
        }
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        if (overlapPreview) applySnapshot(overlapPreview);

        destroyed = true;

        selectedPaintIds.clear();

        selectionPulseVisible = false;

        clearStrokePaintCache();

        gesture = null;
        editingId = null;
        vertexEditingId = null;
        selectedVertexIndex = null;
        lineDraft = null;
        arrowDraft = null;
        transaction = null;

        pointers.clear();
        notifier.destroy();
        subscriptions.clear();

        if (frame !== null) {
            ownerWindow?.cancelAnimationFrame?.(frame);

            frame = null;
        }

        resizeObserver?.disconnect();

        resizeObserver = null;

        for (const cleanup of cleanups.splice(0)) {
            try {
                cleanup();
            } catch (error) {
                console.error("createCanvas: a listener could not be removed:", error);
            }
        }

        for (const id of Array.from(capturedPointers)) {
            clearPointerCapture(id);
        }

        textEditor?.remove();

        textEditor = null;

        labelEditor?.remove();

        labelEditor = null;
        labelEditing = null;

        if (colorCanvas) {
            colorCanvas.width = 0;
            colorCanvas.height = 0;
            colorCanvas = null;
        }

        colorVisibility.clear();
        resolvedColors.clear();
        pressedArrowKeys.clear();

        if (canvas.style) {
            canvas.style.touchAction = originalStyles.touchAction;
            canvas.style.cursor = originalStyles.cursor;
        }

        if (canvas.style && ownsWidth) {
            canvas.style.width = originalStyles.width;
        }

        if (canvas.style && ownsHeight) {
            canvas.style.height = originalStyles.height;
        }

        if (originalTabIndex === null) {
            canvas.removeAttribute?.("tabindex");
        } else {
            canvas.setAttribute?.("tabindex", originalTabIndex);
        }

        canvas.width = originalWidth;
        canvas.height = originalHeight;

        cells.clear();
        shapeCells.clear();
        largeShapes.clear();
        indexedShapes.clear();

        boundsCache = new WeakMap();
        shapeLabelCache = new WeakMap();
        annotationCache = null;

        shapeLabelIcons.clear();

        strokeCache = new WeakMap();
        polygonGeometryCache = new WeakMap();
        ellipseGeometryCache = new WeakMap();
        shapeOverlapCache = new WeakMap();
        shapeSnapshotCache = new WeakMap();
        cachedShapesSource = null;
        cachedShapeSnapshots = [];
        cachedGroupsSource = null;
        cachedGroupSnapshots = [];
        cachedDocumentBounds = null;
        cachedSelectionSource = null;
        cachedSelectionIds = null;
        cachedSelectionBounds = null;
        undoStack = [];
        redoStack = [];
        clipboard = null;
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        addShape: addShape,
        addShapes: addShapes,
        getShape: getShape,
        setShape: setShape,
        setShapes: setShapes,
        removeShapes: removeShapes,
        clear: clear,
        setSelection: setSelection,
        selectAll: selectAll,
        clearSelection: clearSelection,
        removeSelection: removeSelection,
        addSelectionCopies: addSelectionCopies,
        setSelectionGroup: setSelectionGroup,
        clearSelectionGroup: clearSelectionGroup,
        createGroup: createGroup,
        renameGroup: setGroupLabel,
        removeGroup: removeGroup,
        setGroupShapes: setGroupShapes,
        addShapesToGroup: addShapesToGroup,
        removeShapesFromGroup: removeShapesFromGroup,
        setSelectionOrder: setSelectionOrder,
        setSelectionAlignment: setSelectionAlignment,
        setSelectionDistribution: setSelectionDistribution,
        setArrowBinding: setArrowBinding,
        getShapeAtPoint: getShapeAtPoint,
        getShapesInBounds: getShapesInBounds,
        getShapeBounds: getShapeBounds,
        getCanvasPointFromViewport: getCanvasPointFromViewport,
        getViewportPointFromCanvas: getViewportPointFromCanvas,
        getCanvasPointFromClient: getCanvasPointFromClient,
        getShapePointFromCanvas: getShapePointFromCanvas,
        getCanvasPointFromShape: getCanvasPointFromShape,
        formatMeasurement: formatMeasurement,
        measureDistance: getDistanceMeasurement,
        zoomToPoint: zoomToPoint,
        zoomIn: zoomIn,
        zoomOut: zoomOut,
        zoomToFit: zoomToFit,
        zoomToSelection: zoomToSelection,
        reset: reset,
        listKeyboardShortcuts: listKeyboardShortcuts,
        startTextEditing: startTextEditing,
        applyTextChanges: applyTextChanges,
        resetTextEditing: resetTextEditing,
        startVertexEditing: startVertexEditing,
        applyVertexChanges: applyVertexChanges,
        resetVertexEditing: resetVertexEditing,
        addPolygonVertex: addPolygonVertex,
        removePolygonVertex: removePolygonVertex,
        applyShapeSplit: applyShapeSplit,
        applyShapeMerge: applyShapeMerge,
        resetInteraction: resetInteraction,
        startTransaction: startTransaction,
        applyTransaction: applyTransaction,
        resetTransaction: resetTransaction,
        applyUndo: applyUndo,
        applyRedo: applyRedo,
        isUndoAvailable: isUndoAvailable,
        isRedoAvailable: isRedoAvailable,
        clearHistory: clearHistory,
        getSerializedDocument: getSerializedDocument,
        getClipboard: getClipboard,
        addClipboardShapes: addClipboardShapes,
        applyRender: applyRender,
        syncColors: syncColors,
        createImageExport: createImageExport,
        destroy: destroy,
    };
}

// region --- Geometry and Value Helpers -------------------------------------------------------------------------------

function getCopy<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

function isEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;

    if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) {
        return false;
    }

    const keys = Object.keys(a);

    return keys.length === Object.keys(b).length && keys.every(function (key) {
        return Object.hasOwn(b, key) && isEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]);
    });
}

function getFrozenCopy<T>(value: T): T {
    if (!value || typeof value !== "object") return value;

    const copy = Array.isArray(value)
        ? value.map(getFrozenCopy)
        : Object.fromEntries(Object
                .entries(value)
                .filter(function ([, child]) { return child !== undefined; })
                .map(function ([key, child]) {
                    return [key, getFrozenCopy(child)];
                }),
            );

    return Object.freeze(copy) as T;
}

function getDefaultConfig(): CanvasConfigValues {
    return {
        readOnly: false,
        viewport: {
            camera: {
                x: 0,
                y: 0,
                zoom: 1,
            },
            wheel: {
                mode: "pan",
            },
            zoom: {
                enabled: true,
                min: 0.05,
                max: 16,
                step: 1.25,
                pinch: {
                    enabled: true,
                },
            },
            pan: {
                enabled: true,
                dragPan: {
                    enabled: true,
                },
            },
            rendering: {
                pixelRatio: undefined,
            },
        },
        tools: {
            activeTool: "select",
            select: {
                enabled: true,
            },
            hand: {
                enabled: true,
            },
            draw: {
                enabled: true,
            },
            eraser: {
                enabled: true,
            },
            rectangle: {
                enabled: true,
            },
            ellipse: {
                enabled: true,
            },
            diamond: {
                enabled: true,
            },
            triangle: {
                enabled: true,
            },
            line: {
                enabled: true,
            },
            arrow: {
                enabled: true,
            },
            text: {
                enabled: true,
            },
            note: {
                enabled: true,
            },
        },
        grid: {
            enabled: false,
            size: 20,
            dot: {
                color: "#94a3b866",
                size: 1.5,
            },
            fade: {
                start: 12,
                end: 4,
            },
            snapping: {
                enabled: true,
            },
        },
        alignment: {
            enabled: true,
            guide: {
                color: "#e11d48",
                width: 1,
                dash: "dashed",
                pulse: {
                    duration: 1000,
                    minOpacity: 0.75,
                },
            },
            snapping: {
                enabled: true,
                distance: 6,
            },
        },
        selection: {
            marquee: "#2563eb18",
            outline: "#2563eb",
            handle: {
                fill: "#ffffff",
                border: "#2563eb",
                size: 6,
            },
        },
        shapes: {
            overlap: {
                enabled: true,
            },
            text: {
                fontFamily: "sans-serif",
                fontWeight: "normal",
                fontSize: 24,
                color: "#1f2937",
                lineHeight: 1.25,
                align: "left",
            },
            fill: "transparent",
            stroke: {
                color: "#1f2937",
                width: 2,
                dash: "solid",
            },
            hover: {
                fill: undefined,
                pulse: {
                    duration: 1000,
                    minOpacity: 0.75,
                },
            },
            selected: {
                fill: undefined,
                pulse: {
                    duration: 1000,
                    minOpacity: 0.75,
                },
            },
            lock: {
                enabled: true,
                icon: {
                    enabled: true,
                },
            },
            label: {
                enabled: true,
                text: {
                    fontFamily: "monospace",
                    fontWeight: "normal",
                    fontSize: 12,
                    color: "#1f2937",
                    lineHeight: 1.25,
                },
            },
            groupLabel: {
                enabled: true,
                text: {
                    fontFamily: "monospace",
                    fontWeight: "normal",
                    fontSize: 12,
                    color: "#1f2937",
                    lineHeight: 1.25,
                },
            },
        },
        measurements: {
            enabled: false,
            system: "metric",
            baseUnit: "m",
            unitsPerGridSpace: 1,
            display: "auto",
            connector: undefined,
            precision: 2,
            text: {
                fontFamily: "monospace",
                fontSize: 12,
                color: "#1f2937",
            },
        },
        shortcuts: {
            enabled: true,
        },
        history: {
            enabled: true,
            limit: 100,
        },
        limits: {
            maxShapes: 10000,
            maxPointsPerShape: 100000,
            maxTextLength: 100000,
        },
        events: {
            onChange: undefined,
            onError: undefined,
            onShapeDoubleClick: undefined,
            onLabelDoubleClick: undefined,
            onGroupLabelDoubleClick: undefined,
            onLockDoubleClick: undefined,
        },
    };
}

function getMergedConfigValue(current: unknown, patch: unknown, path: string, mutationPath: readonly string[] = []): unknown {
    const optional = /^(?:config\.)?(?:events\.[^.]+|viewport\.rendering\.pixelRatio|shapes\.(?:hover|selected)\.fill|measurements\.connector)$/u.test(path);

    if (patch === undefined) {
        return optional ? undefined : current;
    }

    if (!current || typeof current !== "object") {
        return patch;
    }

    if (!patch || typeof patch !== "object" || Array.isArray(patch) || ![Object.prototype, null].includes(Object.getPrototypeOf(patch))) {
        throw new TypeError(`createCanvas: '${path}' must be an object.`);
    }

    const before = current as Record<string, unknown>;
    const update = patch as Record<string, unknown>;

    for (const key of Object.keys(update)) {
        if (!Object.hasOwn(before, key)) {
            throw new TypeError(`createCanvas: unknown config property '${path}.${key}'.`);
        }
    }

    const result: Record<string, unknown> = {};

    for (const key of Object.keys(before)) {
        const child = `${path}.${key}`;

        if (mutationPath.join(".") === child && !Object.hasOwn(update, key) && !/^(?:events\.|viewport\.rendering\.pixelRatio$|shapes\.(?:hover|selected)\.fill$|measurements\.connector$)/u.test(child)) {
            throw new TypeError(`createCanvas: required configuration property '${child}' cannot be deleted.`);
        }

        if (Object.hasOwn(update, key)) {
            result[key] = getMergedConfigValue(before[key], update[key], child, mutationPath);
        } else {
            result[key] = mutationPath.join(".") === child ? undefined : before[key];
        }
    }

    return result;
}

function getAvailableTool(tool: unknown, values: CanvasConfigValues): CanvasTool | null {
    if (tool === null) return null;

    if (typeof tool === "string" && tool !== "activeTool" && Object.hasOwn(values.tools, tool) && values.tools[tool as CanvasTool].enabled && (!values.readOnly || tool === "select" || tool === "hand")) {
        return tool as CanvasTool;
    }

    return values.tools.select.enabled ? "select" : null;
}

function getConfigStyle(shapes: CanvasShapesConfig): CanvasStyle {
    return {
        stroke: shapes.stroke.color,
        strokeWidth: shapes.stroke.width,
        dash: shapes.stroke.dash,
        fill: shapes.fill,
        fontFamily: shapes.text.fontFamily,
        fontSize: shapes.text.fontSize,
        fontWeight: shapes.text.fontWeight,
        textAlign: shapes.text.align,
        lineHeight: shapes.text.lineHeight,
        textColor: shapes.text.color,
    };
}

function validateConfigValues(values: CanvasConfigValues, ownerDocument: Document) {
    const booleans: Array<[string, unknown]> = [
        ["readOnly", values.readOnly],
        ["viewport.zoom.enabled", values.viewport.zoom.enabled],
        ["viewport.zoom.pinch.enabled", values.viewport.zoom.pinch.enabled],
        ["viewport.pan.enabled", values.viewport.pan.enabled],
        ["viewport.pan.dragPan.enabled", values.viewport.pan.dragPan.enabled],
        ["grid.enabled", values.grid.enabled],
        ["grid.snapping.enabled", values.grid.snapping.enabled],
        ["alignment.enabled", values.alignment.enabled],
        ["alignment.snapping.enabled", values.alignment.snapping.enabled],
        ["shapes.overlap.enabled", values.shapes.overlap.enabled],
        ["shapes.label.enabled", values.shapes.label.enabled],
        ["shapes.groupLabel.enabled", values.shapes.groupLabel.enabled],
        ["shapes.lock.enabled", values.shapes.lock.enabled],
        ["shapes.lock.icon.enabled", values.shapes.lock.icon.enabled],
        ["shortcuts.enabled", values.shortcuts.enabled],
        ["history.enabled", values.history.enabled],
    ];

    for (const [tool, setting] of Object.entries(values.tools)) {
        if (tool === "activeTool") continue;

        booleans.push([`tools.${tool}.enabled`, (setting as { enabled: unknown }).enabled]);
    }

    for (const [path, value] of booleans) {
        if (typeof value !== "boolean") {
            throw new TypeError(`createCanvas: '${path}' must be a boolean.`);
        }
    }

    if (values.tools.activeTool !== null && (typeof values.tools.activeTool !== "string" || (values.tools.activeTool as string) === "activeTool" || !Object.hasOwn(values.tools, values.tools.activeTool))) {
        throw new TypeError(`createCanvas: 'tools.activeTool' must name a supported canvas tool or be null.`);
    }

    validateCamera(values.viewport.camera);
    validateNumber(values.viewport.zoom.min, "viewport.zoom.min", 0.001, 1000);
    validateNumber(values.viewport.zoom.max, "viewport.zoom.max", 0.001, 1000);
    validateNumber(values.viewport.zoom.step, "viewport.zoom.step", 1.001, 100);

    if (values.viewport.zoom.min > values.viewport.zoom.max) {
        throw new TypeError(`createCanvas: viewport.zoom.min cannot exceed viewport.zoom.max.`);
    }

    if (!["pan", "zoom", "none"].includes(values.viewport.wheel.mode)) {
        throw new TypeError(`createCanvas: viewport.wheel.mode must be 'pan', 'zoom', or 'none'.`);
    }

    if (values.viewport.rendering.pixelRatio !== undefined) {
        validateNumber(values.viewport.rendering.pixelRatio, "viewport.rendering.pixelRatio", 0.1, 8);
    }

    validateNumber(values.grid.size, "grid.size", 0.01, 1e6);
    validateNumber(values.alignment.snapping.distance, "alignment.snapping.distance", 0, 100);
    validateConfigLimit(values.history.limit, "history.limit", 1);
    validateConfigLimit(values.limits.maxShapes, "limits.maxShapes", 1);
    validateConfigLimit(values.limits.maxPointsPerShape, "limits.maxPointsPerShape", 2);
    validateConfigLimit(values.limits.maxTextLength, "limits.maxTextLength", 5);

    for (const [path, color] of Object.entries({
        'grid.dot.color': values.grid.dot.color,
        'alignment.guide.color': values.alignment.guide.color,
        'selection.outline': values.selection.outline,
        'selection.handle.fill': values.selection.handle.fill,
        'selection.handle.border': values.selection.handle.border,
        'selection.marquee': values.selection.marquee,
    })) validateColor(color, path, ownerDocument);

    validateNumber(values.grid.dot.size, "grid.dot.size", 0, 1000);
    validateNumber(values.grid.fade.start, "grid.fade.start", 0, 1e6);
    validateNumber(values.grid.fade.end, "grid.fade.end", 0, 1e6);

    if (values.grid.fade.start <= values.grid.fade.end) {
        throw new TypeError(`createCanvas: grid.fade.start must exceed grid.fade.end.`);
    }

    validateNumber(values.selection.handle.size, "selection.handle.size", 1, 1000);
    validateNumber(values.alignment.guide.width, "alignment.guide.width", 0, 1000);
    validateStyle({
        dash: values.alignment.guide.dash,
    }, ownerDocument);

    for (const [path, pulse] of [
        ["alignment.guide.pulse", values.alignment.guide.pulse],
        ["shapes.hover.pulse", values.shapes.hover.pulse],
        ["shapes.selected.pulse", values.shapes.selected.pulse],
    ] as const) {
        validateNumber(pulse.duration, `${path}.duration`, Number.MIN_VALUE, Number.MAX_SAFE_INTEGER);
        validateNumber(pulse.minOpacity, `${path}.minOpacity`, 0, 1);
    }

    validateAnnotationText(values.shapes.label.text, ownerDocument);
    validateAnnotationText(values.shapes.groupLabel.text, ownerDocument);

    for (const name of ["hover", "selected"] as const) {
        if (values.shapes[name].fill !== undefined) {
            validateColor(values.shapes[name].fill, `shapes.${name}.fill`, ownerDocument);
        }
    }

    validateStyle(getConfigStyle(values.shapes), ownerDocument);
    validateMeasurement(values.measurements, ownerDocument);

    for (const [key, callback] of Object.entries(values.events)) {
        if (callback !== undefined && typeof callback !== "function") {
            throw new TypeError(`createCanvas: events.${key} must be a function when provided.`);
        }
    }
}

function getAnnotationFont(text: CanvasAnnotationTextConfig): string {
    return `${text.fontWeight} ${text.fontSize}px ${text.fontFamily}`;
}

function validateAnnotationText(value: Pick<CanvasAnnotationTextConfig, "fontFamily" | "fontSize" | "color"> & Partial<CanvasAnnotationTextConfig>, ownerDocument: Document) {
    validateStyle({
        fontFamily: value.fontFamily,
        fontSize: value.fontSize,
        fontWeight: value.fontWeight,
        lineHeight: value.lineHeight,
    }, ownerDocument);
    validateColor(value.color, "text.color", ownerDocument);
}

function formatMeasurementNumber(value: number, precision: number): string {
    const [coefficient, exponent = "0"] = value
        .toString()
        .split("e");
    const [whole, fraction = ""] = coefficient.split(".");
    const digits = whole + fraction;
    const point = whole.length + Number(exponent);
    let integer = point <= 0
        ? "0"
        : digits
                .slice(0, point)
                .padEnd(point, "0");
    let decimal = point < 0 ? "0".repeat(-point) + digits : digits.slice(point);

    if (decimal.length > precision) {
        const roundUp = decimal[precision] >= "5";

        decimal = decimal.slice(0, precision);

        if (roundUp) {
            const rounded = (BigInt(integer + decimal) + 1n)
                .toString()
                .padStart(precision + 1, "0");

            integer = precision ? rounded.slice(0, -precision) : rounded;
            decimal = precision ? rounded.slice(-precision) : "";
        }
    }

    decimal = decimal.replace(/0+$/u, "");
    return integer.replace(/\B(?=(\d{3})+(?!\d))/gu, ",") + (decimal ? `.${decimal}` : "");
}

function validateColor(value: unknown, name: string, ownerDocument: Document): asserts value is string {
    if (typeof value !== "string" || !value.trim() || value.length > 256) {
        throw new TypeError(`createCanvas: '${name}' must be a nonempty CSS color of at most 256 characters.`);
    }

    const css = ownerDocument.defaultView?.CSS;

    if (css?.supports && !css.supports("color", value)) {
        throw new TypeError(`createCanvas: '${name}' must be a valid CSS color.`);
    }
}

function validateStyle(value: Partial<CanvasStyle>, ownerDocument: Document) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`createCanvas: 'style' must be an object.`);
    }

    const keys = new Set(["stroke", "fill", "strokeWidth", "dash", "fontFamily", "fontSize", "fontWeight", "textAlign", "lineHeight", "textColor"]);

    for (const key of Object.keys(value)) {
        if (!keys.has(key)) {
            throw new TypeError(`createCanvas: unknown style property '${key}'.`);
        }
    }

    if (value.stroke !== undefined) {
        validateColor(value.stroke, "stroke", ownerDocument);
    }

    if (value.textColor !== undefined) {
        validateColor(value.textColor, "textColor", ownerDocument);
    }

    if (value.fill !== undefined) {
        validateColor(value.fill, "fill", ownerDocument);
    }

    if (value.strokeWidth !== undefined) {
        validateNumber(value.strokeWidth, "strokeWidth", 0, 1000);
    }

    if (value.fontSize !== undefined) {
        validateNumber(value.fontSize, "fontSize", 1, 10000);
    }

    if (value.lineHeight !== undefined) {
        validateNumber(value.lineHeight, "lineHeight", 0.5, 10);
    }

    if (value.fontFamily !== undefined && (typeof value.fontFamily !== "string" || !value.fontFamily.trim() || value.fontFamily.length > 256)) {
        throw new TypeError(`createCanvas: 'fontFamily' must be a nonempty font family.`);
    }

    if (value.dash !== undefined && !["solid", "dashed", "dotted"].includes(value.dash)) {
        throw new TypeError(`createCanvas: invalid stroke dash.`);
    }

    if (value.fontWeight !== undefined && !["normal", "bold"].includes(value.fontWeight)) {
        throw new TypeError(`createCanvas: invalid font weight.`);
    }

    if (value.textAlign !== undefined && !["left", "center", "right"].includes(value.textAlign)) {
        throw new TypeError(`createCanvas: invalid text alignment.`);
    }
}

function validateCamera(value: Partial<CanvasCamera>) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`createCanvas: 'camera' must be an object.`);
    }

    if (value.x !== undefined) {
        validateNumber(value.x, "camera.x", -1e15, 1e15);
    }

    if (value.y !== undefined) {
        validateNumber(value.y, "camera.y", -1e15, 1e15);
    }

    if (value.zoom !== undefined) {
        validateNumber(value.zoom, "camera.zoom", 0.001, 1000);
    }
}

function validateConfigLimit(value: unknown, name: string, minimum: number): asserts value is number {
    if (!Number.isSafeInteger(value) || (value as number) < minimum) {
        throw new TypeError(`createCanvas: ${name} must be a safe integer of at least ${minimum}.`);
    }
}

function validateIds(ids: string[]) {
    if (!Array.isArray(ids) || ids.some(function (id) {
        return typeof id !== "string";
    })) {
        throw new TypeError(`createCanvas: ids must be an array of strings.`);
    }
}

function validateBindings(next: CanvasShape[]) {
    const lookup = new Map(next.map(function (shape) {
        return [shape.id, shape];
    }));

    for (const shape of next) {
        for (const binding of [shape.bindings.start, shape.bindings.end]) {
            if (binding && (!lookup.has(binding.shapeId) || lookup.get(binding.shapeId)?.type === "arrow")) {
                throw new TypeError(`createCanvas: arrow bindings must reference an existing non-arrow shape.`);
            }
        }
    }
}

function validateNumber(value: unknown, name: string, minimum = -Infinity, maximum = Infinity): asserts value is number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum) {
        throw new TypeError(`createCanvas: '${name}' must be a finite number between ${minimum} and ${maximum}.`);
    }
}

function validatePoint(value: CanvasPoint, name: string): void {
    if (!value || typeof value !== "object") {
        throw new TypeError(`createCanvas: '${name}' must be a point.`);
    }

    validateNumber(value.x, `${name}.x`, -1e12, 1e12);
    validateNumber(value.y, `${name}.y`, -1e12, 1e12);
}

function isDocumentPoint(point: CanvasPoint): boolean {
    return Number.isFinite(point.x) && Number.isFinite(point.y) && Math.abs(point.x) <= 1e12 && Math.abs(point.y) <= 1e12;
}

function hasValidGeometry(shape: CanvasShape): boolean {
    return isDocumentPoint(shape) && Number.isFinite(shape.width) && Number.isFinite(shape.height) && shape.width >= 0.01 && shape.height >= 0.01 && shape.width <= 1e9 && shape.height <= 1e9;
}

function validateBounds(value: CanvasBounds): void {
    validatePoint(value, "bounds");
    validateNumber(value.width, "bounds.width", 0, 1e12);
    validateNumber(value.height, "bounds.height", 0, 1e12);
}

function validateJson(value: unknown, seen = new Set<object>(), depth = 0): void {
    if (depth > 32) {
        throw new TypeError(`createCanvas: shape data must not exceed 32 levels of nesting.`);
    }

    if (value === null || typeof value === "string" || typeof value === "boolean") {
        return;
    }

    if (typeof value === "number" && Number.isFinite(value)) {
        return;
    }

    if (!value || typeof value !== "object" || seen.has(value)) {
        throw new TypeError(`createCanvas: shape data must be finite, acyclic JSON.`);
    }

    const prototype = Object.getPrototypeOf(value);

    if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
        throw new TypeError(`createCanvas: shape data must contain only plain JSON objects.`);
    }

    seen.add(value);

    for (const key of Object.keys(value)) {
        validateJson((value as Record<string, unknown>)[key], seen, depth + 1);
    }

    seen.delete(value);
}

function getRotatedPoint(point: CanvasPoint, center: CanvasPoint, degrees: number): CanvasPoint {
    if (degrees % 360 === 0) {
        return {
            x: point.x,
            y: point.y,
        };
    }

    const angle = degrees * Math.PI / 180;
    const x = point.x - center.x;
    const y = point.y - center.y;

    return {
        x: center.x + x * Math.cos(angle) - y * Math.sin(angle),
        y: center.y + x * Math.sin(angle) + y * Math.cos(angle),
    };
}

function getNormalizedRotation(degrees: number): number {
    const angle = degrees % 360;

    return angle < 0 ? angle + 360 : angle || 0;
}

function getLocalPoint(shape: CanvasShape, point: CanvasPoint): CanvasPoint {
    const rotated = getRotatedPoint(point, {
        x: shape.x + shape.width / 2,
        y: shape.y + shape.height / 2,
    }, -shape.rotation);

    return {
        x: rotated.x - shape.x,
        y: rotated.y - shape.y,
    };
}

function getWorldPoint(shape: CanvasShape, point: CanvasPoint): CanvasPoint {
    return getRotatedPoint({
        x: shape.x + point.x,
        y: shape.y + point.y,
    }, {
        x: shape.x + shape.width / 2,
        y: shape.y + shape.height / 2,
    }, shape.rotation);
}

function getPointBounds(points: CanvasPoint[]): CanvasBounds {
    let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;

    for (const point of points) {
        x = Math.min(x, point.x);
        y = Math.min(y, point.y);
        right = Math.max(right, point.x);
        bottom = Math.max(bottom, point.y);
    }

    return points.length
        ? {
                x: x,
                y: y,
                width: right - x,
                height: bottom - y,
            }
        : {
                x: 0,
                y: 0,
                width: 0,
                height: 0,
            };
}

function getBoundsCorners(bounds: CanvasBounds): CanvasPoint[] {
    return [
        {
            x: bounds.x,
            y: bounds.y,
        },
        {
            x: bounds.x + bounds.width,
            y: bounds.y,
        },
        {
            x: bounds.x + bounds.width,
            y: bounds.y + bounds.height,
        },
        {
            x: bounds.x,
            y: bounds.y + bounds.height,
        },
    ];
}

function getExpandedBounds(bounds: CanvasBounds, margin: number): CanvasBounds {
    return {
        x: bounds.x - margin,
        y: bounds.y - margin,
        width: bounds.width + margin * 2,
        height: bounds.height + margin * 2,
    };
}

function isPointInBounds(point: CanvasPoint, bounds: CanvasBounds): boolean {
    return point.x >= bounds.x && point.y >= bounds.y && point.x <= bounds.x + bounds.width && point.y <= bounds.y + bounds.height;
}

function isBoundsIntersecting(a: CanvasBounds, b: CanvasBounds): boolean {
    return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

function getSegmentDistance(point: CanvasPoint, a: CanvasPoint, b: CanvasPoint): number {
    const dx = b.x - a.x, dy = b.y - a.y;
    const ratio = dx || dy ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy))) : 0;

    return Math.hypot(point.x - a.x - ratio * dx, point.y - a.y - ratio * dy);
}

function getClosestSegmentPoint(point: CanvasPoint, a: CanvasPoint, b: CanvasPoint): CanvasPoint {
    const dx = b.x - a.x, dy = b.y - a.y;
    const ratio = dx || dy ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy))) : 0;

    return {
        x: a.x + ratio * dx,
        y: a.y + ratio * dy,
    };
}

function getEllipseDistance(point: CanvasPoint, width: number, height: number): number {
    const major = Math.max(width, height) / 2, minor = Math.min(width, height) / 2;
    const x = Math.abs(width >= height ? point.x - width / 2 : point.y - height / 2);
    const y = Math.abs(width >= height ? point.y - height / 2 : point.x - width / 2);

    if (major === minor) {
        return Math.abs(Math.hypot(x, y) - major);
    }

    if (!x) return Math.abs(y - minor);

    const difference = (major - minor) * (major + minor);

    if (!y) {
        if (major * x >= difference) {
            return Math.abs(x - major);
        }

        const closestX = major * major * x / difference;

        return Math.hypot(closestX - x, minor * Math.sqrt(Math.max(0, 1 - (closestX / major) ** 2)));
    }

    // Bisect the ellipse's normal equation. Using t + minor² avoids cancellation near the minor-axis pole.
    // Derivation: https://www.geometrictools.com/Documentation/DistancePointEllipseEllipsoid.pdf
    let lower = minor * y;
    let upper = Math.hypot(x / major, y / minor) < 1 ? minor * minor : Math.hypot(major * x, minor * y);

    for (let i = 0; i < 128; i++) {
        const middle = lower + (upper - lower) / 2;

        if (middle === lower || middle === upper) break;

        const nx = major * x / (middle + difference), ny = minor * y / middle;

        if (nx * nx + ny * ny > 1) {
            lower = middle;
        } else {
            upper = middle;
        }
    }

    const root = lower + (upper - lower) / 2;

    return Math.hypot(major * major * x / (root + difference) - x, minor * minor * y / root - y);
}

function getEllipseSegmentDistance(start: CanvasPoint, end: CanvasPoint, width: number, height: number): number {
    const rx = width / 2, ry = height / 2;
    const a = {
            x: (start.x - rx) / rx,
            y: (start.y - ry) / ry,
        }, b = {
            x: (end.x - rx) / rx,
            y: (end.y - ry) / ry,
        };

    if ((Math.hypot(a.x, a.y) >= 1 || Math.hypot(b.x, b.y) >= 1) && getSegmentDistance({
        x: 0,
        y: 0,
    }, a, b) <= 1) {
        return 0;
    }

    let distance = Math.min(getEllipseDistance(start, width, height), getEllipseDistance(end, width, height));
    const length = Math.hypot(end.x - start.x, end.y - start.y);

    if (!length) return distance;

    // An interior closest pair has an ellipse normal perpendicular to the segment.
    const nx = (start.y - end.y) / length, ny = (end.x - start.x) / length;
    const denominator = Math.hypot(rx * nx, ry * ny);
    const x = rx * rx * nx / denominator, y = ry * ry * ny / denominator;

    for (const sign of [-1, 1]) {
        distance = Math.min(distance, getSegmentDistance({
            x: rx + sign * x,
            y: ry + sign * y,
        }, start, end));
    }

    return distance;
}

function isPointInPolygon(point: CanvasPoint, polygon: CanvasPoint[]): boolean {
    let inside = false;

    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i], b = polygon[j];

        if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) {
            inside = !inside;
        }
    }

    return inside;
}

function isSegmentIntersecting(a: CanvasPoint, b: CanvasPoint, c: CanvasPoint, d: CanvasPoint): boolean {
    function getCross(p: CanvasPoint, q: CanvasPoint, r: CanvasPoint) {
        return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    }

    const abC = getCross(a, b, c), abD = getCross(a, b, d), cdA = getCross(c, d, a), cdB = getCross(c, d, b);

    if (abC * abD < 0 && cdA * cdB < 0) return true;

    return (Math.abs(abC) < 1e-8 && getSegmentDistance(c, a, b) < 1e-8) || (Math.abs(abD) < 1e-8 && getSegmentDistance(d, a, b) < 1e-8) || (Math.abs(cdA) < 1e-8 && getSegmentDistance(a, c, d) < 1e-8) || (Math.abs(cdB) < 1e-8 && getSegmentDistance(b, c, d) < 1e-8);
}

function getSegmentSeparation(a: CanvasPoint, b: CanvasPoint, c: CanvasPoint, d: CanvasPoint): number {
    return isSegmentIntersecting(a, b, c, d) ? 0 : Math.min(getSegmentDistance(a, c, d), getSegmentDistance(b, c, d), getSegmentDistance(c, a, b), getSegmentDistance(d, a, b));
}

function isPathHitBySegment(points: CanvasPoint[], start: CanvasPoint, end: CanvasPoint, radius: number, closed: boolean): boolean {
    if (closed && (isPointInPolygon(start, points) || isPointInPolygon(end, points))) {
        return true;
    }

    const count = closed ? points.length : points.length - 1;

    for (let i = 0; i < count; i++) {
        if (getSegmentSeparation(start, end, points[i], points[(i + 1) % points.length]) <= radius) {
            return true;
        }
    }

    return false;
}

function getStrokeSegmentPolygon(a: CanvasPoint, b: CanvasPoint, radiusA: number, radiusB: number): CanvasPoint[] {
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (b.y - a.y) / length, ny = (a.x - b.x) / length;

    return [
        {
            x: a.x + nx * radiusA,
            y: a.y + ny * radiusA,
        },
        {
            x: b.x + nx * radiusB,
            y: b.y + ny * radiusB,
        },
        {
            x: b.x - nx * radiusB,
            y: b.y - ny * radiusB,
        },
        {
            x: a.x - nx * radiusA,
            y: a.y - ny * radiusA,
        },
    ];
}

function getShapePolygon(shape: CanvasShape): CanvasPoint[] {
    return getLocalShapePolygon(shape).map(function (point) {
        return getWorldPoint(shape, point);
    });
}

function getLocalShapePolygon(shape: CanvasShape): CanvasPoint[] {
    const w = shape.width, h = shape.height;
    let points: CanvasPoint[];

    if (shape.type === "polygon") {
        points = shape.points;
    } else if (shape.type === "diamond") {
        points = [
            {
                x: w / 2,
                y: 0,
            },
            {
                x: w,
                y: h / 2,
            },
            {
                x: w / 2,
                y: h,
            },
            {
                x: 0,
                y: h / 2,
            },
        ];
    } else if (shape.type === "triangle") {
        points = [
            {
                x: w / 2,
                y: 0,
            },
            {
                x: w,
                y: h,
            },
            {
                x: 0,
                y: h,
            },
        ];
    } else if (shape.type === "ellipse") {
        points = Array.from(
            {
                length: 48,
            },
            function (_, i) {
                return ({
                    x: w / 2 + Math.cos(i * Math.PI / 24) * w / 2,
                    y: h / 2 + Math.sin(i * Math.PI / 24) * h / 2,
                });
            },
        );
    } else {
        points = getBoundsCorners({
            x: 0,
            y: 0,
            width: w,
            height: h,
        });
    }

    return points;
}

function getSegmentIntersectionPoints(a: CanvasPoint, b: CanvasPoint, c: CanvasPoint, d: CanvasPoint, tolerance: number): CanvasPoint[] {
    const dx = b.x - a.x, dy = b.y - a.y, ex = d.x - c.x, ey = d.y - c.y;
    const length = Math.hypot(dx, dy), edgeLength = Math.hypot(ex, ey);

    if (length <= tolerance || edgeLength <= tolerance) {
        return [];
    }

    const cross = dx * ey - dy * ex;

    if (Math.abs(cross) <= tolerance * Math.max(length, edgeLength)) {
        if (Math.abs(getLineSide(c, a, b)) > tolerance || Math.abs(getLineSide(d, a, b)) > tolerance) {
            return [];
        }

        const contacts: CanvasPoint[] = [];

        for (const point of [a, b, c, d]) {
            if (getSegmentDistance(point, a, b) <= tolerance && getSegmentDistance(point, c, d) <= tolerance && contacts.every(function (other) { return Math.hypot(point.x - other.x, point.y - other.y) > tolerance; })) {
                contacts.push({
                    x: point.x,
                    y: point.y,
                });
            }
        }

        return contacts;
    }

    const ax = c.x - a.x, ay = c.y - a.y;
    const position = (ax * ey - ay * ex) / cross, edgePosition = (ax * dy - ay * dx) / cross;

    if (position < -tolerance / length || position > 1 + tolerance / length || edgePosition < -tolerance / edgeLength || edgePosition > 1 + tolerance / edgeLength) {
        return [];
    }

    if (position <= tolerance / length) {
        return [
            {
                x: a.x,
                y: a.y,
            },
        ];
    }

    if (position >= 1 - tolerance / length) {
        return [
            {
                x: b.x,
                y: b.y,
            },
        ];
    }

    if (edgePosition <= tolerance / edgeLength) {
        return [
            {
                x: c.x,
                y: c.y,
            },
        ];
    }

    if (edgePosition >= 1 - tolerance / edgeLength) {
        return [
            {
                x: d.x,
                y: d.y,
            },
        ];
    }

    return [
        {
            x: a.x + dx * position,
            y: a.y + dy * position,
        },
    ];
}

function hasLinePolygonInterior(start: CanvasPoint, end: CanvasPoint, polygon: CanvasPoint[], budget: CanvasOverlapBudget): boolean | null {
    const tolerance = getGeometryTolerance(polygon.concat(start, end));
    const dx = end.x - start.x, dy = end.y - start.y, lengthSquared = dx * dx + dy * dy;

    if (lengthSquared <= tolerance * tolerance) {
        return false;
    }

    const positions = [0, 1];

    for (let index = 0; index < polygon.length; index++) {
        if (--budget.remaining < 0) return null;

        for (const point of getSegmentIntersectionPoints(start, end, polygon[index], polygon[(index + 1) % polygon.length], tolerance)) {
            positions.push(Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared)));
        }
    }

    positions.sort(function (a, b) { return a - b; });

    const parameterTolerance = tolerance / Math.sqrt(lengthSquared);

    for (let index = 1; index < positions.length; index++) {
        if (positions[index] - positions[index - 1] <= parameterTolerance) {
            continue;
        }

        const position = (positions[index] + positions[index - 1]) / 2;
        const point = {
            x: start.x + dx * position,
            y: start.y + dy * position,
        };

        if ((budget.remaining -= polygon.length * 2) < 0) {
            return null;
        }

        if (isPointInPolygon(point, polygon) && polygon.every(function (vertex, edge) { return getSegmentDistance(point, vertex, polygon[(edge + 1) % polygon.length]) > tolerance; })) {
            return true;
        }
    }

    return false;
}

function getLineTopology(segments: CanvasLineSegment[], lineId: string, budget: CanvasOverlapBudget): CanvasLineTopology | null {
    if (segments.length * segments.length > budget.remaining) {
        return null;
    }

    const tolerance = getGeometryTolerance(segments.flatMap(function (segment) { return [segment.start, segment.end]; }));
    const nodes = segments.map(function (segment) { return [segment.start, segment.end]; });
    const bounds = segments.map(function (segment) { return getExpandedBounds(getPointBounds([segment.start, segment.end]), tolerance); });

    for (let index = 0; index < segments.length; index++) {
        for (let other = index + 1; other < segments.length; other++) {
            if (--budget.remaining < 0) return null;

            if (!isBoundsIntersecting(bounds[index], bounds[other])) {
                continue;
            }

            const first = segments[index], second = segments[other];
            const contacts = getSegmentIntersectionPoints(first.start, first.end, second.start, second.end, tolerance);

            nodes[index].push(...contacts);
            nodes[other].push(...contacts);
        }
    }

    // Split every connected edge at its intersections before walking the new bounded faces.
    const vertices: CanvasPoint[] = [];
    const edges: CanvasLineGraphEdge[] = [];
    const byEndpoints = new Map<string, number>();

    for (let index = 0; index < segments.length; index++) {
        const segment = segments[index];
        const dx = segment.end.x - segment.start.x, dy = segment.end.y - segment.start.y;

        nodes[index].sort(function (a, b) { return (a.x - b.x) * dx + (a.y - b.y) * dy; });

        let previous = -1;

        for (const point of nodes[index]) {
            let vertex = -1;

            for (let current = 0; current < vertices.length; current++) {
                if (--budget.remaining < 0) return null;

                if (Math.hypot(point.x - vertices[current].x, point.y - vertices[current].y) <= tolerance) {
                    vertex = current;
                    break;
                }
            }

            if (vertex < 0) {
                vertex = vertices.length;

                vertices.push({
                    x: point.x,
                    y: point.y,
                });
            }

            if (vertex === previous) continue;

            if (previous >= 0) {
                const key = previous < vertex ? `${previous}:${vertex}` : `${vertex}:${previous}`;
                let edge = byEndpoints.get(key);

                if (edge === undefined) {
                    edge = edges.length;

                    byEndpoints.set(key, edge);
                    edges.push({
                        start: previous,
                        end: vertex,
                        sources: new Set(),
                        boundaries: new Set(),
                    });
                }

                (segment.boundary ? edges[edge].boundaries : edges[edge].sources).add(segment.shapeId);
            }

            previous = vertex;
        }
    }

    const outgoing = vertices.map(function () { return [] as number[]; });

    edges.forEach(function (edge, index) {
        outgoing[edge.start].push(index);
        outgoing[edge.end].push(index);
    });
    outgoing.forEach(function (entries, vertex) {
        entries.sort(function (a, b) {
            const first = vertices[edges[a].start === vertex ? edges[a].end : edges[a].start];
            const second = vertices[edges[b].start === vertex ? edges[b].end : edges[b].start];

            return Math.atan2(first.y - vertices[vertex].y, first.x - vertices[vertex].x) - Math.atan2(second.y - vertices[vertex].y, second.x - vertices[vertex].x);
        });
    });

    // The preceding outgoing angle keeps each walk on one face; backtracking removes dangling tails.
    const visited = new Set<string>();
    const faces: CanvasLineFace[] = [];

    for (let firstEdge = 0; firstEdge < edges.length; firstEdge++) {
        if (!edges[firstEdge].sources.has(lineId)) continue;

        for (const firstVertex of [edges[firstEdge].start, edges[firstEdge].end]) {
            if (visited.has(`${firstEdge}:${firstVertex}`)) {
                continue;
            }

            const walk: CanvasLineGraphStep[] = [];
            let edgeIndex = firstEdge, vertex = firstVertex;

            while (!visited.has(`${edgeIndex}:${vertex}`)) {
                if (--budget.remaining < 0) return null;

                visited.add(`${edgeIndex}:${vertex}`);

                const edge = edges[edgeIndex];
                const end = edge.start === vertex ? edge.end : edge.start;
                const previous = walk.at(-1);

                if (previous && previous.start === end && previous.end === vertex) {
                    walk.pop();
                } else {
                    walk.push({
                        edge: edgeIndex,
                        start: vertex,
                        end: end,
                    });
                }

                const adjacent = outgoing[end];

                if ((budget.remaining -= adjacent.length) < 0) {
                    return null;
                }

                edgeIndex = adjacent[(adjacent.indexOf(edgeIndex) + adjacent.length - 1) % adjacent.length];
                vertex = end;
            }

            if (edgeIndex !== firstEdge || vertex !== firstVertex) {
                continue;
            }

            while (walk.length > 1 && walk[0].start === walk[walk.length - 1].end && walk[0].end === walk[walk.length - 1].start) {
                walk.shift();
                walk.pop();
            }

            if (walk.length < 3 || !walk.some(function (step) { return edges[step.edge].sources.has(lineId); }) || new Set(walk.map(function (step) { return step.start; })).size !== walk.length) {
                continue;
            }

            const points = walk.map(function (step) { return vertices[step.start]; });
            const faceBounds = getPointBounds(points);

            if (getPolygonArea(points) <= tolerance * Math.max(faceBounds.width, faceBounds.height, tolerance)) {
                continue;
            }

            if ((budget.remaining -= points.length * points.length) < 0) {
                return null;
            }

            if (!isValidPolygon(points, tolerance)) {
                continue;
            }

            for (let index = points.length - 1; index >= 0 && points.length > 3; index--) {
                if (getSegmentDistance(points[index], points[(index + points.length - 1) % points.length], points[(index + 1) % points.length]) <= tolerance) {
                    points.splice(index, 1);
                }
            }

            const boundaries = new Set<string>();

            for (const step of walk) {
                for (const id of edges[step.edge].boundaries) boundaries.add(id);
            }

            faces.push({
                points: points,
                edges: walk.map(function (step) { return step.edge; }),
                boundaries: boundaries,
            });
        }
    }

    return {
        vertices: vertices,
        edges: edges,
        faces: faces,
    };
}

function getLineRemainders(shape: CanvasShape, topology: CanvasLineTopology, consumed: Set<number>): CanvasPoint[][] {
    const start = getWorldPoint(shape, shape.points[0]), end = getWorldPoint(shape, shape.points[1]);
    const dx = end.x - start.x, dy = end.y - start.y, lengthSquared = dx * dx + dy * dy;
    const tolerance = getGeometryTolerance([start, end]) / Math.sqrt(lengthSquared);
    const intervals = topology.edges
        .flatMap(function (edge, index) {
            if (!edge.sources.has(shape.id) || consumed.has(index)) {
                return [];
            }

            const points = [topology.vertices[edge.start], topology.vertices[edge.end]];
            const positions = points.map(function (point) { return ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared; });

            if (positions[0] > positions[1]) {
                positions.reverse();
                points.reverse();
            }

            return [
                {
                    from: positions[0],
                    to: positions[1],
                    points: points,
                },
            ];
        })
        .sort(function (a, b) { return a.from - b.from; });
    const result: typeof intervals = [];

    for (const interval of intervals) {
        const previous = result.at(-1);

        if (previous && interval.from <= previous.to + tolerance) {
            previous.to = interval.to;
            previous.points[1] = interval.points[1];
        } else {
            result.push(interval);
        }
    }

    return result.map(function (interval) { return interval.points; });
}

function getGeometryTolerance(points: CanvasPoint[]): number {
    let scale = 1;

    for (const point of points) {
        scale = Math.max(scale, Math.abs(point.x), Math.abs(point.y));
    }

    return Math.max(1e-8, scale * Number.EPSILON * 64);
}

function isOverlapShape(shape: CanvasShape | undefined): shape is CanvasShape {
    return shape?.type === "polygon" || shape?.type === "ellipse";
}

function hasSameOverlapGeometry(shape: CanvasShape, previous: CanvasShape | undefined): boolean {
    return previous?.type === shape.type && shape.x === previous.x && shape.y === previous.y && shape.width === previous.width && shape.height === previous.height && shape.rotation === previous.rotation && (shape.type === "ellipse" || shape.points === previous.points || (shape.points.length === previous.points.length && shape.points.every(function (point, index) {
        return point.x === previous.points[index].x && point.y === previous.points[index].y;
    })));
}

function getEllipseUnitVector(ellipse: CanvasEllipseGeometry, point: CanvasPoint): CanvasPoint {
    return {
        x: (point.x * ellipse.axisX.x + point.y * ellipse.axisX.y) / (ellipse.radiusX * ellipse.radiusX),
        y: (point.x * ellipse.axisY.x + point.y * ellipse.axisY.y) / (ellipse.radiusY * ellipse.radiusY),
    };
}

function getEllipseVector(ellipse: CanvasEllipseGeometry, angle: number): CanvasPoint {
    return {
        x: ellipse.axisX.x * Math.cos(angle) + ellipse.axisY.x * Math.sin(angle),
        y: ellipse.axisX.y * Math.cos(angle) + ellipse.axisY.y * Math.sin(angle),
    };
}

function getPolynomialValue(coefficients: number[], value: number): number {
    let result = 0;

    for (let index = coefficients.length - 1; index >= 0; index--) result = result * value + coefficients[index];

    return result;
}

function getPolynomialRoots(coefficients: number[], start: number, end: number, budget: CanvasOverlapBudget): number[] | null {
    const scale = Math.max(...coefficients.map(Math.abs));

    if (!Number.isFinite(scale)) return null;
    if (!scale) return [];

    coefficients = coefficients.map(function (value) { return value / scale; });
    while (coefficients.length > 1 && coefficients.at(-1) === 0) coefficients.pop();
    if (coefficients.length === 1) return [];

    const critical = getPolynomialRoots(coefficients
        .slice(1)
        .map(function (value, index) { return value * (index + 1); }), start, end, budget);

    if (!critical) return null;

    const positions = [start, ...critical, end];
    const roots: number[] = [];

    // Derivative roots partition a polynomial into monotone intervals, including tangent contacts.
    for (const position of positions) {
        if (--budget.remaining < 0) return null;

        if (Math.abs(getPolynomialValue(coefficients, position)) <= Number.EPSILON * 64) {
            roots.push(position);
        }
    }

    for (let index = 1; index < positions.length; index++) {
        let left = positions[index - 1], right = positions[index];
        let leftValue = getPolynomialValue(coefficients, left);
        const rightValue = getPolynomialValue(coefficients, right);

        if (!leftValue || !rightValue || (leftValue > 0) === (rightValue > 0)) {
            continue;
        }

        for (let iteration = 0; iteration < 56; iteration++) {
            if (--budget.remaining < 0) return null;

            const middle = left + (right - left) / 2;

            if (middle === left || middle === right) break;

            const value = getPolynomialValue(coefficients, middle);

            if (!value) {
                left = middle;
                right = middle;
                break;
            }

            if ((value > 0) === (leftValue > 0)) {
                left = middle;
                leftValue = value;
            } else {
                right = middle;
            }
        }

        roots.push(left + (right - left) / 2);
    }

    return roots.sort(function (a, b) { return a - b; });
}

function getOverlapAreaSum(parts: number[], maximum: number): number | null {
    let area = 0, correction = 0;

    for (const part of parts) {
        const value = part - correction;
        const sum = area + value;

        correction = (sum - area) - value;
        area = sum;
    }

    return Number.isFinite(area) ? Math.max(0, Math.min(maximum, area)) : null;
}

function getEllipsePolygonOverlapArea(ellipse: CanvasEllipseGeometry, polygon: CanvasPolygonGeometry, budget: CanvasOverlapBudget): number | null {
    if ((budget.remaining -= polygon.points.length) < 0) {
        return null;
    }

    const points = polygon.points.map(function (point) {
        return {
            x: point.x - ellipse.center.x,
            y: point.y - ellipse.center.y,
        };
    });
    const polygonArea = getPolygonArea(points);

    if (polygonArea < 0) points.reverse();

    const angles = [0, Math.PI * 2];
    const parts: number[] = [];

    for (let index = 0; index < points.length; index++) {
        const start = points[index], end = points[(index + 1) % points.length];
        const a = getEllipseUnitVector(ellipse, start);
        const d = getEllipseUnitVector(ellipse, {
            x: end.x - start.x,
            y: end.y - start.y,
        });
        const length = Math.hypot(d.x, d.y);
        const distance = (a.x * d.y - a.y * d.x) / length;
        const nearest = -(a.x * (d.x / length) + a.y * (d.y / length)) / length;
        const half = Math.sqrt(Math.max(0, 1 - distance * distance)) / length;
        const roots = Math.abs(distance) <= 1 ? [nearest - half, nearest + half].filter(function (position) { return position >= 0 && position <= 1; }) : [];

        for (const root of roots) {
            const angle = Math.atan2(a.y + root * d.y, a.x + root * d.x);

            angles.push(angle < 0 ? angle + Math.PI * 2 : angle);
        }

        const positions = [0, ...roots, 1];

        for (let part = 1; part < positions.length; part++) {
            if (--budget.remaining < 0) return null;

            const middle = (positions[part - 1] + positions[part]) / 2;

            if (Math.hypot(a.x + middle * d.x, a.y + middle * d.y) >= 1) {
                continue;
            }

            parts.push((start.x * end.y - start.y * end.x) * (positions[part] - positions[part - 1]) / 2);
        }
    }

    angles.sort(function (a, b) { return a - b; });

    // Green's theorem integrates the retained straight edges and true ellipse arcs, including concave rings.
    for (let index = 1; index < angles.length; index++) {
        if (angles[index] <= angles[index - 1]) continue;

        if ((budget.remaining -= points.length) < 0) {
            return null;
        }

        if (isPointInPolygon(getEllipseVector(ellipse, (angles[index - 1] + angles[index]) / 2), points)) {
            parts.push(ellipse.radiusX * ellipse.radiusY * (angles[index] - angles[index - 1]) / 2);
        }
    }

    return getOverlapAreaSum(parts, Math.min(Math.abs(polygonArea), Math.PI * ellipse.radiusX * ellipse.radiusY));
}

function getEllipseOverlapArea(first: CanvasEllipseGeometry, second: CanvasEllipseGeometry, budget: CanvasOverlapBudget): number | null {
    if (first.radiusX * first.radiusY > second.radiusX * second.radiusY) {
        return getEllipseOverlapArea(second, first, budget);
    }

    const center = getEllipseUnitVector(second, {
        x: first.center.x - second.center.x,
        y: first.center.y - second.center.y,
    });
    const axisX = getEllipseUnitVector(second, first.axisX), axisY = getEllipseUnitVector(second, first.axisY);
    const maximum = Math.PI * Math.min(first.radiusX * first.radiusY, second.radiusX * second.radiusY);

    if (Math.hypot(center.x, center.y) <= Number.EPSILON * 64 && Math.abs(Math.hypot(axisX.x, axisX.y) - 1) <= Number.EPSILON * 64 && Math.abs(Math.hypot(axisY.x, axisY.y) - 1) <= Number.EPSILON * 64 && Math.abs(axisX.x * axisY.x + axisX.y * axisY.y) <= Number.EPSILON * 64) {
        return maximum;
    }

    const firstAngles = [0, Math.PI * 2], secondAngles = [0, Math.PI * 2];

    // Two bounded tangent-half-angle charts avoid infinite roots at the ellipse's parameter seam.
    for (const sign of [1, -1]) {
        const x = [center.x + sign * axisX.x, 2 * sign * axisY.x, center.x - sign * axisX.x];
        const y = [center.y + sign * axisX.y, 2 * sign * axisY.y, center.y - sign * axisX.y];
        const coefficients = [-1, 0, -2, 0, -1];

        for (let a = 0; a < 3; a++) {
            for (let b = 0; b < 3; b++) coefficients[a + b] += x[a] * x[b] + y[a] * y[b];
        }

        const roots = getPolynomialRoots(coefficients, -1, 1, budget);

        if (!roots) return null;

        for (const root of roots) {
            const angle = 2 * Math.atan(root) + (sign < 0 ? Math.PI : 0);

            firstAngles.push(angle < 0 ? angle + Math.PI * 2 : angle);

            const other = Math.atan2(center.y + axisX.y * Math.cos(angle) + axisY.y * Math.sin(angle), center.x + axisX.x * Math.cos(angle) + axisY.x * Math.sin(angle));

            secondAngles.push(other < 0 ? other + Math.PI * 2 : other);
        }
    }

    const parts: number[] = [];

    for (const [ellipse, other, angles] of [
        [first, second, firstAngles],
        [second, first, secondAngles],
    ] as const) {
        angles.sort(function (a, b) { return a - b; });

        const offset = {
            x: ellipse.center.x - first.center.x,
            y: ellipse.center.y - first.center.y,
        };

        for (let index = 1; index < angles.length; index++) {
            if (--budget.remaining < 0) return null;

            const start = angles[index - 1], end = angles[index];

            if (end <= start) continue;

            const middle = (start + end) / 2;
            const vector = getEllipseVector(ellipse, middle);
            const point = getEllipseUnitVector(other, {
                x: ellipse.center.x - other.center.x + vector.x,
                y: ellipse.center.y - other.center.y + vector.y,
            });

            if (Math.hypot(point.x, point.y) >= 1) continue;

            const sine = Math.sin((end - start) / 2);

            parts.push(ellipse.radiusX * ellipse.radiusY * (end - start) / 2 - (offset.x * ellipse.axisX.y - offset.y * ellipse.axisX.x) * Math.sin(middle) * sine + (offset.x * ellipse.axisY.y - offset.y * ellipse.axisY.x) * Math.cos(middle) * sine);
        }
    }

    return getOverlapAreaSum(parts, maximum);
}

function getPolygonOverlapArea(first: CanvasPolygonGeometry, second: CanvasPolygonGeometry, budget: CanvasOverlapBudget): number | null {
    const left = Math.max(first.bounds.x, second.bounds.x), right = Math.min(first.bounds.x + first.bounds.width, second.bounds.x + second.bounds.width);
    const top = Math.max(first.bounds.y, second.bounds.y), bottom = Math.min(first.bounds.y + first.bounds.height, second.bounds.y + second.bounds.height);

    if (right <= left || bottom <= top) return 0;

    const origin = {
        x: left,
        y: top,
    };
    const firstPoints = first.points.map(function (point) {
        return {
            x: point.x - origin.x,
            y: point.y - origin.y,
        };
    });
    const secondPoints = second.points.map(function (point) {
        return {
            x: point.x - origin.x,
            y: point.y - origin.y,
        };
    });
    const firstEdges = firstPoints
        .map(function (point, index) {
            return {
                start: point,
                end: firstPoints[(index + 1) % firstPoints.length],
            };
        })
        .filter(function (edge) { return edge.start.x !== edge.end.x; });
    const secondEdges = secondPoints
        .map(function (point, index) {
            return {
                start: point,
                end: secondPoints[(index + 1) % secondPoints.length],
            };
        })
        .filter(function (edge) { return edge.start.x !== edge.end.x; });
    const width = right - left;
    const positions = [0, width];

    for (const point of firstPoints.concat(secondPoints)) {
        if (point.x > 0 && point.x < width) {
            positions.push(point.x);
        }
    }

    // Between vertex and edge-crossing x coordinates, the shared vertical spans vary linearly.
    // Integrating their midpoint lengths gives the intersection area, including concave rings.
    for (const a of firstEdges) {
        for (const b of secondEdges) {
            if (--budget.remaining < 0) return null;

            if (Math.max(a.start.x, a.end.x) <= Math.min(b.start.x, b.end.x) || Math.max(b.start.x, b.end.x) <= Math.min(a.start.x, a.end.x) || Math.max(a.start.y, a.end.y) < Math.min(b.start.y, b.end.y) || Math.max(b.start.y, b.end.y) < Math.min(a.start.y, a.end.y)) {
                continue;
            }

            const ax = a.end.x - a.start.x, ay = a.end.y - a.start.y;
            const bx = b.end.x - b.start.x, by = b.end.y - b.start.y;
            const cross = ax * by - ay * bx;

            if (cross === 0) continue;

            const dx = b.start.x - a.start.x, dy = b.start.y - a.start.y;
            const alongA = (dx * by - dy * bx) / cross, alongB = (dx * ay - dy * ax) / cross;

            if (alongA <= 0 || alongA >= 1 || alongB <= 0 || alongB >= 1) {
                continue;
            }

            const x = a.start.x + ax * alongA;

            if (x > 0 && x < width) positions.push(x);
        }
    }

    positions.sort(function (a, b) { return a - b; });

    let area = 0, correction = 0;

    for (let index = 1; index < positions.length; index++) {
        const start = positions[index - 1], end = positions[index];

        if (end <= start) continue;

        budget.remaining -= firstEdges.length + secondEdges.length;
        if (budget.remaining < 0) return null;

        const x = start + (end - start) / 2;
        const firstYs: number[] = [], secondYs: number[] = [];

        for (const [edges, ys] of [
            [firstEdges, firstYs],
            [secondEdges, secondYs],
        ] as const) {
            for (const edge of edges) {
                if (x <= Math.min(edge.start.x, edge.end.x) || x >= Math.max(edge.start.x, edge.end.x)) {
                    continue;
                }

                ys.push(edge.start.y + (edge.end.y - edge.start.y) * ((x - edge.start.x) / (edge.end.x - edge.start.x)));
            }

            ys.sort(function (a, b) { return a - b; });

            if (ys.length % 2) return null;
        }

        let firstIndex = 0, secondIndex = 0, length = 0;

        while (firstIndex < firstYs.length && secondIndex < secondYs.length) {
            const upper = Math.min(firstYs[firstIndex + 1], secondYs[secondIndex + 1]);
            const lower = Math.max(firstYs[firstIndex], secondYs[secondIndex]);

            length += Math.max(0, upper - lower);

            if (firstYs[firstIndex + 1] < secondYs[secondIndex + 1]) {
                firstIndex += 2;
            } else {
                secondIndex += 2;
            }
        }
        const slice = length * (end - start) - correction;
        const sum = area + slice;

        correction = (sum - area) - slice;
        area = sum;
    }

    return area;
}

function getPolygonArea(points: CanvasPoint[]): number {
    const origin = points[0];
    let area = 0;

    for (let i = 1; i + 1 < points.length; i++) {
        area += (points[i].x - origin.x) * (points[i + 1].y - origin.y) - (points[i].y - origin.y) * (points[i + 1].x - origin.x);
    }

    return area / 2;
}

function getLineSide(point: CanvasPoint, start: CanvasPoint, end: CanvasPoint): number {
    const length = Math.hypot(end.x - start.x, end.y - start.y);

    return length ? ((end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x)) / length : 0;
}

function isPolygonEdgeIntersection(a: CanvasPoint, b: CanvasPoint, c: CanvasPoint, d: CanvasPoint, tolerance: number): boolean {
    const sideC = getLineSide(c, a, b), sideD = getLineSide(d, a, b);
    const sideA = getLineSide(a, c, d), sideB = getLineSide(b, c, d);

    if (((sideC > tolerance && sideD < -tolerance) || (sideC < -tolerance && sideD > tolerance)) && ((sideA > tolerance && sideB < -tolerance) || (sideA < -tolerance && sideB > tolerance))) {
        return true;
    }

    return getSegmentDistance(a, c, d) <= tolerance || getSegmentDistance(b, c, d) <= tolerance || getSegmentDistance(c, a, b) <= tolerance || getSegmentDistance(d, a, b) <= tolerance;
}

function isValidPolygon(points: CanvasPoint[], tolerance = getGeometryTolerance(points)): boolean {
    if (points.length < 3) return false;

    const bounds = getPointBounds(points);

    if (Math.abs(getPolygonArea(points)) <= tolerance * Math.max(bounds.width, bounds.height, tolerance)) {
        return false;
    }

    const edges = points
        .map(function (point, index) {
            const end = points[(index + 1) % points.length];

            return {
                start: point,
                end: end,
                index: index,
                left: Math.min(point.x, end.x),
                right: Math.max(point.x, end.x),
                top: Math.min(point.y, end.y),
                bottom: Math.max(point.y, end.y),
            };
        })
        .sort(function (a, b) {
            return a.left - b.left;
        });
    let active: typeof edges = [];

    for (const edge of edges) {
        if (Math.hypot(edge.end.x - edge.start.x, edge.end.y - edge.start.y) <= tolerance) {
            return false;
        }

        const previous = points[(edge.index + points.length - 1) % points.length];

        if (Math.abs(getLineSide(previous, edge.start, edge.end)) <= tolerance && (previous.x - edge.start.x) * (edge.end.x - edge.start.x) + (previous.y - edge.start.y) * (edge.end.y - edge.start.y) > tolerance * tolerance) {
            return false;
        }

        active = active.filter(function (candidate) {
            return candidate.right >= edge.left - tolerance;
        });

        for (const candidate of active) {
            if (Math.abs(candidate.index - edge.index) === 1 || Math.abs(candidate.index - edge.index) === points.length - 1 || candidate.bottom < edge.top - tolerance || candidate.top > edge.bottom + tolerance) {
                continue;
            }

            if (isPolygonEdgeIntersection(edge.start, edge.end, candidate.start, candidate.end, tolerance)) {
                return false;
            }
        }

        active.push(edge);
    }

    return true;
}

function getRebasedPolygon(shape: CanvasShape, points: CanvasPoint[]): CanvasShape {
    const bounds = getPointBounds(points);
    const width = Math.max(0.01, bounds.width), height = Math.max(0.01, bounds.height);
    const center = getWorldPoint(shape, {
        x: bounds.x + width / 2,
        y: bounds.y + height / 2,
    });

    return createShapeCopy(shape, {
        x: center.x - width / 2,
        y: center.y - height / 2,
        width: width,
        height: height,
        points: points.map(function (point) {
            return {
                x: point.x - bounds.x,
                y: point.y - bounds.y,
                pressure: 0.5,
            };
        }),
    });
}

function getMergedPolygon(polygons: CanvasPoint[][], budget: CanvasOverlapBudget): CanvasPoint[] | "invalid" | "limit" {
    const tolerance = getGeometryTolerance(polygons.flat());
    const vertices: CanvasPoint[] = [];
    const rings: number[][] = [];

    for (const polygon of polygons) {
        const ring: number[] = [];

        for (const point of getPolygonArea(polygon) < 0
            ? polygon
                    .slice()
                    .reverse()
            : polygon) {
            let vertex = -1;

            for (let index = 0; index < vertices.length; index++) {
                if (--budget.remaining < 0) return "limit";

                if (Math.hypot(point.x - vertices[index].x, point.y - vertices[index].y) <= tolerance) {
                    vertex = index;
                    break;
                }
            }

            if (vertex < 0) {
                vertex = vertices.length;

                vertices.push({
                    x: point.x,
                    y: point.y,
                });
            }

            ring.push(vertex);
        }

        if (new Set(ring).size !== ring.length) {
            return "invalid";
        }

        rings.push(ring);
    }

    // Node every boundary at existing vertices so a long edge also cancels several shorter shared edges.
    const segments = new Map<string, CanvasPolygonMergeSegment>();

    for (const ring of rings) {
        for (let index = 0; index < ring.length; index++) {
            const start = ring[index], end = ring[(index + 1) % ring.length];
            const a = vertices[start], b = vertices[end];
            const dx = b.x - a.x, dy = b.y - a.y, lengthSquared = dx * dx + dy * dy;
            const nodes = [
                {
                    vertex: start,
                    position: 0,
                },
                {
                    vertex: end,
                    position: 1,
                },
            ];

            for (let vertex = 0; vertex < vertices.length; vertex++) {
                if (--budget.remaining < 0) return "limit";

                if (vertex === start || vertex === end) {
                    continue;
                }

                const point = vertices[vertex];
                const position = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;

                if (position > 0 && position < 1 && getSegmentDistance(point, a, b) <= tolerance) {
                    nodes.push({
                        vertex: vertex,
                        position: position,
                    });
                }
            }

            nodes.sort(function (first, second) { return first.position - second.position; });

            for (let node = 1; node < nodes.length; node++) {
                const from = nodes[node - 1].vertex, to = nodes[node].vertex;

                if (Math.hypot(vertices[from].x - vertices[to].x, vertices[from].y - vertices[to].y) <= tolerance) {
                    return "invalid";
                }

                const key = from < to ? `${from}:${to}` : `${to}:${from}`;
                const previous = segments.get(key);

                if (previous) {
                    if (previous.count !== 1 || previous.start !== to || previous.end !== from) {
                        return "invalid";
                    }

                    previous.count = 2;
                } else {
                    segments.set(key, {
                        start: from,
                        end: to,
                        count: 1,
                    });
                }
            }
        }
    }

    const outgoing = new Map<number, number>();
    const incoming = new Set<number>();

    for (const segment of segments.values()) {
        if (segment.count === 2) continue;

        if (outgoing.has(segment.start) || incoming.has(segment.end)) {
            return "invalid";
        }

        outgoing.set(segment.start, segment.end);
        incoming.add(segment.end);
    }

    const start = outgoing
        .keys()
        .next().value;

    if (start === undefined || outgoing.size < 3) {
        return "invalid";
    }

    const visited = new Set<number>();
    const points: CanvasPoint[] = [];
    let current = start;

    while (!visited.has(current)) {
        visited.add(current);
        points.push(vertices[current]);

        const next = outgoing.get(current);

        if (next === undefined) return "invalid";

        current = next;
    }

    // Additional cycles indicate holes or disconnected components; branch vertices indicate self-contact.
    if (current !== start || visited.size !== outgoing.size || !isValidPolygon(points, tolerance)) {
        return "invalid";
    }

    let simplified = true;

    while (simplified && points.length > 3) {
        simplified = false;

        for (let index = 0; index < points.length; index++) {
            if (--budget.remaining < 0) return "limit";

            if (getSegmentDistance(points[index], points[(index + points.length - 1) % points.length], points[(index + 1) % points.length]) <= tolerance) {
                points.splice(index, 1);

                simplified = true;
                break;
            }
        }
    }

    if (!isValidPolygon(points, tolerance)) {
        return "invalid";
    }

    return points;
}

function getPolygonSplit(points: CanvasPoint[], start: CanvasPoint, end: CanvasPoint): CanvasPolygonSplit {
    const tolerance = getGeometryTolerance(points.concat(start, end));
    const dx = end.x - start.x, dy = end.y - start.y;
    const length = Math.hypot(dx, dy);

    if (length <= tolerance) return "incomplete";

    const parameterTolerance = tolerance / length;
    const intersections: CanvasPolygonIntersection[] = [];
    const sides = points.map(function (point) {
        const distance = getLineSide(point, start, end);

        return Math.abs(distance) <= tolerance ? 0 : distance;
    });

    for (const point of [start, end]) {
        if (isPointInPolygon(point, points) && points.every(function (vertex, index) {
            return getSegmentDistance(point, vertex, points[(index + 1) % points.length]) > tolerance;
        })) {
            return "incomplete";
        }
    }

    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        const sideA = sides[i], sideB = sides[(i + 1) % points.length];
        const positionA = ((a.x - start.x) * dx + (a.y - start.y) * dy) / (length * length);

        if (!sideA && !sideB) {
            const positionB = ((b.x - start.x) * dx + (b.y - start.y) * dy) / (length * length);

            if (Math.max(positionA, positionB) >= -parameterTolerance && Math.min(positionA, positionB) <= 1 + parameterTolerance) {
                return "ambiguous";
            }

            continue;
        }

        if (!sideA && positionA >= -parameterTolerance && positionA <= 1 + parameterTolerance) {
            const previousSide = sides[(i + points.length - 1) % points.length];

            if (!previousSide || !sideB || previousSide * sideB >= 0) {
                return "ambiguous";
            }

            intersections.push({
                point: {
                    x: a.x,
                    y: a.y,
                },
                edgeIndex: i,
                edgePosition: 0,
            });
        }

        if (sideA * sideB >= 0) continue;

        const fraction = sideA / (sideA - sideB);
        const point = {
            x: a.x + (b.x - a.x) * fraction,
            y: a.y + (b.y - a.y) * fraction,
        };
        const position = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (length * length);

        if (position >= -parameterTolerance && position <= 1 + parameterTolerance) {
            intersections.push({
                point: point,
                edgeIndex: i,
                edgePosition: fraction,
            });
        }
    }

    if (intersections.length < 2) return "incomplete";
    if (intersections.length !== 2) return "ambiguous";

    const [first, second] = intersections;

    if (Math.hypot(first.point.x - second.point.x, first.point.y - second.point.y) <= tolerance) {
        return "degenerate";
    }

    for (const fraction of [0.25, 0.5, 0.75]) {
        const point = {
            x: first.point.x + (second.point.x - first.point.x) * fraction,
            y: first.point.y + (second.point.y - first.point.y) * fraction,
        };

        if (!isPointInPolygon(point, points) || points.some(function (vertex, index) {
            return getSegmentDistance(point, vertex, points[(index + 1) % points.length]) <= tolerance;
        })) {
            return "ambiguous";
        }
    }

    const expanded: CanvasPoint[] = [];
    const indices: number[] = [];

    for (let i = 0; i < points.length; i++) {
        expanded.push({
            x: points[i].x,
            y: points[i].y,
        });

        for (const intersection of intersections) {
            if (intersection.edgeIndex !== i) continue;

            if (intersection.edgePosition > 0) {
                expanded.push(intersection.point);
            }

            indices.push(expanded.length - 1);
        }
    }

    const output: [CanvasPoint[], CanvasPoint[]] = [
        expanded.slice(indices[0], indices[1] + 1),
        expanded
            .slice(indices[1])
            .concat(expanded.slice(0, indices[0] + 1)),
    ];

    if (output.some(function (polygon) { return !isValidPolygon(polygon, tolerance); })) {
        return "degenerate";
    }

    return output;
}

// endregion

// region --- Annotation Helpers ---------------------------------------------------------------------------------------
function getAnnotationBounds(annotation: CanvasAnnotation): CanvasBounds {
    return {
        x: annotation.center.x - annotation.width / 2,
        y: annotation.center.y - annotation.height / 2,
        width: annotation.width,
        height: annotation.height,
    };
}

function getAnnotationCellKeys(bounds: CanvasBounds): string[] | null {
    const left = Math.floor(bounds.x / 128), right = Math.floor((bounds.x + bounds.width) / 128);
    const top = Math.floor(bounds.y / 128), bottom = Math.floor((bounds.y + bounds.height) / 128);

    if ((right - left + 1) * (bottom - top + 1) > 256) {
        return null;
    }

    const keys: string[] = [];

    for (let x = left; x <= right; x++) {
        for (let y = top; y <= bottom; y++) keys.push(`${x}:${y}`);
    }

    return keys;
}

function addAnnotationObstacle(index: CanvasAnnotationIndex, obstacle: CanvasAnnotationObstacle) {
    const id = index.entries.length;

    index.entries.push(obstacle);

    const keys = getAnnotationCellKeys(obstacle.bounds);

    if (!keys) {
        index.large.push(id);

        return;
    }

    for (const key of keys) {
        const bucket = index.cells.get(key);

        if (!bucket) {
            index.cells.set(key, [id]);
        } else if (bucket.length <= 512) {
            bucket.push(id);
        }
    }
}

function getAnnotationCollisionScore(bounds: CanvasBounds, index: CanvasAnnotationIndex, ownerId?: string | null): number {
    const expanded = getExpandedBounds(bounds, 4);
    const keys = getAnnotationCellKeys(expanded);
    const candidates = new Set<number>();
    let saturated = false;

    for (const id of index.large) {
        if (candidates.size >= 512) {
            saturated = true;
            break;
        }

        candidates.add(id);
    }

    if (keys) {
        for (const key of keys) {
            const bucket = index.cells.get(key);

            if (!bucket) continue;
            if (bucket.length > 512) saturated = true;

            for (const id of bucket) {
                if (candidates.size >= 512) {
                    saturated = true;
                    break;
                }

                candidates.add(id);
            }

            if (candidates.size >= 512) {
                saturated = true;
                break;
            }
        }
    } else {
        candidates.clear();

        saturated = index.entries.length > 512;

        for (let i = 0; i < Math.min(index.entries.length, 512); i++) candidates.add(i);
    }

    // Saturated searches are uncertain, never falsely declared collision-free.
    let score = saturated ? bounds.width * bounds.height : 0;
    let remainingPoints = 512;

    for (const id of candidates) {
        const obstacle = index.entries[id];

        if ((ownerId !== undefined && obstacle.shapeId === ownerId) || !isBoundsIntersecting(expanded, obstacle.bounds)) {
            continue;
        }

        if (obstacle.polygon) {
            const polygon = obstacle.polygon;

            remainingPoints -= polygon.length;

            if (remainingPoints < 0) {
                return score + bounds.width * bounds.height;
            }

            // A corner covers containment; boundary intersections cover partial overlap and enclosed polygons.
            if (isPointInPolygon({
                x: expanded.x,
                y: expanded.y,
            }, polygon) || polygon.some(function (point, i) {
                return getAnnotationSegmentOverlap(expanded, point, polygon[(i + 1) % polygon.length], obstacle.radius ?? 0) > 0;
            })) {
                score += bounds.width * bounds.height;
            }
        } else if (obstacle.start && obstacle.end) {
            score += getAnnotationSegmentOverlap(expanded, obstacle.start, obstacle.end, obstacle.radius ?? 0);
        } else {
            const width = Math.max(0, Math.min(expanded.x + expanded.width, obstacle.bounds.x + obstacle.bounds.width) - Math.max(expanded.x, obstacle.bounds.x));
            const height = Math.max(0, Math.min(expanded.y + expanded.height, obstacle.bounds.y + obstacle.bounds.height) - Math.max(expanded.y, obstacle.bounds.y));

            score += width * height;
        }
    }

    return score;
}

function getAnnotationSegmentOverlap(bounds: CanvasBounds, a: CanvasPoint, b: CanvasPoint, radius: number): number {
    const box = getExpandedBounds(bounds, radius);
    const dx = b.x - a.x, dy = b.y - a.y;
    let start = 0, end = 1;
    const directions = [-dx, dx, -dy, dy];
    const distances = [a.x - box.x, box.x + box.width - a.x, a.y - box.y, box.y + box.height - a.y];

    for (let i = 0; i < 4; i++) {
        if (Math.abs(directions[i]) < 1e-12) {
            if (distances[i] < 0) return 0;

            continue;
        }

        const ratio = distances[i] / directions[i];

        if (directions[i] < 0) {
            start = Math.max(start, ratio);
        } else {
            end = Math.min(end, ratio);
        }

        if (start > end) return 0;
    }

    return Math.max(1, (end - start) * Math.hypot(dx, dy)) * Math.max(2, radius * 2);
}

function hasAdjacentAnnotationPolygon(annotation: CanvasAnnotation, geometry: CanvasAnnotationIndex): boolean {
    if (!annotation.edge || !annotation.polygon || !annotation.normal) {
        return false;
    }

    const [start, end] = annotation.edge;
    const keys = getAnnotationCellKeys(getExpandedBounds(getPointBounds(annotation.edge), (annotation.edgeRadius ?? 0) + 1));

    if (!keys) return false;

    const nearby = new Set<number>();

    for (const id of geometry.large) {
        if (nearby.size >= 512) break;

        nearby.add(id);
    }

    for (const key of keys) {
        for (const id of geometry.cells.get(key) ?? []) {
            if (nearby.size >= 512) break;

            nearby.add(id);
        }

        if (nearby.size >= 512) break;
    }

    const length = Math.hypot(end.x - start.x, end.y - start.y);

    if (length <= 1e-9) return false;

    const tangent = {
        x: (end.x - start.x) / length,
        y: (end.y - start.y) / length,
    };

    for (const id of nearby) {
        const obstacle = geometry.entries[id];

        if (!obstacle.shapeId || obstacle.shapeId === annotation.shapeId || !obstacle.start || !obstacle.end || !obstacle.normal) {
            continue;
        }

        if (annotation.normal.x * obstacle.normal.x + annotation.normal.y * obstacle.normal.y > -1 + 1e-6) {
            continue;
        }

        const tolerance = (annotation.edgeRadius ?? 0) + (obstacle.radius ?? 0) + 1;
        const first = {
            x: obstacle.start.x - start.x,
            y: obstacle.start.y - start.y,
        };
        const last = {
            x: obstacle.end.x - start.x,
            y: obstacle.end.y - start.y,
        };

        if (Math.abs(first.x * annotation.normal.x + first.y * annotation.normal.y) > tolerance || Math.abs(last.x * annotation.normal.x + last.y * annotation.normal.y) > tolerance) {
            continue;
        }

        const a = first.x * tangent.x + first.y * tangent.y, b = last.x * tangent.x + last.y * tangent.y;

        if (Math.min(length, Math.max(a, b)) - Math.max(0, Math.min(a, b)) > 1e-6) {
            return true;
        }
    }

    return false;
}

function getAnnotationPlacements(annotations: CanvasAnnotation[], obstacles: CanvasAnnotationObstacle[], polygons: CanvasAnnotationObstacle[], previous: Map<string, CanvasPoint>): CanvasAnnotationPlacement {
    const geometry: CanvasAnnotationIndex = {
        cells: new Map(),
        large: [],
        entries: [],
    };
    const interiors: CanvasAnnotationIndex = {
        cells: new Map(),
        large: [],
        entries: [],
    };
    const occupied: CanvasAnnotationIndex = {
        cells: new Map(),
        large: [],
        entries: [],
    };
    const result: CanvasAnnotationPlacement = {
        annotations: [],
        offsets: new Map(),
    };

    for (const obstacle of obstacles) addAnnotationObstacle(geometry, obstacle);

    for (const polygon of polygons) addAnnotationObstacle(interiors, polygon);

    for (const annotation of annotations) {
        const old = previous.get(annotation.key);
        const alternatives: CanvasPoint[] = [];
        const normal = annotation.normal ?? {
            x: 0,
            y: -1,
        };

        for (const distance of [24, 48, 80]) {
            const along = Math.min(160, Math.max(distance, annotation.width / 2 + 8));

            alternatives.push(
                {
                    x: normal.x * distance,
                    y: normal.y * distance,
                },
                {
                    x: -normal.y * along,
                    y: normal.x * along,
                },
                {
                    x: normal.y * along,
                    y: -normal.x * along,
                },
                {
                    x: -normal.x * distance,
                    y: -normal.y * distance,
                },
                {
                    x: normal.x * distance - normal.y * along,
                    y: normal.y * distance + normal.x * along,
                },
                {
                    x: normal.x * distance + normal.y * along,
                    y: normal.y * distance - normal.x * along,
                },
                {
                    x: -normal.x * distance - normal.y * along,
                    y: -normal.y * distance + normal.x * along,
                },
                {
                    x: -normal.x * distance + normal.y * along,
                    y: -normal.y * distance - normal.x * along,
                },
            );
        }

        const blockedOutside = annotation.polygon && getAnnotationCollisionScore(getAnnotationBounds(annotation), interiors, annotation.shapeId) > 0;
        const inward = annotation.polygon && annotation.connectorAnchor && (blockedOutside || hasAdjacentAnnotationPolygon(annotation, geometry))
            ? {
                    x: (annotation.connectorAnchor.x - annotation.center.x) * 2,
                    y: (annotation.connectorAnchor.y - annotation.center.y) * 2,
                }
            : null;
        const origins = inward
            ? [
                    inward,
                    {
                        x: 0,
                        y: 0,
                    },
                ]
            : [
                    {
                        x: 0,
                        y: 0,
                    },
                ];
        let best = annotation, bestOffset = {
                x: 0,
                y: 0,
            }, bestScore = Infinity, bestCollision = Infinity;

        for (const origin of origins) {
            const inside = origin === inward;
            const candidates = old ? [origin, old] : [origin];

            candidates.push(...(inside
                ? alternatives.map(function (offset) {
                        return {
                            x: origin.x + offset.x,
                            y: origin.y + offset.y,
                        };
                    })
                : alternatives));

            for (const offset of candidates) {
                const candidate: CanvasAnnotation = {
                    key: annotation.key,
                    shapeId: annotation.shapeId,
                    kind: annotation.kind,
                    text: annotation.text,
                    width: annotation.width,
                    height: annotation.height,
                    color: annotation.color,
                    opacity: annotation.opacity,
                    center: {
                        x: annotation.center.x + offset.x,
                        y: annotation.center.y + offset.y,
                    },
                };

                if (Object.hasOwn(annotation, "connectorAnchor")) {
                    candidate.connectorAnchor = annotation.connectorAnchor;
                }

                if (Object.hasOwn(annotation, "connectorColor")) {
                    candidate.connectorColor = annotation.connectorColor;
                }

                if (Object.hasOwn(annotation, "normal")) {
                    candidate.normal = annotation.normal;
                }

                if (Object.hasOwn(annotation, "interior")) {
                    candidate.interior = annotation.interior;
                }

                if (Object.hasOwn(annotation, "polygon")) {
                    candidate.polygon = annotation.polygon;
                }

                if (Object.hasOwn(annotation, "edge")) {
                    candidate.edge = annotation.edge;
                }

                if (Object.hasOwn(annotation, "edgeRadius")) {
                    candidate.edgeRadius = annotation.edgeRadius;
                }

                const outside = annotation.interior && !isPointInBounds(candidate.center, annotation.interior) ? 2 : 0;
                const placementScore = outside + Math.hypot(offset.x - origin.x, offset.y - origin.y) * 0.01;

                // A clear placement rules out worse offsets without another spatial query.
                if (placementScore >= bestScore - 0.01) {
                    continue;
                }

                const bounds = getAnnotationBounds(candidate);
                const collision = getAnnotationCollisionScore(bounds, occupied) * 4 + getAnnotationCollisionScore(bounds, geometry)
                    + (annotation.edge ? getAnnotationCollisionScore(bounds, interiors, annotation.shapeId) : 0);

                // Boundary collision checks also reject boxes spanning a concave indentation.
                if (inside && (collision > 0 || !getBoundsCorners(bounds).every(function (point) { return isPointInPolygon(point, annotation.polygon!); }))) {
                    continue;
                }

                const score = collision * 1000 + placementScore;

                if (score < bestScore - 0.01) {
                    best = candidate;
                    bestOffset = offset;
                    bestScore = score;
                    bestCollision = collision;
                }

                // Reclaim the preferred anchor as soon as it clears; old offsets only break ties.
                if (collision === 0 && offset === origin) {
                    break;
                }
            }

            // Exhaust the owner's interior before considering the ordinary outward fallback.
            if (bestCollision === 0) break;
        }

        if (annotation.kind === "measurement" && bestCollision > 0 && !annotation.key.startsWith("draft:")) {
            continue;
        }

        result.annotations.push(best);
        result.offsets.set(annotation.key, bestOffset);
        addAnnotationObstacle(occupied, {
            bounds: getAnnotationBounds(best),
        });
    }

    return result;
}

// endregion

// region --- Measurement Helpers --------------------------------------------------------------------------------------
function getMeasurementUnits(system: "metric" | "imperial"): CanvasMeasurementUnit[] {
    return system === "metric" ? ["mm", "cm", "m", "km"] : ["in", "ft", "yd", "mi"];
}

function getMeasurementFactor(unit: CanvasMeasurementUnit): number {
    return {
        mm: 0.001,
        cm: 0.01,
        m: 1,
        km: 1000,
        in: 0.0254,
        ft: 0.3048,
        yd: 0.9144,
        mi: 1609.344,
    }[unit];
}

function validateMeasurement(value: unknown, ownerDocument: Document): asserts value is CanvasMeasurementConfig {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`createCanvas: measurements must be an object.`);
    }

    const measurement = value as CanvasMeasurementConfig;

    if (measurement.system !== "metric" && measurement.system !== "imperial") {
        throw new TypeError(`createCanvas: measurements.system must be metric or imperial.`);
    }

    const units = getMeasurementUnits(measurement.system);

    if (!units.includes(measurement.baseUnit) || (measurement.display !== "auto" && !units.includes(measurement.display))) {
        throw new TypeError(`createCanvas: measurements units must belong to the configured system.`);
    }

    validateNumber(measurement.unitsPerGridSpace, "unitsPerGridSpace", 1e-12, 1e12);
    validateConfigLimit(measurement.precision, "measurements.precision", 0);
    validateAnnotationText(measurement.text, ownerDocument);

    if (typeof measurement.enabled !== "boolean") {
        throw new TypeError(`createCanvas: measurements.enabled must be a boolean.`);
    }

    if (measurement.connector !== undefined) {
        validateColor(measurement.connector, "measurements.connector", ownerDocument);
    }
}

// endregion


function createShapeCopy(shape: CanvasShape, changes: Partial<CanvasShape>): CanvasShape {
    const copy: CanvasShape = {
        id: changes.id ?? shape.id,
        type: changes.type ?? shape.type,
        x: changes.x ?? shape.x,
        y: changes.y ?? shape.y,
        width: changes.width ?? shape.width,
        height: changes.height ?? shape.height,
        rotation: changes.rotation ?? shape.rotation,
        opacity: changes.opacity ?? shape.opacity,
        visible: changes.visible ?? shape.visible,
        locked: changes.locked ?? shape.locked,
        groupId: changes.groupId === undefined ? shape.groupId : changes.groupId,
        style: changes.style ?? shape.style,
        points: changes.points ?? shape.points,
        text: changes.text ?? shape.text,
        label: changes.label ?? shape.label,
        data: changes.data === undefined ? shape.data : changes.data,
        bindings: changes.bindings ?? shape.bindings,
    };

    if (Object.hasOwn(changes, "strokeSmoothing")) {
        copy.strokeSmoothing = changes.strokeSmoothing;
    } else if (Object.hasOwn(shape, "strokeSmoothing")) {
        copy.strokeSmoothing = shape.strokeSmoothing;
    }

    return copy;
}
