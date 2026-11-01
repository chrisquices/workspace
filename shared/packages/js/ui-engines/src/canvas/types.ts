export type CanvasTool = "select" | "hand" | "draw" | "eraser" | "rectangle" | "ellipse" | "diamond" | "triangle" | "line" | "arrow" | "text" | "note";

export type CanvasJson = null | boolean | number | string | CanvasJson[] | {
    [key: string]: CanvasJson;
};

export type CanvasHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "start" | "end" | "rotate";

export type CanvasInteraction = "idle" | "drawing" | "creating" | "dragging" | "resizing" | "rotating" | "selecting" | "erasing" | "panning" | "pinching" | "arrow-drawing" | "line-drawing" | "vertex-editing" | "vertex-dragging";

export interface CanvasPoint {
    x: number;
    y: number;
}

export interface CanvasStrokePoint extends CanvasPoint {
    pressure: number;
}

export interface CanvasBounds extends CanvasPoint {
    width: number;
    height: number;
}

/** Translation is in viewport CSS pixels; document coordinates are independent of device pixel ratio. */
export interface CanvasCamera extends CanvasPoint {
    zoom: number;
}

export type CanvasMeasurementUnit = "mm" | "cm" | "m" | "km" | "in" | "ft" | "yd" | "mi";

export interface CanvasMeasurementConfig {
    system: "metric" | "imperial";
    baseUnit: CanvasMeasurementUnit;
    unitsPerGridSpace: number;
    display: "auto" | CanvasMeasurementUnit;

    /** Defaults to true. Disabling labels retains measurement and conversion APIs. */
    labels?: boolean;

    /** Optional CSS color. Defaults to the measured shape's stroke. */
    connectorColor?: string;
}

export interface CanvasMeasurement {
    value: number;
    unit: CanvasMeasurementUnit;
    text: string;
}

export interface CanvasStyle {
    stroke: string;
    fill: string;
    strokeWidth: number;
    dash: "solid" | "dashed" | "dotted";
    fontFamily: string;
    fontSize: number;
    fontWeight: "normal" | "bold";
    textAlign: "left" | "center" | "right";
    lineHeight: number;
}

export interface CanvasOverlayStyle {
    color: string;
    handleFill: string;
    marqueeFill: string;
    snapGuide: string;
}

export interface CanvasShapeStates {
    hoverFill?: string;
    selectedFill?: string;
    selectedPulse: boolean;
}

export interface CanvasBinding {
    shapeId: string;
    anchorX: number;
    anchorY: number;
}

/** Points are local to the shape. Polygon points form a simple ring with implicit closure. Rotation is clockwise in degrees around its center. */
export interface CanvasShape extends CanvasBounds {
    id: string;
    type: string;
    rotation: number;
    opacity: number;
    visible: boolean;
    locked: boolean;
    groupId: string | null;
    style: CanvasStyle;
    points: CanvasStrokePoint[];
    /** Freehand interpolation; omitted values retain smooth legacy strokes. */
    strokeSmoothing?: boolean;
    text: string;

    /** Required nonblank native centered name, separate from editable text content. Defaults to "Label". */
    label: string;
    data: CanvasJson;
    bindings: {
        start: CanvasBinding | null;
        end: CanvasBinding | null;
    };
}

/** Rectangle, diamond, and triangle inputs are presets normalized to polygon records. */
export type CanvasShapeConfig = Pick<CanvasShape, "type"> & Partial<Omit<CanvasShape, "type" | "style" | "points" | "text" | "bindings">> & {
    style?: Partial<CanvasStyle>;
    /** Null text normalizes to an empty string. */
    text?: string | null;
    points?: Array<CanvasPoint & {
        pressure?: number;
    }>;
    bindings?: {
        start: CanvasBinding | null;
        end: CanvasBinding | null;
    };
};

export type CanvasShapeUpdate = Partial<Omit<CanvasShapeConfig, "id" | "type">>;

