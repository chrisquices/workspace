export type PartigenState = {
    id: string;
    label: string;
    layer: number;

    /** Conservative rendered bounds in scene CSS pixels, including dispersed particles. */
    bounds: PartigenBounds;
    status: 'loading' | 'ready' | 'error' | 'destroyed';
    width: number;
    height: number;
    backgroundColor: string;
    characterColor: string;
    reducedMotion: boolean;
    animating: boolean;
    bouncing: boolean;
    moving: boolean;
    morphing: boolean;
    shape: 'body' | 'custom';
    size: PartigenShapeSize;
    particleCount: number;
    partCount: number;
    playback: 'none' | 'playing' | 'paused' | 'finished';
    fitsViewport: boolean;
    movementFitsViewport: boolean;

    /** Current resting center along the path, in host CSS pixels; excludes hop lift and breathing. */
    x: number;
    y: number;
    targetX: number | null;
    targetY: number | null;
    attentionX: number | null;
    attentionY: number | null;
    expression: PartigenExpression;
    expressing: boolean;
    blinking: boolean;
    character: {id: string; label: string} | null;
    expressions: {id: string; label: string}[];
    abilities: {move: boolean; bounce: boolean; blink: boolean; attention: boolean};
};

/** null restores the authored base pose; expression identifiers belong to the character. */
export type PartigenExpression = string | null;

export type PartigenError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type PartigenFailureId = 'renderer-init-failed' | 'render-failed';

export type PartigenConfigInputFields = {

    /** Selected by the host application at construction; cannot be replaced through reactive config. */
    renderer: PartigenRendererFactory;

    /** Actual paint surface resolution. Presets fit the authored aspect ratio to HD or Full HD. */
    paintResolution?: PaintResolution;

    /** Brush radius in CSS pixels and the depth picked on pointer down. Shift selects all layers for one stroke. */
    brushRadius?: number;
    brushDepth?: 'surface' | 'all';
    brushMode?: PaintBrushMode;

    /** Six-digit hex backdrop color. Defaults to #000000. */
    backgroundColor?: string;

    /** Opaque six-digit hex color. Defaults to #ffffff. */
    characterColor?: string;

    /** Construction-only limit on simultaneously live objects. Defaults to 8. */
    maxObjects?: number;

    /** Initial snapshot, then meaningful changes and hop boundaries; no per-frame position notifications. */
    onChange?: (state: PartigenSceneState) => void;
    onError?: (error: PartigenError) => void;
};

export type PartigenConfigFields = {
    renderer: PartigenRendererFactory;
    maxObjects: number;
    paintResolution: PaintResolution;
    brushRadius: number;
    brushDepth: 'surface' | 'all';
    brushMode: PaintBrushMode;
    backgroundColor: string;
    characterColor: string;
    onChange: PartigenConfigInputFields['onChange'];
    onError: PartigenConfigInputFields['onError'];
};

export type PartigenOptions = {

    /** A host with an explicit CSS size. Partigen appends and owns only its canvas. */
    element: HTMLElement;
    config: PartigenConfig;
};

export type PartigenObjectEngine = {
    readonly id: string;
    getState: () => PartigenState;

    /** Change-only subscription; duplicate listener identities share an unsubscribe. */
    subscribe: (listener: (state: PartigenState) => void) => () => void;

    /**
     * Start one bounce in place. Returns true when admitted; requests during a journey or bounce are ignored.
     * Returns false before readiness, after destruction, in hidden/zero-sized hosts, or with reduced motion.
     * An active bounce pauses while hidden and is cancelled if reduced motion becomes enabled.
     */
    bounce: () => boolean;

    /**
     * Move in any direction by short hops and pauses. x and y are finite host-local CSS-pixel coordinates.
     * The target is the body's resting center; the hop arc is applied above the path to that point.
     * Destinations are clamped to keep the whole body inside the host. New targets take effect after
     * the current hop. Returns false when unavailable, unchanged, or bouncing in place.
     * Positions scale with host dimensions on resize. Hidden/zero-sized hosts pause the journey;
     * reduced motion cancels it at the current path position. No implicit wandering.
     */
    moveTo: (x: number, y: number) => boolean;

    /**
     * Look toward finite host-local CSS-pixel coordinates. Gaze is bounded; nearby targets add a small lean.
     * Returns false when unavailable or unchanged. Reduced motion positions eyes immediately without leaning.
     */
    lookAt: (x: number, y: number) => boolean;

    /** Ease back to neutral; immediate with reduced motion. Safe to repeat and after destruction. */
    clearAttention: () => void;

    /** Blend to a character-declared pose; null restores its base. Retains supported gaze, blink, and movement. */
    setExpression: (expression: PartigenExpression) => boolean;

    /** Play the character's declared blink, when available. */
    blink: () => boolean;

    /**
     * Validate and apply a partigen-character/1, partigen-shape/1, or partigen-shape/2 definition. Invalid input throws before mutation.
     * Returns false when unavailable, moving, bouncing, or already morphing. Hidden/zero-sized hosts pause
     * active morphs. Reduced motion completes immediately. Completion retains the generated silhouette.
     */
    applyShape: (instruction: unknown) => boolean;

    /** Cancel motion and restore the active character's base pose, or the original body for a standalone shape. */
    resetShape: () => boolean;

    /** Control the generated timeline; pauses while hidden and finishes under reduced motion. */
    replayAnimation: () => boolean;
    pauseAnimation: () => boolean;
    resumeAnimation: () => boolean;

    /** Change drawing order. Equal layers retain insertion order. */
    setLayer: (layer: number) => boolean;
};

