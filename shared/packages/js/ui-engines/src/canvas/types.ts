export type CanvasTool = "select" | "hand" | "draw" | "eraser" | "rectangle" | "ellipse" | "diamond" | "triangle" | "line" | "arrow" | "text" | "note";

export type CanvasJson = null | boolean | number | string | CanvasJson[] | {
    [key: string]: CanvasJson;
};

export type CanvasHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "start" | "end" | "rotate";

export type CanvasInteraction = "idle" | "drawing" | "creating" | "dragging" | "resizing" | "rotating" | "selecting" | "erasing" | "panning" | "pinching";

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

export interface CanvasBinding {
    shapeId: string;
    anchorX: number;
    anchorY: number;
}

/** Points are local to the shape. Rotation is clockwise in degrees around its center. */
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
    text: string;
    data: CanvasJson;
    bindings: {
        start: CanvasBinding | null;
        end: CanvasBinding | null;
    };
}

export type CanvasShapeConfig = Pick<CanvasShape, "type"> & Partial<Omit<CanvasShape, "type" | "style" | "points" | "bindings">> & {
    style?: Partial<CanvasStyle>;
    points?: Array<CanvasPoint & {
        pressure?: number;
    }>;
    bindings?: {
        start: CanvasBinding | null;
        end: CanvasBinding | null;
    };
};

export type CanvasShapeUpdate = Partial<Omit<CanvasShapeConfig, "id" | "type">>;

export interface CanvasSerializedDocument {
    format: "ui-interactions/canvas";
    version: 1;
    background: string;
    shapes: CanvasShape[];
}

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

export interface CanvasState {
    shapes: CanvasShape[];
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
    style: CanvasStyle;
    background: string;
    interaction: CanvasInteraction;
    hoveredId: string | null;
    editingId: string | null;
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
    onError?: (error: CanvasError) => void;
    document?: CanvasSerializedDocument;
    camera?: Partial<CanvasCamera>;
    tool?: CanvasTool;
    style?: Partial<CanvasStyle>;
    backgroundColor?: string;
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
    snappingEnabled?: boolean;
    snapDistance?: number;
    historyLimit?: number;
    maxShapes?: number;
    maxPointsPerShape?: number;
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

export interface CanvasReactiveConfig extends Required<Omit<CanvasConfig, 'document' | 'camera' | 'style' | 'onChange' | 'onError' | 'pixelRatio'>> {
    get document(): CanvasSerializedDocument;
    set document(value: CanvasSerializedDocument | string);
    get camera(): CanvasCamera;
    set camera(value: Partial<CanvasCamera>);
    get style(): CanvasStyle;
    set style(value: Partial<CanvasStyle>);
    onChange: CanvasConfig['onChange'];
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
    setSelection(ids: string[]): boolean;
    selectAll(): boolean;
    clearSelection(): boolean;
    removeSelection(): boolean;
    addSelectionCopies(offset?: CanvasPoint): string[] | false;
    setSelectionGroup(): string | false;
    clearSelectionGroup(): boolean;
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
    background: string;
    selectedIds: string[];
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
    additive: boolean;
    moved: boolean;
    pinchDistance: number;
};
