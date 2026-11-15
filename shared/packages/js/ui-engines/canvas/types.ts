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
    enabled: boolean;
    system: "metric" | "imperial";
    baseUnit: CanvasMeasurementUnit;
    unitsPerGridSpace: number;
    display: "auto" | CanvasMeasurementUnit;

    /** Optional connector color; omitted values use the shape stroke. */
    connector?: string;
    precision: number;
    text: Pick<CanvasAnnotationTextConfig, "fontFamily" | "fontSize" | "color">;
}

export interface CanvasMeasurement {
    value: number;
    unit: CanvasMeasurementUnit;
    text: string;
}

export interface CanvasStyle {
    stroke: string;
    textColor: string;
    fill: string;
    strokeWidth: number;
    dash: "solid" | "dashed" | "dotted";
    fontFamily: string;
    fontSize: number;
    fontWeight: "normal" | "bold";
    textAlign: "left" | "center" | "right";
    lineHeight: number;
}

export interface CanvasBinding {
    shapeId: string;
    anchorX: number;
    anchorY: number;
}

/** Points are local to the shape. Polygon points form a simple ring with implicit closure. Rotation is clockwise in degrees around its center. */
export interface CanvasShape extends CanvasBounds {
    id: string;
    type: "draw" | "rectangle" | "ellipse" | "diamond" | "triangle" | "polygon" | "line" | "arrow" | "text" | "note";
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
    nameHeight: number;
    groupHeight: number;
    firstHeight: number;
    groupOffset: number;
    iconWidth: number;
    iconRise: number;

    /** Anchors the first visible row; a group row follows a visible native name or lock icon. */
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
    connectorColor?: string;
    normal?: CanvasPoint;
    interior?: CanvasBounds;
    polygon?: CanvasPoint[];
    edge?: [CanvasPoint, CanvasPoint];
    edgeRadius?: number;
}