export type PartigenObjectOptions = {
    id: string;
    definition: unknown;
    x: number;
    y: number;
    layer?: number;
};

export type PartigenSceneState = {
    config: PartigenConfigSnapshot;
    paintResolution: PaintResolution;
    brushRadius: number;
    brushDepth: 'surface' | 'all';
    brushMode: PaintBrushMode;
    painting: PaintState | null;
    status: PartigenState['status'];
    width: number;
    height: number;
    hidden: boolean;
    backgroundColor: string;
    characterColor: string;
    reducedMotion: boolean;
    animating: boolean;
    maxObjects: number;
    objects: PartigenState[];
};

export type PartigenEngine = {

    /** Compile every pass before replacing the current painting. Start painting immediately. */
    setPainting: (instruction: unknown, reference?: PartigenRaster) => boolean;
    loadPainting: (instruction: unknown, reference?: PartigenRaster, options?: PaintLoadOptions) => Promise<boolean>;
    appendPaintingPass: (instruction: unknown) => boolean;
    pausePainting: () => boolean;
    playPainting: () => boolean;
    replayPainting: () => boolean;
    seekPainting: (milliseconds: number) => boolean;
    setPaintView: (view: PaintCameraPoint) => boolean;
    inspectPaintLayer: (index: number | null) => boolean;

    /** Captures just the rendered stage. The consumer owns and stops the returned stream tracks. */
    getSceneStream: (fps: number) => MediaStream | null;
    readPaintingFrame: () => PartigenRaster | null;
    createPaintingClip: () => PaintingClip | null;
    readonly config: PartigenReactiveConfig;
    getState: () => PartigenSceneState;
    subscribe: (listener: (state: PartigenSceneState) => void) => () => void;

    /** Validate and mount in its base pose. Returns null when the scene cannot admit an object. */
    addObject: (options: PartigenObjectOptions) => PartigenObjectEngine | null;
    getObject: (id: string) => PartigenObjectEngine | null;
    removeObject: (id: string) => boolean;
    destroy: () => void;
};

/** Shared environment owned by the scene, never by an individual object. */
export type PartigenEnvironment = {
    width: number;
    height: number;
    hidden: boolean;
    reducedMotion: boolean;
    backgroundColor: string;
    characterColor: string;
};

export type PartigenObjectRuntimeOptions = {
    id: string;
    layer: number;
    x: number;
    y: number;
    definition: PartigenPreparedScene;
    environment: PartigenEnvironment;
    onChange: () => void;
    invalidate: () => void;
};

export type PartigenObjectRuntime = {
    engine: PartigenObjectEngine;
    advance: (delta: number) => void;
    syncEnvironment: () => void;
    getFrame: () => PartigenRenderFrame;
    isAnimating: () => boolean;
    destroy: () => void;
};

/** Private, persistent grain identity and resting position. */
export type PartigenGrain = {
    particle: PartigenParticle;
    x: number;
    y: number;
    phase: number;
    drift: number;
};

export type PartigenParticle = {
    color?: number;
    x: number;
    y: number;
    radius: number;
    alpha: number;
};

export type PartigenPoint = {
    color?: number;
    x: number;
    y: number;
};

export type PartigenShapeCommand = ['M' | 'L', number, number] | ['C', number, number, number, number, number, number] | ['Z'];

