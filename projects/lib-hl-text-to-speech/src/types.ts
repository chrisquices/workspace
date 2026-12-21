
/** One browser utterance per request. No chunking, recognition, recording, audio export, or cloud adapters. */
export type TextToSpeechId = string;

/** Empty means the bounded discovery pass ended without voices, not that synthesis is permanently unavailable. */
export type TextToSpeechVoicesStatus = 'unsupported' | 'loading' | 'ready' | 'empty';

/** Owned description only. Native SpeechSynthesisVoice objects remain private to the captured host realm. */
export type TextToSpeechVoice = {
    voiceURI: string;
    name: string;
    lang: string;
    localService: boolean;
    default: boolean;
};

export type TextToSpeechSettings = {

    /**
     * Null delegates voice selection to the browser. A nonempty URI must match exactly one discovered voice.
     * Missing/ambiguous explicit voices fail; they never silently fall back to a different voice.
     * URI identifies a browser-provided voice, not a URL to fetch or a custom voice to install.
     */
    voiceURI: string | null;

    /**
     * Null uses the explicit voice's language, or leaves native lang unset when voiceURI is also null.
     * Otherwise a nonempty, whitespace-free language tag, passed through without normalization/detection.
     * A supplied explicit voice and lang must match case-insensitively; mismatches fail before dispatch.
     * Syntactic tag support and actual pronunciation remain browser/service responsibilities.
     */
    lang: string | null;

    /** Finite 0.1..10, default 1. Specific voices may support a narrower effective range. */
    rate: number;

    /** Finite 0..2, default 1. */
    pitch: number;

    /** Finite 0..1, default 1. */
    volume: number;
};

/** Missing or undefined fields inherit configuration at admission; null explicitly restores browser selection. */
export type TextToSpeechSpeakOptions = Partial<TextToSpeechSettings> & {

    /** False by default. True stops all owned requests before admitting this replacement, after validation succeeds. */
    interrupt?: boolean;
};

/** Settings are captured per request. Null voiceURI/lang retain their browser-selection meaning until dispatch. */
export type TextToSpeechRequestSnapshot = TextToSpeechSettings & {
    id: TextToSpeechId;
    text: string;
};

/**
 * Optional service-reported position, never synthesized by a timer. No native event/utterance escapes.
 * Indices/lengths are UTF-16 code units in the original text, not bytes, percentages, or guaranteed word positions.
 */
export type TextToSpeechBoundary = {
    id: TextToSpeechId;
    charIndex: number;
    charLength: number | null;

    /** Native elapsed seconds, when available. Zero can mean unknown or an actual zero; never a predicted duration. */
    elapsedTime: number | null;
    name: string;
};

export type TextToSpeechState = {
    config: TextToSpeechConfigSnapshot;

    /** Required native API presence in the current captured host, not permission or successful playback. */
    supported: boolean;
    voicesStatus: TextToSpeechVoicesStatus;
    voices: TextToSpeechVoice[];

    /** One submitted utterance, including while awaiting its start event. Null when no owned native work exists. */
    active: TextToSpeechRequestSnapshot | null;

    /** Private FIFO projected into independent descriptions; excludes active. No completed request history. */
    queued: TextToSpeechRequestSnapshot[];

    /** Native start observed and no terminal event yet. Can remain true while paused. */
    speaking: boolean;

    /** Engine pause intent / queue hold, not proof that an underlying service honored pause sample-accurately. */
    paused: boolean;

    /** Latest valid boundary for active, otherwise null; reset when the active request changes. */
    boundary: TextToSpeechBoundary | null;
    destroyed: boolean;
};

