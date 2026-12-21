
/** Native microphone recognition only; no recording, file transcription, command matching, models, or cloud adapters. */
export type SpeechToTextStatus = 'idle' | 'starting' | 'listening' | 'stopping' | 'aborting';

export type SpeechToTextSettings = {

    /** Null (default) leaves the native language unset. Otherwise a nonempty whitespace-free language tag. */
    lang: string | null;

    /** Default false. Allows multiple final results in one native session; never automatically restarts a session. */
    continuous: boolean;

    /** Default true. Ask for provisional hypotheses, which may change or disappear. */
    interimResults: boolean;

    /** Integer 1..4294967295, default 1. Browser may return fewer alternatives. */
    maxAlternatives: number;
};

export type SpeechToTextAlternative = {

    /** Original service text, preserved exactly including whitespace/punctuation. */
    transcript: string;

    /** Native confidence, 0..1; zero can also mean the service does not supply confidence. */
    confidence: number;
};

export type SpeechToTextResult = {

    /** Native index within this session; retained across reset(), so exposed indices need not begin at zero. */
    index: number;
    isFinal: boolean;

    /** Browser order, best hypothesis first. Deep copied for each delivery. */
    alternatives: SpeechToTextAlternative[];
};

export type SpeechToTextState = {
    config: SpeechToTextConfigSnapshot;

    /** API presence, never a promise of microphone permission, language support, connectivity, or offline processing. */
    supported: boolean;
    status: SpeechToTextStatus;

    /** Settings captured for the active native session, null when idle. Changes to config affect only the next start. */
    session: SpeechToTextSettings | null;

    /** Native activity flags; end events remain observable during abort. Both reset at terminal events, not permission indicators. */
    audioActive: boolean;
    speechActive: boolean;

    /** Current session results since reset; completed final results remain until the next accepted start or reset. */
    results: SpeechToTextResult[];

    /** Concatenated best alternatives verbatim, without inserting spaces or trimming. */
    finalTranscript: string;
    interimTranscript: string;
    transcript: string;
    destroyed: boolean;
};

export type SpeechToTextError = {id: string; message: string; metadata: unknown};

export type SpeechToTextConfigInputFields = Partial<SpeechToTextSettings> & {

    /** Initial construction snapshot, then meaningful state changes; independent copies for every recipient. */
    onChange?: (state: SpeechToTextState) => void;

    /** Transient runtime failure through the shared reporter. Never retains native event/error in state. */
    onError?: (error: SpeechToTextError) => void;
};

export type SpeechToTextConfigFields = SpeechToTextSettings & {
    onChange: SpeechToTextConfigInputFields['onChange'];
    onError: SpeechToTextConfigInputFields['onError'];
};

export type SpeechToTextOptions = {

    /**
     * Realm anchor only; capture ownerDocument/defaultView before reading config or its getters.
     * Disconnection is allowed. Adoption/navigation observed on an action or native event, and pagehide, permanently
     * invalidate this instance's host. getState is pure; there is no polling or adoption observer.
     * Never use ambient window/document/navigator. No DOM mutation or keyboard handlers.
     */
    element: HTMLElement;
    config: SpeechToTextConfig;
};

/**
 * Per-instance native recognizer, freshly constructed for each session. No singleton or shared microphone manager.
 * Browser may reject concurrent sessions; this engine never stops recognition belonging to another controller.
 * Recognition may use a browser-hosted remote service. No guarantee of local/offline processing.
 * Immediate invalid inputs throw TypeError. Runtime failures report through onError and return false.
 * A true control return means the native request was submitted, not that permission/service success is guaranteed.
 * No automatic retries, getUserMedia preflight, permission probe, UA sniffing, or automatic language-pack install.
 */
export type SpeechToTextEngine = {
    readonly config: SpeechToTextReactiveConfig;
    getState: () => SpeechToTextState;

    /** Change-only; duplicate function identity shares one idempotent unsubscribe. No callbacks after destroy. */
    subscribe: (listener: (state: SpeechToTextState) => void) => () => void;

    /**
     * From idle only. Invoke native start synchronously in this turn, preserving user activation.
     * Capture config once, construct/configure/register listeners, then submit without consumer callouts in between.
     * Accepted start replaces prior transcript; failure before native submission preserves the previous transcript.
     * Starting/listening/stopping/aborting returns false without touching native APIs. Unsupported reports recognition-unavailable.
     * No implicit restart. A missing terminal event leaves the session pending, even after a successful abort request;
     * destroy is the unconditional local release. A private admission guard rejects nested starts during native setup.
     */
    start: () => boolean;

    /**
     * Request graceful stop from starting/listening; retain listeners and accept final results until native end/error.
     * Status becomes stopping, blocks another start. Repeated/idle/aborting stop returns false.
     * On thrown native failure restore previous status only if this stopping transition still owns the same session
     * and no newer abort intent exists; keep ownership and allow explicit retry without undoing reentrant controls.
     */
    stop: () => boolean;

    /**
     * Request cancellation from starting/listening/stopping; suppress later results immediately and discard interim text.
     * Retain final transcript. Block restart until native end/error; expected aborted error is silent.
     * Native throw keeps ownership and cancellation intent, reports recognition-control-failed, permits abort retry.
     * Successful repeated abort or idle returns false. No invented timeout releasing a still-live microphone.
     */
    abort: () => boolean;

    /**
     * Clear displayed results without stopping the session. Suppress the native finalized prefix already observed.
     * In-progress interim slots may reappear or finalize on a subsequent native result event. No old final duplication.
     * Return whether visible results changed. Allowed when idle; after host loss/destroy returns false.
     */
    reset: () => boolean;

    /**
     * Idempotent and silent. Invalidate first, detach all listeners, best-effort abort only the owned recognizer.
     * Adoption still allows original-realm cleanup if captured window.document is the captured document.
     * Navigation never accesses successor-document APIs. Clear callbacks/config captures/results/subscriptions.
     * Later actions return false, subscribe returns a no-op before validation; config writes ignored without inspecting values.
     * getState stays usable with terminal idle/unsupported/empty state. No final notification or error callback.
     */
    destroy: () => void;
};