export interface CanvasAnnotationObstacle {
    bounds: CanvasBounds;
    polygon?: CanvasPoint[];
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

/** Older version 1 documents may omit labels or contain blanks; both normalize to "Label". Null text becomes empty; missing textColor inherits the saved stroke. */
export type CanvasDocumentInput = Omit<CanvasSerializedDocument, "shapes" | "groups"> & {
    shapes: Array<Omit<CanvasShape, "label" | "text" | "style"> & {label?: string; text: string | null; style: Omit<CanvasStyle, "textColor"> & {textColor?: string}}>;

    /** Omission migrates legacy shape.groupId values into named groups. */
    groups?: CanvasGroup[];
};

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
    config: CanvasConfigSnapshot;
    tool: CanvasTool | null;
    readOnly: boolean;
    labelsEnabled: boolean;
    groupLabelsEnabled: boolean;
    measurement: CanvasMeasurementConfig;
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

export type CanvasPartialConfig<T> = {
    [Key in keyof T]?: T[Key] extends (...args: never[]) => unknown ? T[Key]
        : T[Key] extends object ? CanvasPartialConfig<T[Key]> : T[Key];
};

export interface CanvasViewportConfig {
    camera: CanvasCamera;
    wheel: {mode: "zoom" | "pan" | "none"};
    zoom: {enabled: boolean; min: number; max: number; step: number; pinch: {enabled: boolean}};
    pan: {enabled: boolean; dragPan: {enabled: boolean}};
    rendering: {pixelRatio?: number};
}

export type CanvasToolsConfig = {activeTool: CanvasTool | null} & Record<CanvasTool, {enabled: boolean}>;

export interface CanvasPulseConfig {
    duration: number;
    minOpacity: number;
}

export interface CanvasAnnotationTextConfig {
    fontFamily: string;
    fontWeight: CanvasStyle['fontWeight'];
    fontSize: number;
    color: string;
    lineHeight: number;
}

export interface CanvasShapesConfig {
    overlap: {enabled: boolean};
    text: CanvasAnnotationTextConfig & {align: CanvasStyle['textAlign']};
    fill: string;
    stroke: {color: string; width: number; dash: CanvasStyle['dash']};
    hover: {fill?: string; pulse: CanvasPulseConfig};
    selected: {fill?: string; pulse: CanvasPulseConfig};
    lock: {enabled: boolean; icon: {enabled: boolean}};
    label: {enabled: boolean; text: CanvasAnnotationTextConfig};
    groupLabel: {enabled: boolean; text: CanvasAnnotationTextConfig};
}

export interface CanvasEventsConfig {
    onChange?: (state: CanvasState) => void;
    onError?: (error: CanvasError) => void;
    onShapeDoubleClick?: (id: string) => void;
    onLabelDoubleClick?: (shapeId: string) => void;
    onGroupLabelDoubleClick?: (groupId: string) => void;
    onLockDoubleClick?: (shapeId: string) => void;
}

export interface CanvasConfigValues {
    readOnly: boolean;
    viewport: CanvasViewportConfig;
    tools: CanvasToolsConfig;
    grid: {enabled: boolean; size: number; dot: {color: string; size: number}; fade: {start: number; end: number}; snapping: {enabled: boolean}};
    alignment: {enabled: boolean; guide: {color: string; width: number; dash: CanvasStyle["dash"]; pulse: CanvasPulseConfig}; snapping: {enabled: boolean; distance: number}};
    selection: {marquee: string; outline: string; handle: {fill: string; border: string; size: number}};
    shapes: CanvasShapesConfig;
    measurements: CanvasMeasurementConfig;
    shortcuts: {enabled: boolean};
    history: {enabled: boolean; limit: number};
    limits: {maxShapes: number; maxPointsPerShape: number; maxTextLength: number};
    events: CanvasEventsConfig;
}

export type CanvasConfigSnapshot = Omit<CanvasConfigValues, 'events'>;

export type CanvasConfig = CanvasPartialConfig<Omit<CanvasConfigValues, 'events'>> & {
    document?: CanvasDocumentInput;
    events?: CanvasEventsConfig;
};

export interface CanvasExportOptions {
    bounds?: CanvasBounds;
    scale?: number;
    padding?: number;
    background?: string;
    type?: "image/png" | "image/jpeg" | "image/webp";
    quality?: number;
}

export interface CanvasReactiveViewport {
    get camera(): CanvasCamera;
    set camera(value: Partial<CanvasCamera>);
    get wheel(): CanvasViewportConfig['wheel'];
    set wheel(value: Partial<CanvasViewportConfig['wheel']>);
    get zoom(): CanvasReactiveZoom;
    set zoom(value: CanvasPartialConfig<CanvasViewportConfig['zoom']>);
    get pan(): CanvasReactivePan;
    set pan(value: CanvasPartialConfig<CanvasViewportConfig['pan']>);
    get rendering(): CanvasViewportConfig['rendering'];
    set rendering(value: Partial<CanvasViewportConfig['rendering']>);
}

export interface CanvasReactiveZoom extends Omit<CanvasViewportConfig['zoom'], 'pinch'> {
    get pinch(): {enabled: boolean};
    set pinch(value: {enabled?: boolean});
}

export interface CanvasReactivePan extends Omit<CanvasViewportConfig['pan'], 'dragPan'> {
    get dragPan(): {enabled: boolean};
    set dragPan(value: {enabled?: boolean});
}

export interface CanvasReactiveHighlight extends Omit<CanvasShapesConfig['hover'], 'pulse'> {
    get pulse(): CanvasPulseConfig;
    set pulse(value: Partial<CanvasPulseConfig>);
}

export interface CanvasReactiveLabel extends Omit<CanvasShapesConfig['label'], 'text'> {
    get text(): CanvasAnnotationTextConfig;
    set text(value: Partial<CanvasAnnotationTextConfig>);
}

export interface CanvasReactiveLock extends Omit<CanvasShapesConfig['lock'], 'icon'> {
    get icon(): {enabled: boolean};
    set icon(value: {enabled?: boolean});
}

export interface CanvasReactiveShapes extends Omit<CanvasShapesConfig, 'overlap' | 'label' | 'groupLabel' | 'stroke' | 'hover' | 'selected' | 'text' | 'lock'> {
    get overlap(): CanvasShapesConfig['overlap'];
    set overlap(value: Partial<CanvasShapesConfig['overlap']>);
    get text(): CanvasShapesConfig['text'];
    set text(value: Partial<CanvasShapesConfig['text']>);
    get stroke(): CanvasShapesConfig['stroke'];
    set stroke(value: Partial<CanvasShapesConfig['stroke']>);
    get hover(): CanvasReactiveHighlight;
    set hover(value: CanvasPartialConfig<CanvasShapesConfig['hover']>);
    get selected(): CanvasReactiveHighlight;
    set selected(value: CanvasPartialConfig<CanvasShapesConfig['selected']>);
    get lock(): CanvasReactiveLock;
    set lock(value: CanvasPartialConfig<CanvasShapesConfig['lock']>);
    get label(): CanvasReactiveLabel;
    set label(value: CanvasPartialConfig<CanvasShapesConfig['label']>);
    get groupLabel(): CanvasReactiveLabel;
    set groupLabel(value: CanvasPartialConfig<CanvasShapesConfig['groupLabel']>);
}

export interface CanvasReactiveGrid extends Omit<CanvasConfigValues['grid'], 'dot' | 'fade' | 'snapping'> {
    get dot(): CanvasConfigValues['grid']['dot'];
    set dot(value: Partial<CanvasConfigValues['grid']['dot']>);
    get fade(): CanvasConfigValues['grid']['fade'];
    set fade(value: Partial<CanvasConfigValues['grid']['fade']>);
    get snapping(): {enabled: boolean};
    set snapping(value: {enabled?: boolean});
}

export interface CanvasReactiveGuide extends Omit<CanvasConfigValues['alignment']['guide'], 'pulse'> {
    get pulse(): CanvasPulseConfig;
    set pulse(value: Partial<CanvasPulseConfig>);
}

export interface CanvasReactiveAlignment extends Omit<CanvasConfigValues['alignment'], 'guide' | 'snapping'> {
    get guide(): CanvasReactiveGuide;
    set guide(value: CanvasPartialConfig<CanvasConfigValues['alignment']['guide']>);
    get snapping(): CanvasConfigValues['alignment']['snapping'];
    set snapping(value: Partial<CanvasConfigValues['alignment']['snapping']>);
}

export interface CanvasReactiveSelection extends Omit<CanvasConfigValues['selection'], 'handle'> {
    get handle(): CanvasConfigValues['selection']['handle'];
    set handle(value: Partial<CanvasConfigValues['selection']['handle']>);
}

export interface CanvasReactiveMeasurement extends Omit<CanvasMeasurementConfig, 'text'> {
    get text(): CanvasMeasurementConfig['text'];
    set text(value: Partial<CanvasMeasurementConfig['text']>);
}

export interface CanvasReactiveTools {
    activeTool: CanvasTool | null;
    get select(): {enabled: boolean};
    set select(value: {enabled?: boolean});
    get hand(): {enabled: boolean};
    set hand(value: {enabled?: boolean});
    get draw(): {enabled: boolean};
    set draw(value: {enabled?: boolean});
    get eraser(): {enabled: boolean};
    set eraser(value: {enabled?: boolean});
    get rectangle(): {enabled: boolean};
    set rectangle(value: {enabled?: boolean});
    get ellipse(): {enabled: boolean};
    set ellipse(value: {enabled?: boolean});
    get diamond(): {enabled: boolean};
    set diamond(value: {enabled?: boolean});
    get triangle(): {enabled: boolean};
    set triangle(value: {enabled?: boolean});
    get line(): {enabled: boolean};
    set line(value: {enabled?: boolean});
    get arrow(): {enabled: boolean};
    set arrow(value: {enabled?: boolean});
    get text(): {enabled: boolean};
    set text(value: {enabled?: boolean});
    get note(): {enabled: boolean};
    set note(value: {enabled?: boolean});
}

export interface CanvasReactiveConfig {
    readOnly: boolean;
    get document(): CanvasSerializedDocument;
    set document(value: CanvasDocumentInput | string);
    get viewport(): CanvasReactiveViewport;
    set viewport(value: CanvasPartialConfig<CanvasViewportConfig>);
    get tools(): CanvasReactiveTools;
    set tools(value: CanvasPartialConfig<CanvasToolsConfig>);
    get grid(): CanvasReactiveGrid;
    set grid(value: CanvasPartialConfig<CanvasConfigValues['grid']>);
    get alignment(): CanvasReactiveAlignment;
    set alignment(value: CanvasPartialConfig<CanvasConfigValues['alignment']>);
    get selection(): CanvasReactiveSelection;
    set selection(value: CanvasPartialConfig<CanvasConfigValues['selection']>);
    get shapes(): CanvasReactiveShapes;
    set shapes(value: CanvasPartialConfig<CanvasShapesConfig>);
    get measurements(): CanvasReactiveMeasurement;
    set measurements(value: CanvasPartialConfig<CanvasMeasurementConfig>);
    get shortcuts(): CanvasConfigValues['shortcuts'];
    set shortcuts(value: Partial<CanvasConfigValues['shortcuts']>);
    get history(): CanvasConfigValues['history'];
    set history(value: Partial<CanvasConfigValues['history']>);
    get limits(): CanvasConfigValues['limits'];
    set limits(value: Partial<CanvasConfigValues['limits']>);
    get events(): CanvasEventsConfig;
    set events(value: CanvasEventsConfig);
}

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

    /** Re-resolve CSS color variables after the canvas theme changes, without changing the document or history. */
    syncColors(): boolean;
    createImageExport(options?: CanvasExportOptions): Promise<Blob | null>;
    destroy(): void;
}

export type CanvasSnapshot = {
    recordHistory: boolean;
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