export type TextToSpeechError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type TextToSpeechConfigInputFields = Partial<TextToSpeechSettings> & {

    /** Positive integer milliseconds, at most 2147483647; default 5000. Captured per discovery pass. */
    voiceLoadTimeoutMs?: number;

    /** Initial construction snapshot, then meaningful state changes. Each delivery owns its nested records. */
    onChange?: (state: TextToSpeechState) => void;

    /** Best-effort native word/sentence boundaries; missing events are normal for some voices/services. */
    onBoundary?: (boundary: TextToSpeechBoundary) => void;

    /** Runtime failures through the shared reporter; no retained error state or raw native event/utterance. */
    onError?: (error: TextToSpeechError) => void;
};

/** Settings affect future admissions; callback replacement affects subsequent delivery for existing requests too. */
export type TextToSpeechConfigFields = TextToSpeechSettings & {
    voiceLoadTimeoutMs: number;
    onChange: TextToSpeechConfigInputFields['onChange'];
    onBoundary: TextToSpeechConfigInputFields['onBoundary'];
    onError: TextToSpeechConfigInputFields['onError'];
};

export type TextToSpeechOptions = {

    /**
     * Realm anchor only: capture its ownerDocument/defaultView once. No DOM rendering, mutation, or keyboard handlers.
     * Disconnection is acceptable; adoption/navigation invalidates new actions. Recreate for another document.
     * Adoption still permits cleanup of owned speech in the original window while its captured document is current.
     * Native dependencies and timers always come from this host, never ambient window/document/navigator.
     */
    element: HTMLElement;
    config: TextToSpeechConfig;
};

/**
 * Use one controller per host window and share it between consumers. Native pause/resume/cancel affect the entire
 * host synthesizer. Concurrent controllers/direct native callers are unsupported; their work cannot be isolated.
 * No global registry, singleton, DOM expando, or cross-window broker is introduced. Before taking an idle native
 * slot, reject an already speaking/pending/paused foreign synthesizer as speech-busy without touching it.
 * This is a contention check, not an ownership lock against unrelated code queuing speech later.
 *
 * Immediate malformed inputs throw TypeError. Valid operational failures report and resolve false; requested
 * stop/interrupt/destroy resolve affected speech promises false without reporting expected cancellation errors.
 * State and Promise results are committed before consumer callouts; stale native events cannot change them.
 * No callout runs between final host/request checks and native submission on the immediate path.
 *
 * Native submission from an idle, unpaused speak() occurs in that same synchronous turn. Voice discovery is never
 * awaited there. Call from a user gesture where required; queued playback cannot preserve that gesture and may
 * fail with not-allowed. No silent retries, synthetic clicks, silent unlock utterances, or permission preflights.
 */