export type PartigenShapeTransition = {
    durationMs: number;
    easing: 'linear' | 'smoothstep';
    dispersion: number;
    dissolveEnd: number;
    assembleEnd: number;
};

export type PartigenShapeInstruction = {
    schema: 'partigen-shape/1';
    action: 'morph';
    target: {commands: PartigenShapeCommand[]};
    transition: PartigenShapeTransition;
};

export type PartigenShapeSize = 'small' | 'base' | 'large';

export type PartigenPartTransform = {x: number; y: number; rotation: number; scaleX: number; scaleY: number};

export type PartigenShapePart = {
    id: string;
    parent?: string;
    pivot?: [number, number];
    transform?: PartigenPartTransform;
    paths: {paint: 'body' | 'cutout'; color?: string; commands: PartigenShapeCommand[]}[];
};

export type PartigenKeyframe = PartigenPartTransform & {at: number};

export type PartigenShapeAnimation = {
    durationMs: number;
    iterations: number;
    easing: 'linear' | 'smoothstep';
    tracks: {part: string; keyframes: PartigenKeyframe[]}[];
};

export type PartigenSceneInstruction = {
    schema: 'partigen-shape/2';
    action: 'morph';
    size?: PartigenShapeSize;
    target: {parts: PartigenShapePart[]};
    transition: PartigenShapeTransition;
    animation?: PartigenShapeAnimation;
};

/** Affine matrices map author coordinates into renderer-neutral body coordinates. */
export type PartigenMatrix = [number, number, number, number, number, number];

export type PartigenSurfacePath = {paint: 'body' | 'cutout'; color?: string; points: readonly PartigenPoint[]};

export type PartigenRenderPart = {paths: readonly PartigenSurfacePath[]; matrix: PartigenMatrix};

export type PartigenPreparedPart = {
    id: string;
    parent: number;
    pivot: PartigenPoint;
    transform: PartigenPartTransform;
    paths: PartigenSurfacePath[];
    keyframes: PartigenKeyframe[];
};

export type PartigenBounds = {left: number; top: number; right: number; bottom: number};

export type PartigenInterval = [number, number];

export type PartigenIntervalMatrix = [PartigenInterval, PartigenInterval, PartigenInterval, PartigenInterval, PartigenInterval, PartigenInterval];

export type PartigenPreparedScene = {
    parts: PartigenPreparedPart[];
    size: PartigenShapeSize;
    factor: number;
    transition: PartigenShapeTransition;
    animation: PartigenShapeAnimation | null;
    bounds: PartigenBounds;
    character?: PartigenPreparedCharacter;
};

export type PartigenCharacterAbilities = {
    move: boolean;
    bounce: boolean;
    blink?: {parts: string[]; durationMs: number; automatic: boolean; intervalMs: [number, number]};
    attention?: {parts: string[]; range: [number, number]};
    breathing?: {periodMs: number; amplitude: number};
};

export type PartigenCharacterInstruction = {
    schema: 'partigen-character/1';
    id: string;
    label: string;
    model: Omit<PartigenSceneInstruction, 'animation'>;
    expressions: {
        id: string;
        label: string;
        durationMs: number;
        easing: 'linear' | 'smoothstep';
        parts: {part: string; paths?: PartigenShapePart['paths']; transform?: PartigenPartTransform}[];
    }[];
    abilities: PartigenCharacterAbilities;
};

export type PartigenPreparedCharacter = {
    id: string;
    label: string;
    base: PartigenRenderPart[];
    expressions: {id: string; label: string; durationMs: number; easing: 'linear' | 'smoothstep'; frame: PartigenRenderPart[]}[];
    abilities: PartigenCharacterAbilities;
};

export type PartigenSampleTriangle = PartigenTriangle & {part: number; path: number};

export type PartigenSamplePart = {paths: {paint: 'body' | 'cutout'; color?: number; points: PartigenPoint[]; bounds: PartigenBounds}[]};

/** Prepared geometry and animation state are private to the core. */
export type PartigenPreparedShape = {
    outline: number[];
    points: PartigenPoint[];
    transition: PartigenShapeTransition;
};

export type PartigenTriangle = {
    a: PartigenPoint;
    b: PartigenPoint;
    c: PartigenPoint;
    cumulativeArea: number;
};