/** Cached label geometry at a screen scale of one. */
export interface CanvasShapeLabel {
    text: string;
    groupText: string | null;
    /** Width of the native name and lock icon, independent of a wider group name. */
    nameWidth: number;
    groupWidth: number;
    /** Anchors the first visible row; a group row follows when both names are enabled. */
    center: CanvasPoint;
    width: number;
    height: number;
}

/** Internal annotation layout uses CSS-pixel dimensions and scaled document coordinates. */
export interface CanvasAnnotation {
    key: string;
    shapeId: string | null;
    kind: "label" | "measurement";
    text: string;
    center: CanvasPoint;
    width: number;
    height: number;
    color: string;
    opacity: number;
    connectorAnchor?: CanvasPoint;
    normal?: CanvasPoint;
    interior?: CanvasBounds;
    polygon?: CanvasPoint[];
    edge?: [CanvasPoint, CanvasPoint];
    edgeRadius?: number;
}

export interface CanvasAnnotationObstacle {
    bounds: CanvasBounds;
    start?: CanvasPoint;
    end?: CanvasPoint;
    radius?: number;
    shapeId?: string;
    normal?: CanvasPoint;
}

export interface CanvasAnnotationIndex {
    cells: Map<string, number[]>;
    large: number[];
    entries: CanvasAnnotationObstacle[];
}

export interface CanvasAnnotationPlacement {
    annotations: CanvasAnnotation[];
    offsets: Map<string, CanvasPoint>;
}

export interface CanvasAnnotationLayout {
    labels: Map<string, CanvasShapeLabel>;
    measurements: CanvasAnnotation[];
    offsets: Map<string, CanvasPoint>;
}

export interface CanvasAnnotationCache {
    shapes: CanvasShape[];
    groups: CanvasGroup[];
    signature: string;
    layout: CanvasAnnotationLayout;
}

/** Flat, named organization group. Membership does not expand selection; a shape belongs to at most one group. */
export interface CanvasGroup {
    id: string;
    label: string;
    shapeIds: string[];
}

export interface CanvasSerializedDocument {
    version: 1;
    background: string;
    shapes: CanvasShape[];
    groups: CanvasGroup[];
}

/** Older version 1 documents may omit labels or contain blanks; both normalize to "Label". Null text normalizes to an empty string. */
export type CanvasDocumentInput = Omit<CanvasSerializedDocument, "shapes" | "groups"> & {
    shapes: Array<Omit<CanvasShape, "label" | "text"> & {label?: string; text: string | null}>;
    /** Omission migrates legacy shape.groupId values into named groups. */
    groups?: CanvasGroup[];
};

/** Extensions paint in shape-local coordinates. Engine-owned state is never passed to callbacks. */
export interface CanvasShapeDefinition {
    type: string;
    render: (context: CanvasRenderingContext2D, shape: CanvasShape) => void;
    hitTest?: (point: CanvasPoint, shape: CanvasShape, tolerance: number) => boolean;
    validate?: (data: CanvasJson) => boolean;
}

export interface CanvasError {
    id: string;
    message: string;
    metadata: unknown | null;
}

export interface CanvasSnapLine {
    axis: "x" | "y";
    value: number;
    from: number;
    to: number;
}

/** Only the pending segment is transient; completed lines are ordinary document shapes. */
export interface CanvasLineDraft {
    start: CanvasPoint;
    preview: CanvasPoint;
}

export interface CanvasState {
    shapes: CanvasShape[];
    groups: CanvasGroup[];
    selectedIds: string[];
    selectionBounds: CanvasBounds | null;
    documentBounds: CanvasBounds | null;
    camera: CanvasCamera;
    viewport: {
        width: number;
        height: number;
        pixelRatio: number;
    };
    tool: CanvasTool;
    readOnly: boolean;
    labelsEnabled: boolean;
    groupLabelsEnabled: boolean;
    measurement: CanvasMeasurementConfig | null;
    style: CanvasStyle;
    background: string;
    interaction: CanvasInteraction;
    hoveredId: string | null;
    editingId: string | null;
    vertexEditingId: string | null;
    selectedVertexIndex: number | null;
    lineDraft: CanvasLineDraft | null;
    arrowDraft: CanvasShape | null;
    marquee: CanvasBounds | null;
    snapLines: CanvasSnapLine[];
    grid: boolean;
    snapping: boolean;
    keyboardShortcuts: boolean;
    canUndo: boolean;
    canRedo: boolean;
    undoCount: number;
    redoCount: number;
    inTransaction: boolean;
}

