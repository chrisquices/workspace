export type LumiState = {
    status: 'loading' | 'ready' | 'error' | 'destroyed';
    width: number;
    height: number;
    backgroundColor: string;
    characterColor: string;
    reducedMotion: boolean;
    animating: boolean;
    bouncing: boolean;
    moving: boolean;

    /** Current resting center along the path, in host CSS pixels; excludes hop lift and breathing. */
    x: number;
    y: number;
    targetX: number | null;
    targetY: number | null;
    attentionX: number | null;
    attentionY: number | null;
    expression: LumiExpression;
};

export type LumiExpression = 'neutral' | 'curious' | 'happy';

export type LumiError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type LumiFailureId = 'renderer-init-failed' | 'render-failed';

export type LumiConfig = {

    /** Selected by the host application at construction; cannot be replaced through reactive config. */
    renderer: LumiRendererFactory;

    /** Opaque six-digit hex color. Defaults to #000000; also colors the eye cutouts. */
    backgroundColor?: string;

    /** Opaque six-digit hex color. Defaults to #ffffff. */
    characterColor?: string;

    /** Initial snapshot, then meaningful changes and hop boundaries; no per-frame position notifications. */
    onChange?: (state: LumiState) => void;
    onError?: (error: LumiError) => void;
};

export type LumiReactiveConfig = {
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

export type LumiEngine = {
    readonly config: LumiReactiveConfig;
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
     */
    moveTo: (x: number, y: number) => boolean;

    /**
     * Look toward finite host-local CSS-pixel coordinates. Gaze is bounded; nearby targets add a small lean.
     * Returns false when unavailable or unchanged. Reduced motion positions eyes immediately without leaning.
     */
    lookAt: (x: number, y: number) => boolean;

    /** Ease back to neutral; immediate with reduced motion. Safe to repeat and after destruction. */
    clearAttention: () => void;

    /** Blend to a named expression while retaining gaze, blinking, and movement. Immediate with reduced motion. */
    setExpression: (expression: LumiExpression) => boolean;

    /** Idempotently release listeners, animation frames, particles, textures, and renderer. */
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

    /** Closed local contours of alternating x/y coordinates, including expression, gaze, and blink deformation. */
    eyes: readonly (readonly number[])[];

    /** Persistent particle identities are their indices, independent of the rendering backend. */
    particles: readonly Readonly<LumiParticle>[];

    /** 1 shows an opaque silhouette; 0 shows individual particles. Idle is always 1. */
    solidity: number;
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
    render: (frame: Readonly<LumiRenderFrame>) => void;

    /** Release owned resources only. May be called immediately after a late initialization. */
    destroy: () => void;
};

/** Reject initialization on failure; clean up partial resources before rejecting. */
export type LumiRendererFactory = (options: LumiRendererOptions) => LumiRenderer | Promise<LumiRenderer>;
