export type LumiMode = 'void' | 'companion';

export type LumiState = {
    id: string;
    label: string;
    layer: number;

    /** Conservative rendered bounds in scene CSS pixels, including dispersed particles. */
    bounds: LumiBounds;
    status: 'loading' | 'ready' | 'error' | 'destroyed';
    width: number;
    height: number;
    backgroundColor: string;
    characterColor: string;
    reducedMotion: boolean;
    animating: boolean;
    bouncing: boolean;
    moving: boolean;
    mode: LumiMode;
    ground: boolean;
    locomotion: 'free' | 'grounded' | 'floating' | 'landing';
    morphing: boolean;
    shape: 'body' | 'custom';
    size: LumiShapeSize;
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
    expression: LumiExpression;
    expressing: boolean;
    blinking: boolean;
    character: {id: string; label: string} | null;
    expressions: {id: string; label: string}[];
    abilities: {move: boolean; bounce: boolean; blink: boolean; attention: boolean};
};

/** null restores the authored base pose; expression identifiers belong to the character. */
export type LumiExpression = string | null;

export type LumiError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type LumiFailureId = 'renderer-init-failed' | 'render-failed';

export type LumiConfig = {

    /** Selected by the host application at construction; cannot be replaced through reactive config. */
    renderer: LumiRendererFactory;

    /** Void preserves free hopping and an opaque backdrop. Companion uses transparent rendering. */
    mode?: LumiMode;

    /** Optional viewport floor in companion mode. Ignored in void; defaults to false. */
    ground?: boolean;

    /** Six-digit hex backdrop color in void mode. Defaults to #000000. Companion backdrop is transparent. */
    backgroundColor?: string;

    /** Opaque six-digit hex color. Defaults to #ffffff. */
    characterColor?: string;

    /** Construction-only limit on simultaneously live objects. Defaults to 8. */
    maxObjects?: number;

    /** Initial snapshot, then meaningful changes and hop boundaries; no per-frame position notifications. */
    onChange?: (state: LumiSceneState) => void;
    onError?: (error: LumiError) => void;
};

export type LumiReactiveConfig = {
    mode: LumiMode;
    ground: boolean;
    backgroundColor: string;
    characterColor: string;
    onChange: LumiConfig['onChange'];
    onError: LumiConfig['onError'];
};

export type LumiOptions = {

    /** A host with an explicit CSS size. Lumi appends and owns only its canvas. */
    element: HTMLElement;
    config: LumiConfig;
};

export type LumiObjectEngine = {
    readonly id: string;
    getState: () => LumiState;

    /** Change-only subscription; duplicate listener identities share an unsubscribe. */
    subscribe: (listener: (state: LumiState) => void) => () => void;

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
     * In companion mode, grounded movement stays on the floor (y is ignored); airborne movement floats.
     */
    moveTo: (x: number, y: number) => boolean;

    /** Companion only: float to a resting center in host CSS pixels. Retargets immediately; clamps to fit.
     * Uses the character's move capability. Hidden hosts pause; reduced motion places immediately.
     * Coordinates follow the viewport proportionally on resize. Ground is not required.
     */
    floatTo: (x: number, y: number) => boolean;

    /** Companion only: float down to the enabled viewport floor at the current horizontal position. */
    land: () => boolean;

    /**
     * Look toward finite host-local CSS-pixel coordinates. Gaze is bounded; nearby targets add a small lean.
     * Returns false when unavailable or unchanged. Reduced motion positions eyes immediately without leaning.
     */
    lookAt: (x: number, y: number) => boolean;

    /** Ease back to neutral; immediate with reduced motion. Safe to repeat and after destruction. */
    clearAttention: () => void;

    /** Blend to a character-declared pose; null restores its base. Retains supported gaze, blink, and movement. */
    setExpression: (expression: LumiExpression) => boolean;

    /** Play the character's declared blink, when available. */
    blink: () => boolean;

    /**
     * Validate and apply a lumi-character/1, lumi-shape/1, or lumi-shape/2 definition. Invalid input throws before mutation.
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

export type LumiObjectOptions = {
    id: string;
    definition: unknown;
    x: number;
    y: number;
    layer?: number;
};

export type LumiSceneState = {
    mode: LumiMode;
    ground: boolean;
    status: LumiState['status'];
    width: number;
    height: number;
    hidden: boolean;
    backgroundColor: string;
    characterColor: string;
    reducedMotion: boolean;
    animating: boolean;
    maxObjects: number;
    objects: LumiState[];
};

export type LumiEngine = {
    readonly config: LumiReactiveConfig;
    getState: () => LumiSceneState;
    subscribe: (listener: (state: LumiSceneState) => void) => () => void;

    /** Validate and mount in its base pose. Returns null when the scene cannot admit an object. */
    addObject: (options: LumiObjectOptions) => LumiObjectEngine | null;
    getObject: (id: string) => LumiObjectEngine | null;
    removeObject: (id: string) => boolean;
    destroy: () => void;
};