export interface CanvasConfig {

    /** Notifications reuse immutable shape snapshots. Call getState() for an independent mutable copy. */
    onChange?: (state: CanvasState) => void;
    /** Select-tool double-click inside a picked polygon or ellipse, including locked/read-only shapes. Receives only its ID. */
    onShapeDoubleClick?: (id: string) => void;
    /** Overrides native name editing, including for locked/read-only shapes. */
    onLabelDoubleClick?: (shapeId: string) => void;
    /** Overrides native group-name editing, including for locked/read-only shapes. */
    onGroupLabelDoubleClick?: (groupId: string) => void;
    /** Overrides the native lock toggle, including for read-only shapes. */
    onLockDoubleClick?: (shapeId: string) => void;
    onError?: (error: CanvasError) => void;
    document?: CanvasDocumentInput;
    camera?: Partial<CanvasCamera>;
    tool?: CanvasTool;

    /** Blocks user editing, including editing sessions. Explicit host document mutation APIs remain available. */
    readOnly?: boolean;

    /** Defaults to true. When false, edits cannot introduce or increase polygon or ellipse interior overlap. */
    overlapEnabled?: boolean;
    /** Defaults to true. Shows native shape names and their lock icons. */
    labelsEnabled?: boolean;
    /** Defaults to true. Shows each grouped shape's group name independently of native names. */
    groupLabelsEnabled?: boolean;
    style?: Partial<CanvasStyle>;
    overlays?: Partial<CanvasOverlayStyle>;
    shapeStates?: Partial<CanvasShapeStates>;
    minZoom?: number;
    maxZoom?: number;
    zoomStep?: number;
    wheelMode?: "pan" | "zoom";
    wheelZoomEnabled?: boolean;
    dragPanEnabled?: boolean;
    pinchZoomEnabled?: boolean;
    keyboardShortcutsEnabled?: boolean;
    gridEnabled?: boolean;
    gridSize?: number;
    gridColor?: string;
    measurement?: CanvasMeasurementConfig | null;
    snappingEnabled?: boolean;
    snapDistance?: number;
    historyLimit?: number;
    maxShapes?: number;
    maxPointsPerShape?: number;

    /** Maximum text and label length; at least 5 to accommodate the default "Label". */
    maxTextLength?: number;
    pixelRatio?: number;
    shapeDefinitions?: CanvasShapeDefinition[];
}

export interface CanvasExportOptions {
    bounds?: CanvasBounds;
    scale?: number;
    padding?: number;
    background?: string;
    type?: "image/png" | "image/jpeg" | "image/webp";
    quality?: number;
}

export interface CanvasReactiveConfig extends Required<Omit<CanvasConfig, 'document' | 'camera' | 'style' | 'overlays' | 'shapeStates' | 'onChange' | 'onShapeDoubleClick' | 'onLabelDoubleClick' | 'onGroupLabelDoubleClick' | 'onLockDoubleClick' | 'onError' | 'pixelRatio'>> {
    get document(): CanvasSerializedDocument;
    set document(value: CanvasDocumentInput | string);
    get camera(): CanvasCamera;
    set camera(value: Partial<CanvasCamera>);
    get style(): CanvasStyle;
    set style(value: Partial<CanvasStyle>);
    get overlays(): CanvasOverlayStyle;
    set overlays(value: Partial<CanvasOverlayStyle>);
    get shapeStates(): CanvasShapeStates;
    set shapeStates(value: Partial<CanvasShapeStates>);
    onChange: CanvasConfig['onChange'];
    onShapeDoubleClick: CanvasConfig['onShapeDoubleClick'];
    onLabelDoubleClick: CanvasConfig['onLabelDoubleClick'];
    onGroupLabelDoubleClick: CanvasConfig['onGroupLabelDoubleClick'];
    onLockDoubleClick: CanvasConfig['onLockDoubleClick'];
    onError: CanvasConfig['onError'];
    pixelRatio: number | undefined;
}

