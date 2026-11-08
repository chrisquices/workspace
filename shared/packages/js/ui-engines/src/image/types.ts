export type ImageFitMode = "contain" | "cover" | "actual"

export type ImageMinZoom = "fit" | number

export type ImagePanBounds = "contain" | "free"

/** Image assets only. SVG files use HTMLImageElement; direct SVG nodes and video sources are unsupported. */
export type ImageLayerSource = string | HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap

export type ImageLayerPaintOperation = ImageLayerPaintBrushOperation | ImageLayerPaintPencilOperation | ImageLayerPaintFillOperation | ImageLayerPaintGradientOperation

export type ImageSelection = ImageRectangleSelection | ImageLassoSelection

export interface ImageLayerTransform {
    x: number
    y: number
    scaleX: number
    scaleY: number
    rotation: number
    flipX: boolean
    flipY: boolean
    perspective: ImageLayerPerspective | null
}

export interface ImageLayerPerspective {
    topLeft: {x: number; y: number}
    topRight: {x: number; y: number}
    bottomRight: {x: number; y: number}
    bottomLeft: {x: number; y: number}
}

export interface ImageLayerMaskOperation {
    type: "erase" | "restore"
    points: {x: number; y: number}[]
    size: number
    hardness: number
    opacity: number

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerMask {
    enabled: boolean
    operations: ImageLayerMaskOperation[]
    canUndo: boolean
    canRedo: boolean
}

export interface ImageLayerAdjustmentValues {
    exposure: number
    brightness: number
    contrast: number
    highlights: number
    shadows: number
    temperature: number
    tint: number
    saturation: number
    vibrance: number
    clarity: number
    sharpness: number
}

export interface ImageLayerAdjustments {
    enabled: boolean
    values: ImageLayerAdjustmentValues
}

export interface ImageLayerLiquifyOperation {
    type: "push" | "restore" | "shrink" | "bloat" | "twirl"
    points: {x: number; y: number}[]
    size: number
    strength: number
    density: number
    rate: number

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerLiquify {
    enabled: boolean
    operations: ImageLayerLiquifyOperation[]
    canUndo: boolean
    canRedo: boolean
}

export interface ImageLayerPaintBrushOperation {
    type: "brush"
    points: {x: number; y: number}[]
    size: number
    hardness: number
    opacity: number
    color: string

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerPaintPencilOperation {
    type: "pencil"
    points: {x: number; y: number}[]
    size: number
    opacity: number
    color: string

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerPaintFillOperation {
    type: "fill"
    x: number
    y: number
    color: string
    opacity: number
    tolerance: number

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerPaintGradientOperation {
    type: "gradient"
    startX: number
    startY: number
    endX: number
    endY: number
    startColor: string
    endColor: string
    opacity: number

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerPaint {
    enabled: boolean
    operations: ImageLayerPaintOperation[]
    canUndo: boolean
    canRedo: boolean
}

export interface ImageLayerRetouchOperation {
    type: "clone" | "heal"
    sourceX: number
    sourceY: number
    points: {x: number; y: number}[]
    size: number
    hardness: number
    opacity: number

    /** Layer coordinates; omitted uses the document selection, null is unrestricted. */
    selection?: ImageSelection | null
}

export interface ImageLayerRetouch {
    enabled: boolean
    operations: ImageLayerRetouchOperation[]
    canUndo: boolean
    canRedo: boolean
}

export interface ImageLayer {
    id: string
    source: ImageLayerSource
    sourceReference: string | null
    name: string
    visible: boolean
    opacity: number
    transform: ImageLayerTransform
    mask: ImageLayerMask | null
    adjustments: ImageLayerAdjustments | null
    liquify: ImageLayerLiquify | null
    paint: ImageLayerPaint | null
    retouch: ImageLayerRetouch | null
}

export interface ImageLayerConfig {
    source: ImageLayerSource
    sourceReference?: string
    name?: string
    visible?: boolean
    opacity?: number
}

export interface ImageRectangleSelection {
    type: "rectangle"
    x: number
    y: number
    width: number
    height: number
}

export interface ImageLassoSelection {
    type: "lasso"
    points: {x: number; y: number}[]
}

export interface ImageCrop {
    x: number
    y: number
    width: number
    height: number
}

export interface ImageSerializedLayerMask {
    enabled: boolean
    operations: ImageLayerMaskOperation[]
    operationIndex: number
}

export interface ImageSerializedLayerLiquify {
    enabled: boolean
    operations: ImageLayerLiquifyOperation[]
    historyIndex: number
}

export interface ImageSerializedLayerPaint {
    enabled: boolean
    operations: ImageLayerPaintOperation[]
    historyIndex: number
}

export interface ImageSerializedLayerRetouch {
    enabled: boolean
    operations: ImageLayerRetouchOperation[]
    historyIndex: number
}

export interface ImageSerializedLayer {
    id: string
    source: string
    name: string
    visible: boolean
    opacity: number
    transform: ImageLayerTransform
    mask: ImageSerializedLayerMask | null
    adjustments: ImageLayerAdjustments | null
    liquify: ImageSerializedLayerLiquify | null
    paint: ImageSerializedLayerPaint | null
    retouch: ImageSerializedLayerRetouch | null
}

export interface ImageSerializedDocument {
    canvasWidth: number
    canvasHeight: number
    canvasBackground: string
    layers: ImageSerializedLayer[]
    selection: ImageSelection | null
    crop: ImageCrop | null
    straighten: number
}

export interface ImageState {
    config: ImageConfigSnapshot;
    src: string
    loading: boolean
    loaded: boolean
    error: string | null
    naturalWidth: number
    naturalHeight: number
    canvasWidth: number
    canvasHeight: number
    canvasBackground: string
    layers: ImageLayer[]
    selection: ImageSelection | null
    crop: ImageCrop | null
    straighten: number
    viewportWidth: number
    viewportHeight: number
    scale: number
    fitScale: number
    fillScale: number
    minScale: number
    maxScale: number
    zoomPercent: number
    offsetX: number
    offsetY: number
    rotation: number
    flipX: boolean
    flipY: boolean
    fitMode: ImageFitMode
    transform: string
    isFitted: boolean
    isActualSize: boolean
    isZoomed: boolean
    canUndo: boolean
    canRedo: boolean
    canZoomIn: boolean
    canZoomOut: boolean
    canPan: boolean
    isFullscreen: boolean
    fullscreenSupported: boolean
}

export interface ImageError {
    id: string
    message: string
    metadata: unknown
}

export interface ImageShortcut {
    id: string
    keys: string[]
    message: string
}

export interface ImageExportOptions {
    type?: "image/png" | "image/jpeg" | "image/webp"
    quality?: number
}

export interface ImageConfigInputFields {
    viewport?: FullscreenViewport
    src?: string
    canvasWidth?: number
    canvasHeight?: number
    canvasBackgroundColor?: string
    fitMode?: ImageFitMode
    zoom?: number
    pan?: Point
    rotation?: number
    flipHorizontalEnabled?: boolean
    flipVerticalEnabled?: boolean
    minZoom?: ImageMinZoom
    maxZoom?: number
    zoomStep?: number
    panBounds?: ImagePanBounds
    rotationStep?: number
    wheelZoomEnabled?: boolean
    dragPanEnabled?: boolean
    pinchZoomEnabled?: boolean
    doubleClickZoomEnabled?: boolean
    keyboardShortcutsEnabled?: boolean
    onChange?: (state: ImageState) => void
    onError?: (error: ImageError) => void
}

export interface ImageConfigFields extends Required<Omit<ImageConfigInputFields, 'onChange' | 'onError'>> {
    onChange: ImageConfigInputFields['onChange']
    onError: ImageConfigInputFields['onError']
}

export type ImageConfigValues = Omit<ImageConfigFields, 'src'>

export interface ImageOptions {
    element: HTMLImageElement
    config: ImageConfig
}

export interface ImageEngine {
    readonly config: ImageReactiveConfig
    getState(): ImageState
    subscribe(listener: (state: ImageState) => void): () => void
    retry(): boolean
    setCanvasSize(width: number, height: number): boolean
    resizeDocument(width: number, height: number): boolean
    addLayer(layer: ImageLayerConfig): string | false
    resolveLayerSource(id: string, source: Exclude<ImageLayerSource, string>): boolean
    removeLayer(id: string): boolean
    rasterizeLayer(id: string): boolean
    setLayerVisibility(id: string, visible: boolean): boolean
    setLayerOpacity(id: string, opacity: number): boolean
    setLayerTransform(id: string, transform: Partial<ImageLayerTransform>): boolean
    resizeLayer(id: string, width: number, height: number, preserveAspectRatio?: boolean): boolean
    setLayerPerspective(id: string, perspective: ImageLayerPerspective): boolean
    clearLayerPerspective(id: string): boolean
    createLayerMask(id: string): boolean
    removeLayerMask(id: string): boolean
    setLayerMaskEnabled(id: string, enabled: boolean): boolean
    addLayerMaskOperation(id: string, operation: ImageLayerMaskOperation): boolean
    undoLayerMask(id: string): boolean
    redoLayerMask(id: string): boolean
    canUndoLayerMask(id: string): boolean
    canRedoLayerMask(id: string): boolean
    createLayerAdjustments(id: string): boolean
    removeLayerAdjustments(id: string): boolean
    setLayerAdjustment(id: string, name: keyof ImageLayerAdjustmentValues, value: number): boolean
    setLayerAdjustmentsEnabled(id: string, enabled: boolean): boolean
    createLayerLiquify(id: string): boolean
    removeLayerLiquify(id: string): boolean
    setLayerLiquifyEnabled(id: string, enabled: boolean): boolean
    addLayerLiquifyOperation(id: string, operation: ImageLayerLiquifyOperation): boolean
    undoLayerLiquify(id: string): boolean
    redoLayerLiquify(id: string): boolean
    canUndoLayerLiquify(id: string): boolean
    canRedoLayerLiquify(id: string): boolean
    createLayerPaint(id: string): boolean
    removeLayerPaint(id: string): boolean
    setLayerPaintEnabled(id: string, enabled: boolean): boolean
    addLayerPaintOperation(id: string, operation: ImageLayerPaintOperation): boolean
    undoLayerPaint(id: string): boolean
    redoLayerPaint(id: string): boolean
    canUndoLayerPaint(id: string): boolean
    canRedoLayerPaint(id: string): boolean
    createLayerRetouch(id: string): boolean
    removeLayerRetouch(id: string): boolean
    setLayerRetouchEnabled(id: string, enabled: boolean): boolean
    addLayerRetouchOperation(id: string, operation: ImageLayerRetouchOperation): boolean
    undoLayerRetouch(id: string): boolean
    redoLayerRetouch(id: string): boolean
    canUndoLayerRetouch(id: string): boolean
    canRedoLayerRetouch(id: string): boolean
    moveLayer(id: string, index: number): boolean
    setSelection(selection: ImageSelection): boolean
    clearSelection(): boolean
    setCrop(crop: ImageCrop): boolean
    clearCrop(): boolean
    setStraighten(degrees: number): boolean
    resetStraighten(): boolean
    undo(): boolean
    redo(): boolean
    canUndo(): boolean
    canRedo(): boolean
    beginTransaction(): boolean
    commitTransaction(): boolean
    cancelTransaction(): boolean
    serialize(): ImageSerializedDocument
    load(serialized: ImageSerializedDocument): boolean
    render(target: HTMLCanvasElement): boolean

    /** Bounds must be finite and at least 1 pixel; fractional bounds use their whole-pixel portion. */
    renderPreview(target: HTMLCanvasElement, maxWidth: number, maxHeight: number): boolean
    exportImage(options?: ImageExportOptions): Promise<Blob>
    pickColor(x: number, y: number): {r: number; g: number; b: number; a: number; hex: string} | null | false
    viewportToCanvas(x: number, y: number): {x: number; y: number}
    canvasToViewport(x: number, y: number): {x: number; y: number}
    canvasToLayer(id: string, x: number, y: number): {x: number; y: number} | false
    layerToCanvas(id: string, x: number, y: number): {x: number; y: number} | false
    zoomIn(factor?: number): boolean
    zoomOut(factor?: number): boolean
    zoomToPoint(value: number, clientX: number, clientY: number): boolean
    actualSize(): boolean
    reset(): boolean
    rotateClockwise(): boolean
    rotateCounterClockwise(): boolean
    toggleFlipHorizontal(): boolean
    toggleFlipVertical(): boolean
    enterFullscreen(): Promise<boolean>
    exitFullscreen(): Promise<boolean>
    toggleFullscreen(): void
    listKeyboardShortcuts(): ImageShortcut[]
    destroy(): void
}

/** Editable layer state retains the full modifier history, including redo entries. */
export interface LayerState extends Omit<ImageLayer, 'mask' | 'liquify' | 'paint' | 'retouch'> {
    mask: ImageSerializedLayerMask | null
    liquify: ImageSerializedLayerLiquify | null
    paint: ImageSerializedLayerPaint | null
    retouch: ImageSerializedLayerRetouch | null
}

export interface DocumentState extends Omit<ImageSerializedDocument, 'layers'> {
    layers: LayerState[]
}

export type DocumentSnapshot = Pick<ImageState, 'canvasWidth' | 'canvasHeight' | 'canvasBackground' | 'layers' | 'selection' | 'crop' | 'straighten'>

export type LayerSource = Exclude<ImageLayerSource, string>

export interface LayerProxy {
    source: LayerSource
    src: string | undefined
    width: number
    height: number
    canvas: HTMLCanvasElement
}

export interface ViewportSize {
    width: number
    height: number
    centerX: number
    centerY: number
}

export interface FullscreenViewport extends HTMLElement {
    webkitRequestFullscreen?: () => Promise<void> | void
}

export interface ImageDocument extends Document {
    webkitFullscreenElement?: Element | null
    webkitExitFullscreen?: () => Promise<void> | void
}

export interface Point {
    x: number
    y: number
}

export interface LiquifySegment extends Point {
    type: ImageLayerLiquifyOperation['type']
    radius: number
    density: number
    amount: number
    deltaX: number
    deltaY: number
    steps: number
    selection: ImageSelection | null | undefined
    index: number
}

export interface LiquifyPoints {
    segments: LiquifySegment[]
    length: number
}

export interface LiquifyPoint extends Omit<LiquifySegment, 'steps' | 'index'> {
    left: number
    top: number
    right: number
    bottom: number
}

export interface LiquifySample extends Point {
    restore: number
}

export interface LiquifyCache {
    keys: Float64Array | null
    values: Float32Array | null
    ages: Uint32Array | null
    clock: number
}

export interface LiquifySource extends Point {
    pixels: ImageData
}

export interface LiquifyTile extends Point {
    width: number
    height: number
    field: Float32Array
    scratch: Float32Array
}

export interface LiquifyFrame extends Point {
    index: number
    sourceX: number
    sourceY: number
    restore: number
    x0: number
    y0: number
    x1: number
    y1: number
    fractionX: number
    fractionY: number
    samples: Point[]
}

export type PendingLiquifyFrame = Pick<LiquifyFrame, 'index' | 'x' | 'y'> & Partial<LiquifyFrame>

export type ImageConfig = {
    viewport?: {
        element?: ImageConfigInputFields['viewport'];
        fit?: ImageConfigInputFields['fitMode'];
        zoom?: {
            value?: ImageConfigInputFields['zoom'];
            min?: ImageConfigInputFields['minZoom'];
            max?: ImageConfigInputFields['maxZoom'];
            step?: ImageConfigInputFields['zoomStep'];
            wheel?: {
                enabled?: ImageConfigInputFields['wheelZoomEnabled'];
            };
            pinch?: {
                enabled?: ImageConfigInputFields['pinchZoomEnabled'];
            };
            doubleClick?: {
                enabled?: ImageConfigInputFields['doubleClickZoomEnabled'];
            };
        };
        pan?: {
            offset?: Partial<ImageConfigFields['pan']>;
            bounds?: ImageConfigInputFields['panBounds'];
            dragPan?: {
                enabled?: ImageConfigInputFields['dragPanEnabled'];
            };
        };
        rotation?: {
            value?: ImageConfigInputFields['rotation'];
            step?: ImageConfigInputFields['rotationStep'];
        };
        flip?: {
            horizontal?: {
                enabled?: ImageConfigInputFields['flipHorizontalEnabled'];
            };
            vertical?: {
                enabled?: ImageConfigInputFields['flipVerticalEnabled'];
            };
        };
    };
    src?: ImageConfigInputFields['src'];
    document?: {
        width?: ImageConfigInputFields['canvasWidth'];
        height?: ImageConfigInputFields['canvasHeight'];
        background?: ImageConfigInputFields['canvasBackgroundColor'];
    };
    shortcuts?: {
        enabled?: ImageConfigInputFields['keyboardShortcutsEnabled'];
    };
    events?: {
        onChange?: ImageConfigInputFields['onChange'];
        onError?: ImageConfigInputFields['onError'];
    };
};

export interface ImageReactiveConfigViewportZoomWheel {
    enabled: ImageConfigFields['wheelZoomEnabled'];
}

export interface ImageReactiveConfigViewportZoomPinch {
    enabled: ImageConfigFields['pinchZoomEnabled'];
}

export interface ImageReactiveConfigViewportZoomDoubleClick {
    enabled: ImageConfigFields['doubleClickZoomEnabled'];
}

export interface ImageReactiveConfigViewportZoom {
    value: ImageConfigFields['zoom'];
    min: ImageConfigFields['minZoom'];
    max: ImageConfigFields['maxZoom'];
    step: ImageConfigFields['zoomStep'];
    get wheel(): ImageReactiveConfigViewportZoomWheel;
    set wheel(value: {
        enabled?: ImageConfigInputFields['wheelZoomEnabled'];
    });
    get pinch(): ImageReactiveConfigViewportZoomPinch;
    set pinch(value: {
        enabled?: ImageConfigInputFields['pinchZoomEnabled'];
    });
    get doubleClick(): ImageReactiveConfigViewportZoomDoubleClick;
    set doubleClick(value: {
        enabled?: ImageConfigInputFields['doubleClickZoomEnabled'];
    });
}

export interface ImageReactiveConfigViewportPanDragPan {
    enabled: ImageConfigFields['dragPanEnabled'];
}

export interface ImageReactiveConfigViewportPan {
    get offset(): ImageConfigFields['pan'];
    set offset(value: Partial<ImageConfigFields['pan']>);
    bounds: ImageConfigFields['panBounds'];
    get dragPan(): ImageReactiveConfigViewportPanDragPan;
    set dragPan(value: {
        enabled?: ImageConfigInputFields['dragPanEnabled'];
    });
}

export interface ImageReactiveConfigViewportRotation {
    value: ImageConfigFields['rotation'];
    step: ImageConfigFields['rotationStep'];
}

export interface ImageReactiveConfigViewportFlipHorizontal {
    enabled: ImageConfigFields['flipHorizontalEnabled'];
}

export interface ImageReactiveConfigViewportFlipVertical {
    enabled: ImageConfigFields['flipVerticalEnabled'];
}

export interface ImageReactiveConfigViewportFlip {
    get horizontal(): ImageReactiveConfigViewportFlipHorizontal;
    set horizontal(value: {
        enabled?: ImageConfigInputFields['flipHorizontalEnabled'];
    });
    get vertical(): ImageReactiveConfigViewportFlipVertical;
    set vertical(value: {
        enabled?: ImageConfigInputFields['flipVerticalEnabled'];
    });
}

export interface ImageReactiveConfigViewport {
    element: ImageConfigFields['viewport'];
    fit: ImageConfigFields['fitMode'];
    get zoom(): ImageReactiveConfigViewportZoom;
    set zoom(value: {
        value?: ImageConfigInputFields['zoom'];
        min?: ImageConfigInputFields['minZoom'];
        max?: ImageConfigInputFields['maxZoom'];
        step?: ImageConfigInputFields['zoomStep'];
        wheel?: {
            enabled?: ImageConfigInputFields['wheelZoomEnabled'];
        };
        pinch?: {
            enabled?: ImageConfigInputFields['pinchZoomEnabled'];
        };
        doubleClick?: {
            enabled?: ImageConfigInputFields['doubleClickZoomEnabled'];
        };
    });
    get pan(): ImageReactiveConfigViewportPan;
    set pan(value: {
        offset?: Partial<ImageConfigFields['pan']>;
        bounds?: ImageConfigInputFields['panBounds'];
        dragPan?: {
            enabled?: ImageConfigInputFields['dragPanEnabled'];
        };
    });
    get rotation(): ImageReactiveConfigViewportRotation;
    set rotation(value: {
        value?: ImageConfigInputFields['rotation'];
        step?: ImageConfigInputFields['rotationStep'];
    });
    get flip(): ImageReactiveConfigViewportFlip;
    set flip(value: {
        horizontal?: {
            enabled?: ImageConfigInputFields['flipHorizontalEnabled'];
        };
        vertical?: {
            enabled?: ImageConfigInputFields['flipVerticalEnabled'];
        };
    });
}

export interface ImageReactiveConfigDocument {
    width: ImageConfigFields['canvasWidth'];
    height: ImageConfigFields['canvasHeight'];
    background: ImageConfigFields['canvasBackgroundColor'];
}

export interface ImageReactiveConfigShortcuts {
    enabled: ImageConfigFields['keyboardShortcutsEnabled'];
}

export interface ImageReactiveConfigEvents {
    onChange?: ImageConfigFields['onChange'];
    onError?: ImageConfigFields['onError'];
}

export interface ImageReactiveConfig {
    get viewport(): ImageReactiveConfigViewport;
    set viewport(value: {
        element?: ImageConfigInputFields['viewport'];
        fit?: ImageConfigInputFields['fitMode'];
        zoom?: {
            value?: ImageConfigInputFields['zoom'];
            min?: ImageConfigInputFields['minZoom'];
            max?: ImageConfigInputFields['maxZoom'];
            step?: ImageConfigInputFields['zoomStep'];
            wheel?: {
                enabled?: ImageConfigInputFields['wheelZoomEnabled'];
            };
            pinch?: {
                enabled?: ImageConfigInputFields['pinchZoomEnabled'];
            };
            doubleClick?: {
                enabled?: ImageConfigInputFields['doubleClickZoomEnabled'];
            };
        };
        pan?: {
            offset?: Partial<ImageConfigFields['pan']>;
            bounds?: ImageConfigInputFields['panBounds'];
            dragPan?: {
                enabled?: ImageConfigInputFields['dragPanEnabled'];
            };
        };
        rotation?: {
            value?: ImageConfigInputFields['rotation'];
            step?: ImageConfigInputFields['rotationStep'];
        };
        flip?: {
            horizontal?: {
                enabled?: ImageConfigInputFields['flipHorizontalEnabled'];
            };
            vertical?: {
                enabled?: ImageConfigInputFields['flipVerticalEnabled'];
            };
        };
    });
    src: ImageConfigFields['src'];
    get document(): ImageReactiveConfigDocument;
    set document(value: {
        width?: ImageConfigInputFields['canvasWidth'];
        height?: ImageConfigInputFields['canvasHeight'];
        background?: ImageConfigInputFields['canvasBackgroundColor'];
    });
    get shortcuts(): ImageReactiveConfigShortcuts;
    set shortcuts(value: {
        enabled?: ImageConfigInputFields['keyboardShortcutsEnabled'];
    });
    get events(): ImageReactiveConfigEvents;
    set events(value: {
        onChange?: ImageConfigInputFields['onChange'];
        onError?: ImageConfigInputFields['onError'];
    });
}

export type ImageConfigSnapshot = Readonly<Omit<ImageReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