/** Shared environment owned by the scene, never by an individual object. */
export type LumiEnvironment = {
    mode: LumiMode;
    ground: boolean;
    width: number;
    height: number;
    hidden: boolean;
    reducedMotion: boolean;
    backgroundColor: string;
    characterColor: string;
};

export type LumiObjectRuntimeOptions = {
    id: string;
    layer: number;
    x: number;
    y: number;
    definition: LumiPreparedScene;
    environment: LumiEnvironment;
    onChange: () => void;
    invalidate: () => void;
};

export type LumiObjectRuntime = {
    engine: LumiObjectEngine;
    advance: (delta: number) => void;
    syncEnvironment: () => void;
    getFrame: () => LumiRenderFrame;
    isAnimating: () => boolean;
    destroy: () => void;
};

/** Private, persistent grain identity and resting position. */
export type LumiGrain = {
    particle: LumiParticle;
    x: number;
    y: number;
    phase: number;
    drift: number;
};

export type LumiParticle = {
    x: number;
    y: number;
    radius: number;
    alpha: number;
};

export type LumiPoint = {
    x: number;
    y: number;
};

/** Internal floating path, expressed in viewport proportions. */
export type LumiFlight = {
    from: LumiPoint;
    to: LumiPoint;
    started: number;
    duration: number;
    landing: boolean;
};

export type LumiShapeCommand = ['M' | 'L', number, number] | ['C', number, number, number, number, number, number] | ['Z'];

export type LumiShapeTransition = {
    durationMs: number;
    easing: 'linear' | 'smoothstep';
    dispersion: number;
    dissolveEnd: number;
    assembleEnd: number;
};

export type LumiShapeInstruction = {
    schema: 'lumi-shape/1';
    action: 'morph';
    target: {commands: LumiShapeCommand[]};
    transition: LumiShapeTransition;
};

export type LumiShapeSize = 'small' | 'base' | 'large';

export type LumiPartTransform = {x: number; y: number; rotation: number; scaleX: number; scaleY: number};

export type LumiShapePart = {
    id: string;
    parent?: string;
    pivot?: [number, number];
    transform?: LumiPartTransform;
    paths: {paint: 'body' | 'cutout'; commands: LumiShapeCommand[]}[];
};

export type LumiKeyframe = LumiPartTransform & {at: number};

export type LumiShapeAnimation = {
    durationMs: number;
    iterations: number;
    easing: 'linear' | 'smoothstep';
    tracks: {part: string; keyframes: LumiKeyframe[]}[];
};

export type LumiSceneInstruction = {
    schema: 'lumi-shape/2';
    action: 'morph';
    size?: LumiShapeSize;
    target: {parts: LumiShapePart[]};
    transition: LumiShapeTransition;
    animation?: LumiShapeAnimation;
};

/** Affine matrices map author coordinates into renderer-neutral body coordinates. */
export type LumiMatrix = [number, number, number, number, number, number];

export type LumiSurfacePath = {paint: 'body' | 'cutout'; points: readonly LumiPoint[]};

export type LumiRenderPart = {paths: readonly LumiSurfacePath[]; matrix: LumiMatrix};

export type LumiPreparedPart = {
    id: string;
    parent: number;
    pivot: LumiPoint;
    transform: LumiPartTransform;
    paths: LumiSurfacePath[];
    keyframes: LumiKeyframe[];
};

export type LumiBounds = {left: number; top: number; right: number; bottom: number};

export type LumiInterval = [number, number];