/** Private structural native interfaces: Web Speech recognition is not consistently present in lib.dom. */
export type SpeechToTextNativeAlternative = {transcript: string; confidence: number};

export type SpeechToTextNativeResult = {readonly length: number; readonly isFinal: boolean; readonly [index: number]: SpeechToTextNativeAlternative};

export type SpeechToTextNativeResultEvent = Event & {
    readonly resultIndex: number;
    readonly results: {readonly length: number; readonly [index: number]: SpeechToTextNativeResult};
};

export type SpeechToTextNativeErrorEvent = Event & {readonly error: string; readonly message?: string};

export type SpeechToTextNativeRecognition = EventTarget & {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start: () => void;
    stop: () => void;
    abort: () => void;
};

export type SpeechToTextNativeConstructor = new () => SpeechToTextNativeRecognition;

export type SpeechToTextHostOptions = SpeechToTextOptions & {hostDocument: Document; hostWindow: Window};

export type SpeechToTextNativeWindow = Window & {
    SpeechRecognition?: SpeechToTextNativeConstructor;
    webkitSpeechRecognition?: SpeechToTextNativeConstructor;
};

export type SpeechToTextSession = {
    native: SpeechToTextNativeRecognition | null;
    settings: SpeechToTextSettings;
    cleanups: Array<() => void>;
    submitted: boolean;
    settled: boolean;
    abortRequested: boolean;
    abortSubmitted: boolean;

    /** Full indexed native cache, including hidden finalized prefix, with independent owned records. */
    results: SpeechToTextResult[];
    resetIndex: number;
};

export type SpeechToTextFailureId = 'recognition-unavailable' | 'recognition-start-failed' | 'recognition-failed' | 'recognition-control-failed' | 'recognition-result-invalid';

export type SpeechToTextFailure = {id: SpeechToTextFailureId; message: string; metadata: unknown};

export type SpeechToTextConfig = {
    recognition?: {
        lang?: SpeechToTextConfigInputFields['lang'];
        continuous?: {
            enabled?: SpeechToTextConfigInputFields['continuous'];
        };
        interimResults?: {
            enabled?: SpeechToTextConfigInputFields['interimResults'];
        };
        maxAlternatives?: SpeechToTextConfigInputFields['maxAlternatives'];
    };
    events?: {
        onChange?: SpeechToTextConfigInputFields['onChange'];
        onError?: SpeechToTextConfigInputFields['onError'];
    };
};

export interface SpeechToTextReactiveConfigRecognitionContinuous {
    enabled: SpeechToTextConfigFields['continuous'];
}

export interface SpeechToTextReactiveConfigRecognitionInterimResults {
    enabled: SpeechToTextConfigFields['interimResults'];
}

export interface SpeechToTextReactiveConfigRecognition {
    lang: SpeechToTextConfigFields['lang'];
    get continuous(): SpeechToTextReactiveConfigRecognitionContinuous;
    set continuous(value: {
        enabled?: SpeechToTextConfigInputFields['continuous'];
    });
    get interimResults(): SpeechToTextReactiveConfigRecognitionInterimResults;
    set interimResults(value: {
        enabled?: SpeechToTextConfigInputFields['interimResults'];
    });
    maxAlternatives: SpeechToTextConfigFields['maxAlternatives'];
}

export interface SpeechToTextReactiveConfigEvents {
    onChange?: SpeechToTextConfigFields['onChange'];
    onError?: SpeechToTextConfigFields['onError'];
}

export interface SpeechToTextReactiveConfig {
    get recognition(): SpeechToTextReactiveConfigRecognition;
    set recognition(value: {
        lang?: SpeechToTextConfigInputFields['lang'];
        continuous?: {
            enabled?: SpeechToTextConfigInputFields['continuous'];
        };
        interimResults?: {
            enabled?: SpeechToTextConfigInputFields['interimResults'];
        };
        maxAlternatives?: SpeechToTextConfigInputFields['maxAlternatives'];
    });
    get events(): SpeechToTextReactiveConfigEvents;
    set events(value: {
        onChange?: SpeechToTextConfigInputFields['onChange'];
        onError?: SpeechToTextConfigInputFields['onError'];
    });
}

export type SpeechToTextConfigSnapshot = Readonly<Omit<SpeechToTextReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