export type TextToSpeechEngine = {
    readonly config: TextToSpeechReactiveConfig;
    getState: () => TextToSpeechState;

    /** Change-only; duplicate function identity shares one idempotent unsubscribe. No delivery after destruction. */
    subscribe: (listener: (state: TextToSpeechState) => void) => () => void;

    /** Return copied voice descriptions without polling or native access. */
    getVoices: () => TextToSpeechVoice[];

    /**
     * Read immediately, then use voiceschanged plus 250 ms bounded polling while empty, with a monotonic deadline.
     * Calls share an in-flight pass but each fulfillment receives its own array/records. Nonempty lists resolve
     * immediately; timeout resolves [] and reports voices-timeout once for that pass. Unsupported/host loss returns
     * [] and reports speech-unavailable. Later explicit calls may retry; construction starts one pass automatically.
     * Keep the instance voiceschanged listener until destruction, even after completion/timeout, to observe changes.
     * Discovery does not block default-voice speech: an empty list is not proof native speak() cannot succeed.
     */
    loadVoices: () => Promise<TextToSpeechVoice[]>;

    /**
     * Nonempty, non-whitespace-only text; preserve original text exactly. No engine-imposed universal byte limit.
     * One fresh native utterance per request; long text may fail with the browser's text-too-long code.
     * Capture and validate scalar settings before admission. An explicit URI must resolve both at admission and
     * dispatch. A failed replacement's validation/voice resolution must not stop the existing queue.
     * Append to owned FIFO by default; submit only its head to the native queue. Never mutate submitted utterances.
     * Resolve true only on natural end. Runtime failure resolves false and allows the next request to advance.
     * No completion deadline: if the browser omits terminal events, the request stays pending until stop/destroy.
     * No rejection for normal native failures; this is not an async function so immediate validation can throw.
     */
    speak: (text: string, options?: TextToSpeechSpeakOptions) => Promise<boolean>;

    /** Hold the owned queue and request native pause for active. Idle/already paused returns false without native calls. */
    pause: () => boolean;

    /**
     * Release an owned pause even if active ended meanwhile, then resume/advance. Not paused returns false.
     * Retry any failed cancellation before releasing its owned pause.
     */
    resume: () => boolean;

    /**
     * Detach/invalidate all owned requests, clear queue/pause/boundary, and settle them false exactly once.
     * Cancel native work only when an owned utterance was submitted. Native cancel does not reset paused: release
     * a native pause requested by this instance after successful cancellation, before later dispatch. Idle stop is a no-op.
     * Returns whether owned work or a pause was cleared. Does not await native cancellation events.
     * Failed native cleanup remains owned for an explicit control retry; a failed pause release keeps paused true.
     * Requests blocked by a cleanup failure settle false without being submitted.
     */
    stop: () => boolean;

    /**
     * Idempotent. Mark destroyed/invalidate generations first; separate action validity from native cleanup validity.
     * An adopted anchor rejects new actions but does not prevent cleanup in its still-current original document.
     * Retain captured native access/ownership until best-effort cancellation and owned-pause release complete.
     * Before each native cleanup call, check that the captured window still exposes the original document,
     * independently of anchor ownership and destroyed/hostLost flags. Never look up or use successor-document APIs.
     * Settle speech false and discovery [] immediately, without final notifications/errors. Detach all listeners,
     * clear timers/subscriptions/config, release text/native voices/utterances/resolvers/callbacks/original options.
     * Afterward snapshots are terminal, voices/queue empty, active/boundary null, supported/speaking/paused false.
     * Actions return false/[] without examining inputs or accessing native APIs; config assignments cannot revive it.
     * Host loss follows the same owned-work cleanup but reports speech-unavailable once and leaves destroy callable.
     */
    destroy: () => void;
};

/** Private original-realm dependencies. Presence checks cannot promise a working installed voice/service. */
export type TextToSpeechNativeAccess = {
    synthesis: SpeechSynthesis;
    utteranceConstructor: typeof SpeechSynthesisUtterance;
    getVoices: SpeechSynthesis['getVoices'];
    speak: SpeechSynthesis['speak'];
    cancel: SpeechSynthesis['cancel'];
    pause: SpeechSynthesis['pause'];
    resume: SpeechSynthesis['resume'];
    performance: Performance;
    now: Performance['now'];
    setTimeout: Window['setTimeout'];
    clearTimeout: Window['clearTimeout'];
};

/** Private immutable-by-contract capture; no request getters or override containers survive admission. */
export type TextToSpeechAdmission = {
    text: string;
    settings: TextToSpeechSettings;
    interrupt: boolean;
};

/** Null voice is a successful browser-default selection, never a failure sentinel. */
export type TextToSpeechVoiceSelection = {
    ok: true;
    voice: SpeechSynthesisVoice | null;
    lang: string | null;
} | {
    ok: false;
    failure: 'speech-voice-unavailable' | 'speech-language-mismatch' | 'speech-unavailable' | 'voices-load-failed';
};

/** Private live request identity. Hold a strong native reference until terminal cleanup; settle never escapes. */
export type TextToSpeechEntry = {
    snapshot: TextToSpeechRequestSnapshot;
    utterance: SpeechSynthesisUtterance | null;
    settle: ((completed: boolean) => void) | null;
    cleanups: (() => void)[];
    settled: boolean;
    submitted: boolean;
};