export type LumiIntervalMatrix = [LumiInterval, LumiInterval, LumiInterval, LumiInterval, LumiInterval, LumiInterval];

export type LumiPreparedScene = {
    parts: LumiPreparedPart[];
    size: LumiShapeSize;
    factor: number;
    transition: LumiShapeTransition;
    animation: LumiShapeAnimation | null;
    bounds: LumiBounds;
    character?: LumiPreparedCharacter;
};

export type LumiCharacterAbilities = {
    move: boolean;
    bounce: boolean;
    blink?: {parts: string[]; durationMs: number; automatic: boolean; intervalMs: [number, number]};
    attention?: {parts: string[]; range: [number, number]};
    breathing?: {periodMs: number; amplitude: number};
};

export type LumiCharacterInstruction = {
    schema: 'lumi-character/1';
    id: string;
    label: string;
    model: Omit<LumiSceneInstruction, 'animation'>;
    expressions: {
        id: string;
        label: string;
        durationMs: number;
        easing: 'linear' | 'smoothstep';
        parts: {part: string; paths?: LumiShapePart['paths']; transform?: LumiPartTransform}[];
    }[];
    abilities: LumiCharacterAbilities;
};

export type LumiPreparedCharacter = {
    id: string;
    label: string;
    base: LumiRenderPart[];
    expressions: {id: string; label: string; durationMs: number; easing: 'linear' | 'smoothstep'; frame: LumiRenderPart[]}[];
    abilities: LumiCharacterAbilities;
};

export type LumiSampleTriangle = LumiTriangle & {part: number; path: number};

export type LumiSamplePart = {paths: {paint: 'body' | 'cutout'; points: LumiPoint[]; bounds: LumiBounds}[]};

/** Prepared geometry and animation state are private to the core. */
export type LumiPreparedShape = {
    outline: number[];
    points: LumiPoint[];
    transition: LumiShapeTransition;
};

export type LumiTriangle = {
    a: LumiPoint;
    b: LumiPoint;
    c: LumiPoint;
    cumulativeArea: number;
};

export type LumiMorph = {
    started: number;
    sourceScale: number;
    transition: LumiShapeTransition;
    scene: LumiPreparedScene;
    parts: LumiRenderPart[];
    targetCount: number;
    from: LumiPoint[];
    to: LumiPoint[];
    motion: LumiParticleMotion;
};

/** Private fixed-step simulation, owned by one morph and released with it. */
export type LumiParticleMotion = {
    positions: Float64Array;
    previousPositions: Float64Array;
    velocities: Float64Array;
    variation: Float32Array;
    phase: number;
    step: number;
    steps: number;
};

export type LumiEllipse = {
    x: number;
    y: number;
    radiusX: number;
    radiusY: number;
};

/** Renderer-neutral local geometry, transformed into CSS pixels by position and scale. */
export type LumiRenderFrame = {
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
    parts: readonly LumiRenderPart[];
    surfaceBounds: LumiBounds;

    /** Closed local contours of alternating x/y coordinates, including expression, gaze, and blink deformation. */
    eyes: readonly (readonly number[])[];

    /** Persistent particle identities are their indices, independent of the rendering backend. */
    particles: readonly Readonly<LumiParticle>[];

    /** 1 shows an opaque silhouette; 0 shows individual particles. Idle is always 1. */
    solidity: number;
};

export type LumiSceneFrame = {
    backgroundColor: string;
    backgroundAlpha: number;
    objects: readonly {id: string; frame: Readonly<LumiRenderFrame>}[];
};

export type LumiRendererOptions = {
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
    resolution: number;
};

export type LumiRenderer = {
    resize: (width: number, height: number, resolution: number) => void;

    /** Borrowed frame: read synchronously, never mutate or retain its mutable records. */
    render: (frame: Readonly<LumiSceneFrame>) => void;

    /** Immediately release this object's drawing resources, even while the scene is hidden. */
    removeObject: (id: string) => void;

    /** Release owned resources only. May be called immediately after a late initialization. */
    destroy: () => void;
};

/** Reject initialization on failure; clean up partial resources before rejecting. */
export type LumiRendererFactory = (options: LumiRendererOptions) => LumiRenderer | Promise<LumiRenderer>;