export type PartigenMorph = {
    started: number;
    sourceScale: number;
    transition: PartigenShapeTransition;
    scene: PartigenPreparedScene;
    parts: PartigenRenderPart[];
    targetCount: number;
    from: PartigenPoint[];
    to: PartigenPoint[];
    motion: PartigenParticleMotion;
};

/** Private fixed-step simulation, owned by one morph and released with it. */
export type PartigenParticleMotion = {
    positions: Float64Array;
    previousPositions: Float64Array;
    velocities: Float64Array;
    variation: Float32Array;
    phase: number;
    step: number;
    steps: number;
};

export type PartigenEllipse = {
    x: number;
    y: number;
    radiusX: number;
    radiusY: number;
};

/** Renderer-neutral local geometry, transformed into CSS pixels by position and scale. */
export type PartigenRenderFrame = {
    backgroundColor: string;
    characterColor: string;
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;

    /** Clockwise rotation in radians, calculated by the core. */
    rotation: number;

    /** Immutable closed contour of alternating x/y coordinates; replace to change the silhouette. */
    outline: readonly number[];

    /** Ordered paint operations; cutouts erase previously painted foreground. Matrices may change each frame. */
    parts: readonly PartigenRenderPart[];
    surfaceBounds: PartigenBounds;

    /** Closed local contours of alternating x/y coordinates, including expression, gaze, and blink deformation. */
    eyes: readonly (readonly number[])[];

    /** Persistent particle identities are their indices, independent of the rendering backend. */
    particles: readonly Readonly<PartigenParticle>[];

    /** 1 shows an opaque silhouette; 0 shows individual particles. Idle is always 1. */
    solidity: number;
};

export type PartigenSceneFrame = {
    backgroundColor: string;
    painting: PartigenPaintFrame | null;
    objects: readonly {id: string; frame: Readonly<PartigenRenderFrame>}[];
};

export type PartigenRendererOptions = {
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
    resolution: number;
};

export type PartigenRenderer = {
    resize: (width: number, height: number, resolution: number) => void;

    /** Borrowed frame: read synchronously, never mutate or retain its mutable records. */
    render: (frame: Readonly<PartigenSceneFrame>) => void;

    /** Immediately release this object's drawing resources, even while the scene is hidden. */
    removeObject: (id: string) => void;

    /** Release owned resources only. May be called immediately after a late initialization. */
    destroy: () => void;
};

/** Reject initialization on failure; clean up partial resources before rejecting. */
export type PartigenRendererFactory = (options: PartigenRendererOptions) => PartigenRenderer | Promise<PartigenRenderer>;

/** Resolved, straight RGBA pixels in row-major order. */
export type PartigenRaster = {width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer>};

export type PaintCameraPoint = {x: number; y: number; zoom: number};

export type StoryShot = {
    id: string; label?: string; plan: PaintPlan; referenceId?: string; startMs: number; endMs: number; holdMs: number; liftMs: number;
    transition?: 'lift' | 'morph';
    camera?: {from: PaintCameraPoint; to: PaintCameraPoint};
};

export type PaintStory = {schema: 'partigen-story/1'; title: string; shots: StoryShot[]};

/** Independent clock sharing immutable authored pigment. read() borrows pixels until the next read. */
export type PaintingClip = {
    width: number; height: number; durationMs: number; title: string;
    read: (milliseconds: number) => Readonly<PartigenRaster>;
};

export type PaintPoint = [number, number];

export type PaintGradient = {from: PaintPoint; to: PaintPoint; colors: [string, string]};

export type PaintPath = {
    commands: PartigenShapeCommand[];
    fill?: string | PaintGradient;
    stroke?: string;
    width?: number;
    opacity?: number;
    softness?: number;
};

export type PaintFlow = {style: 'drift' | 'pour' | 'curl'; distance: number; flightMs: number};

export type PaintPass = {
    label: string;
    durationMs: number;
    angle?: number;
    opacity?: number;
    region?: PaintPoint[];
    flow?: PaintFlow;
    coverage?: 'changes' | 'full';
    reference?: 'sketch' | 'wash' | 'pigment' | 'detail';
    paths?: PaintPath[];
};

export type PaintPlan = {
    schema: 'partigen-paint/1';
    fit?: 'cover' | 'contain';
    title: string;
    size: [number, number];
    paper: string;
    seed: number;
    passes: PaintPass[];
};

export type PaintBrushMode = 'scatter' | 'wind' | 'swirl';

export type PaintResolution = 'original' | 'hd' | 'full-hd';

