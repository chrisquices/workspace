export type LumiState = {
    status: 'loading' | 'ready' | 'error' | 'destroyed';
    width: number;
    height: number;
    backgroundColor: string;
    characterColor: string;
    reducedMotion: boolean;
    animating: boolean;
};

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

    /** Initial snapshot, then meaningful changes; animation frames do not emit state. */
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

    /** Immutable closed contour of alternating x/y coordinates; replace to change the silhouette. */
    outline: readonly number[];
    eyes: readonly Readonly<LumiEllipse>[];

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