export type CanvasConfigValues = Omit<CanvasReactiveConfig, 'document'>;

export interface CanvasOptions {
    element: HTMLCanvasElement;
    config: CanvasConfig;
}

export interface CanvasEngine {
    readonly config: CanvasReactiveConfig;
    getState(): CanvasState;
    subscribe(listener: (state: CanvasState) => void): () => void;
    addShape(shape: CanvasShapeConfig): string | false;
    addShapes(shapes: CanvasShapeConfig[]): string[] | false;
    getShape(id: string): CanvasShape | null;
    setShape(id: string, update: CanvasShapeUpdate): boolean;
    setShapes(updates: Array<{
        id: string;
        changes: CanvasShapeUpdate;
    }>): boolean;
    removeShapes(ids: string[]): boolean;
    clear(): boolean;
    /** Select only the supplied visible shape IDs. Pass a group's shapeIds to select its visible members. */
    setSelection(ids: string[]): boolean;
    selectAll(): boolean;
    clearSelection(): boolean;
    removeSelection(): boolean;
    addSelectionCopies(offset?: CanvasPoint): string[] | false;
    setSelectionGroup(): string | false;
    clearSelectionGroup(): boolean;
    /** Empty groups are retained for reuse; labels use maxTextLength and group count uses maxShapes. */
    createGroup(label: string, shapeIds?: string[]): string | false;
    renameGroup(id: string, label: string): boolean;
    removeGroup(id: string): boolean;
    setGroupShapes(id: string, shapeIds: string[]): boolean;
    addShapesToGroup(id: string, shapeIds: string[]): boolean;
    removeShapesFromGroup(id: string, shapeIds: string[]): boolean;
    setSelectionOrder(order: "front" | "back" | "forward" | "backward"): boolean;
    setSelectionAlignment(alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"): boolean;
    setSelectionDistribution(axis: "x" | "y"): boolean;
    setArrowBinding(id: string, end: "start" | "end", binding: CanvasBinding | null): boolean;
    getShapeAtPoint(x: number, y: number, tolerance?: number): string | null;
    getShapesInBounds(bounds: CanvasBounds, mode?: "intersect" | "contain"): string[];
    getShapeBounds(id: string): CanvasBounds | null;
    getCanvasPointFromViewport(x: number, y: number): CanvasPoint;
    getViewportPointFromCanvas(x: number, y: number): CanvasPoint;
    getCanvasPointFromClient(x: number, y: number): CanvasPoint;
    getShapePointFromCanvas(id: string, x: number, y: number): CanvasPoint | null;
    getCanvasPointFromShape(id: string, x: number, y: number): CanvasPoint | null;

    /** Converts a nonnegative length expressed in the configured base unit. */
    formatMeasurement(value: number, unit?: CanvasMeasurementUnit): CanvasMeasurement | null;

    /** Measures two document-coordinate points, independent of camera zoom. */
    measureDistance(start: CanvasPoint, end: CanvasPoint, unit?: CanvasMeasurementUnit): CanvasMeasurement | null;
    zoomToPoint(zoom: number, viewportX: number, viewportY: number): boolean;
    zoomIn(): boolean;
    zoomOut(): boolean;
    zoomToFit(padding?: number): boolean;
    zoomToSelection(padding?: number): boolean;
    reset(): boolean;
    listKeyboardShortcuts(): Array<{
        key: string;
        description: string;
    }>;
    startTextEditing(id: string): boolean;
    applyTextChanges(): boolean;
    resetTextEditing(): boolean;

    /** Enter a polygon editing session. Double-click an edge to insert; select a vertex and press Delete to remove. */
    startVertexEditing(id: string): boolean;
    applyVertexChanges(): boolean;
    resetVertexEditing(): boolean;

    /** Insert after edgeIndex. An omitted point uses the edge midpoint; a supplied point is in document coordinates. */
    addPolygonVertex(id: string, edgeIndex: number, point?: CanvasPoint): boolean;
    removePolygonVertex(id: string, vertexIndex: number): boolean;

    /** Replace one ungrouped straight-edge shape with two fresh-ID polygons. Opaque data is copied to both; application identities are not remapped. */
    applyShapeSplit(id: string, start: CanvasPoint, end: CanvasPoint): [string, string] | false;
    /** Merge edge-connected polygons into one fresh default shape; failures report onError without changing the document. */
    applyShapeMerge(ids: string[]): string | false;
    resetInteraction(): boolean;
    startTransaction(): boolean;
    applyTransaction(): boolean;
    resetTransaction(): boolean;
    applyUndo(): boolean;
    applyRedo(): boolean;
    isUndoAvailable(): boolean;
    isRedoAvailable(): boolean;
    clearHistory(): boolean;
    getSerializedDocument(): CanvasSerializedDocument;
    getClipboard(): CanvasSerializedDocument;
    addClipboardShapes(document: unknown, position?: CanvasPoint): string[] | false;
    applyRender(): boolean;
    createImageExport(options?: CanvasExportOptions): Promise<Blob | null>;
    destroy(): void;
}

export type CanvasSnapshot = {
    shapes: CanvasShape[];
    groups: CanvasGroup[];
    background: string;
    selectedIds: string[];
    lineStart: CanvasPoint | null;
};

export type CanvasStrokePaintCache = {
    shapeId: string;
    signature: string;
    prefix: HTMLCanvasElement;
    prefixContext: CanvasRenderingContext2D;
    composite: HTMLCanvasElement;
    compositeContext: CanvasRenderingContext2D;
    nextSegment: number;
};

export type CanvasGesture = {
    mode: CanvasInteraction;
    pointerId: number;
    pointerType: string;
    start: CanvasPoint;
    last: CanvasPoint;
    origin: CanvasPoint;
    camera: CanvasCamera;
    shapes: CanvasShape[];
    selectedIds: string[];
    bounds: CanvasBounds | null;
    handle: CanvasHandle | null;
    shapeId: string | null;
    drawGridSize?: number;
    additive: boolean;
    moved: boolean;
    pinchDistance: number;
    vertexIndex: number | null;
    gridFailure: boolean;
};

export type CanvasOverlapFailure = {
    id: "shape-overlap" | "overlap-check-limit";
    shapeIds: [string, string];
};

export type CanvasOverlapBudget = {remaining: number};

export type CanvasPolygonMergeSegment = {start: number; end: number; count: number};

export type CanvasLineSegment = {
    shapeId: string;
    start: CanvasPoint;
    end: CanvasPoint;
    boundary: boolean;
};

export type CanvasLineGraphEdge = {
    start: number;
    end: number;
    sources: Set<string>;
    boundaries: Set<string>;
};

export type CanvasLineGraphStep = {edge: number; start: number; end: number};

export type CanvasLineFace = {
    points: CanvasPoint[];
    edges: number[];
    boundaries: Set<string>;
};

export type CanvasLineTopology = {
    vertices: CanvasPoint[];
    edges: CanvasLineGraphEdge[];
    faces: CanvasLineFace[];
};

export type CanvasPolygonGeometry = {
    points: CanvasPoint[];
    bounds: CanvasBounds;
    tolerance: number;
};

export type CanvasEllipseGeometry = {
    center: CanvasPoint;
    axisX: CanvasPoint;
    axisY: CanvasPoint;
    radiusX: number;
    radiusY: number;
    bounds: CanvasBounds;
    tolerance: number;
};

export type CanvasPolygonIntersection = {
    point: CanvasPoint;
    edgeIndex: number;
    edgePosition: number;
};

export type CanvasPolygonSplit = [CanvasPoint[], CanvasPoint[]] | "incomplete" | "ambiguous" | "degenerate";

export interface CanvasLabelEditing {
    shapeId: string;
    groupId: string | null;
    value: string;
}