/** Private bounded pass. Timer callbacks must match this identity and the live engine/host before doing work. */
export type TextToSpeechDiscovery = {
    deadline: number;
    timer: number | null;

    /** Fixed completion snapshot; each loadVoices caller clones it rather than reading mutable current state later. */
    promise: Promise<TextToSpeechVoice[]>;
    settle: ((voices: TextToSpeechVoice[]) => void) | null;
};

/** Fixed report IDs; native error codes are metadata and never dynamically become reporter IDs. */
export type TextToSpeechFailureId = 'speech-unavailable' | 'speech-busy' | 'speech-voice-unavailable' | 'speech-language-mismatch' | 'speech-failed' | 'speech-control-failed' | 'voices-timeout' | 'voices-load-failed';

/** Transient reports deferred only across synchronous admission/cleanup; no raw native data is retained. */
export type TextToSpeechFailure = {
    id: TextToSpeechFailureId;
    message: string;
    metadata: {requestId: TextToSpeechId; nativeCode?: string} | null;
};

/** Initial validated realm capture, made before evaluating any caller configuration getters. */
export type TextToSpeechHostOptions = TextToSpeechOptions & {
    hostDocument: Document;
    hostWindow: Window;
};

export type TextToSpeechConfig = {
    voice?: {
        uri?: TextToSpeechConfigInputFields['voiceURI'];
        lang?: TextToSpeechConfigInputFields['lang'];
        loadTimeoutMs?: TextToSpeechConfigInputFields['voiceLoadTimeoutMs'];
    };
    speech?: {
        rate?: TextToSpeechConfigInputFields['rate'];
        pitch?: TextToSpeechConfigInputFields['pitch'];
        volume?: TextToSpeechConfigInputFields['volume'];
    };
    events?: {
        onChange?: TextToSpeechConfigInputFields['onChange'];
        onBoundary?: TextToSpeechConfigInputFields['onBoundary'];
        onError?: TextToSpeechConfigInputFields['onError'];
    };
};

export interface TextToSpeechReactiveConfigVoice {
    uri: TextToSpeechConfigFields['voiceURI'];
    lang: TextToSpeechConfigFields['lang'];
    loadTimeoutMs: TextToSpeechConfigFields['voiceLoadTimeoutMs'];
}

export interface TextToSpeechReactiveConfigSpeech {
    rate: TextToSpeechConfigFields['rate'];
    pitch: TextToSpeechConfigFields['pitch'];
    volume: TextToSpeechConfigFields['volume'];
}

export interface TextToSpeechReactiveConfigEvents {
    onChange?: TextToSpeechConfigFields['onChange'];
    onBoundary?: TextToSpeechConfigFields['onBoundary'];
    onError?: TextToSpeechConfigFields['onError'];
}

export interface TextToSpeechReactiveConfig {
    get voice(): TextToSpeechReactiveConfigVoice;
    set voice(value: {
        uri?: TextToSpeechConfigInputFields['voiceURI'];
        lang?: TextToSpeechConfigInputFields['lang'];
        loadTimeoutMs?: TextToSpeechConfigInputFields['voiceLoadTimeoutMs'];
    });
    get speech(): TextToSpeechReactiveConfigSpeech;
    set speech(value: {
        rate?: TextToSpeechConfigInputFields['rate'];
        pitch?: TextToSpeechConfigInputFields['pitch'];
        volume?: TextToSpeechConfigInputFields['volume'];
    });
    get events(): TextToSpeechReactiveConfigEvents;
    set events(value: {
        onChange?: TextToSpeechConfigInputFields['onChange'];
        onBoundary?: TextToSpeechConfigInputFields['onBoundary'];
        onError?: TextToSpeechConfigInputFields['onError'];
    });
}

export type TextToSpeechConfigSnapshot = Readonly<Omit<TextToSpeechReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