export type PaintState = {
    view: PaintCameraPoint; fit: 'contain' | 'cover'; inspectedLayer: number | null;
    layers: {label: string; startMs: number; endMs: number; grains: number}[];
    width: number;
    height: number;
    title: string;
    status: 'playing' | 'paused' | 'finished';
    brush: 'idle' | 'dragging' | 'settling';
    pass: number;
    count: number;
    label: string;
    elapsedMs: number;
    durationMs: number;
};

export type PaintGrain = {x: number; y: number; radius: number; alpha: number; color: number; trailX: number; trailY: number};

/** Sparse motion state. The pass and home pixel together identify a grain for its entire lifetime. */
export type PaintStroke = {x: number; y: number; ux: number; uy: number; length: number; sweep: number;
    left: number; right: number; top: number; bottom: number};

export type MovingPaintGrain = {
    pass: number; home: number; x: number; y: number;
    dx: number; dy: number; vx: number; vy: number; targetX: number; targetY: number; hold: number;
};

export type PartigenPaintFrame = PartigenRaster & {view?: PaintCameraPoint; fit?: 'cover' | 'contain'; revision: number; grains: PaintGrain[]};

export type PreparedPass = {instruction: PaintPass; pixels: Uint8ClampedArray<ArrayBuffer>; order: Uint32Array};

/** One visible material sample per covered film pixel. Bare paper has zero alpha. */
export type PaintSurface = {pixels: Uint8ClampedArray<ArrayBuffer>; paper: number[]; frame: PartigenRaster};

export type PreparedPainting = {
    plan: PaintPlan; width: number; height: number; paper: number; paperPixel: number;
    reference: PartigenRaster | null; undercoat: Uint8ClampedArray<ArrayBuffer>; passes: PreparedPass[];
};

export type PaintLoadOptions = {signal?: AbortSignal; onProgress?: (pass: number, count: number) => void};

export type PartigenConfig = {
    rendering: {
        factory: PartigenConfigInputFields['renderer'];
        resolution?: PartigenConfigInputFields['paintResolution'];
        background?: PartigenConfigInputFields['backgroundColor'];
    };
    brush?: {
        radius?: PartigenConfigInputFields['brushRadius'];
        depth?: PartigenConfigInputFields['brushDepth'];
        mode?: PartigenConfigInputFields['brushMode'];
    };
    character?: {
        color?: PartigenConfigInputFields['characterColor'];
    };
    limits?: {
        maxObjects?: PartigenConfigInputFields['maxObjects'];
    };
    events?: {
        onChange?: PartigenConfigInputFields['onChange'];
        onError?: PartigenConfigInputFields['onError'];
    };
};

export interface PartigenReactiveConfigRendering {
    readonly factory: PartigenConfigFields['renderer'];
    resolution: PartigenConfigFields['paintResolution'];
    background: PartigenConfigFields['backgroundColor'];
}

export interface PartigenReactiveConfigBrush {
    radius: PartigenConfigFields['brushRadius'];
    depth: PartigenConfigFields['brushDepth'];
    mode: PartigenConfigFields['brushMode'];
}

export interface PartigenReactiveConfigCharacter {
    color: PartigenConfigFields['characterColor'];
}

export interface PartigenReactiveConfigLimits {
    readonly maxObjects: PartigenConfigFields['maxObjects'];
}

export interface PartigenReactiveConfigEvents {
    onChange?: PartigenConfigFields['onChange'];
    onError?: PartigenConfigFields['onError'];
}

export interface PartigenReactiveConfig {
    get rendering(): PartigenReactiveConfigRendering;
    set rendering(value: {
        resolution?: PartigenConfigInputFields['paintResolution'];
        background?: PartigenConfigInputFields['backgroundColor'];
    });
    get brush(): PartigenReactiveConfigBrush;
    set brush(value: {
        radius?: PartigenConfigInputFields['brushRadius'];
        depth?: PartigenConfigInputFields['brushDepth'];
        mode?: PartigenConfigInputFields['brushMode'];
    });
    get character(): PartigenReactiveConfigCharacter;
    set character(value: {
        color?: PartigenConfigInputFields['characterColor'];
    });
    readonly limits: PartigenReactiveConfigLimits;
    get events(): PartigenReactiveConfigEvents;
    set events(value: {
        onChange?: PartigenConfigInputFields['onChange'];
        onError?: PartigenConfigInputFields['onError'];
    });
}

export type PartigenConfigSnapshot = Readonly<Omit<PartigenReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
