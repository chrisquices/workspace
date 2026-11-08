
/** IDs belong to one engine and are never reused during its lifetime. */
export type UploadId = string;

export type UploadStatus = 'ready' | 'queued' | 'preparing' | 'uploading' | 'awaiting-response' | 'retry-wait' | 'succeeded' | 'failed' | 'cancelled';

/** One local File or Blob per request. Source bytes retain native identity and are never cloned or buffered. */
export type UploadInput = {
    file: Blob;

    /** Nonempty string when supplied; otherwise use the native File name, or "blob" for a plain Blob. */
    name?: string;
};

/** Common request settings. Relative URLs resolve against the host document's captured base URL. */
export type UploadRequestSettings = {
    url: string;
    method?: 'POST' | 'PUT' | 'PATCH';

    /**
     * Headers passed to native XHR. Browser-forbidden headers such as Cookie/Host are ignored by the browser;
     * acceptance by the engine does not guarantee transmission. No custom forbidden-header denylist is applied.
     * Multipart Content-Type is separately rejected so the browser can supply the boundary.
     * https://xhr.spec.whatwg.org/#the-setrequestheader()-method
     */
    headers?: Record<string, string>;

    /** Defaults to false; normal same-origin cookie behavior still applies. The backend owns CORS/CSRF policy. */
    withCredentials?: boolean;
};

export type UploadMultipartRequest = UploadRequestSettings & {

    /** Default body mode. Default method POST, default fieldName "file". Browser supplies the multipart boundary. */
    body?: 'multipart';
    fieldName?: string;

    /** String fields only. A field cannot collide with fieldName; no implicit application metadata is appended. */
    fields?: Record<string, string>;
};

export type UploadRawRequest = UploadRequestSettings & {

    /** Send the source Blob directly. Default method PUT; multipart-only fieldName/fields are invalid. */
    body: 'raw';
    fieldName?: never;
    fields?: never;
};

export type UploadRequest = UploadMultipartRequest | UploadRawRequest;

export type UploadRequestContext = {
    id: UploadId;
    file: Blob;
    name: string;
    type: string;
    size: number;

    /** One-based attempt within this start/manual-retry cycle. Automatic retries increment it. */
    attempt: number;

    /** Aborted when the attempt is disposed, including cancellation. Ignoring it cannot permit stale dispatch. */
    signal: AbortSignal;
};

/** Resolver identity is captured for a cycle and invoked once per attempt to obtain fresh credentials/settings. */
export type UploadRequestSource = UploadRequest | ((context: UploadRequestContext) => UploadRequest | PromiseLike<UploadRequest>);

/** Browser-reported request-body bytes, including multipart overhead; these are not exact source-file bytes. */
export type UploadProgress = {
    sentBytes: number;
    totalBytes: number | null;

    /** 0..1 when computable, otherwise null. A ratio of 1 does not mean the backend accepted the upload. */
    ratio: number | null;
};

/** Owned response containers. No assumed JSON shape, upload URL, or application-level success field. */
export type UploadResponse = {
    status: number;

    /** Lowercase browser-exposed response headers only; CORS can hide headers. */
    headers: Record<string, string>;
    body: string;
};

export type UploadSnapshot = {
    id: UploadId;
    name: string;
    type: string;
    size: number;
    status: UploadStatus;
    attempt: number;
    progress: UploadProgress;

    /** Present only for an accepted 2xx response. Failed responses are delivered through onError. */
    response: UploadResponse | null;

    /** Informational epoch-millisecond deadline while retry-wait; actual timer accounting is monotonic. */
    retryAt: number | null;
};

export type UploadAggregateProgress = {

    /** Sum of source sizes for every retained record, including ready/failed/cancelled records. */
    totalBytes: number;

    /**
     * Sum of size * ratio, with succeeded entries contributing their full source size and zero-size entries 0.
     * Null if any positive-size nonsucceeded entry has ratio null; unknown progress is never treated as zero.
     * Empty/all-zero lists return 0. This estimates request progress, not exact accepted or transmitted file bytes.
     */
    estimatedSentBytes: number | null;

    /**
     * Null for an empty list or a positive-size nonsucceeded record with indeterminate progress; otherwise weighted 0..1.
     * All-zero-byte lists use 0 until every item succeeds, then 1. Succeeded records always contribute their size.
     * Failed/cancelled records retain their last transfer progress. Add/remove/retry may decrease this value.
     */
    ratio: number | null;
};

export type UploadState = {
    config: UploadConfigSnapshot;

    /** In admission order. No source bytes, request credentials, controllers, XHRs, or raw errors escape here. */
    uploads: UploadSnapshot[];

    /** Includes preparing, uploading, and awaiting-response; retry-wait does not occupy a slot. */
    active: number;
    queued: number;
    retrying: number;
    concurrency: number;
    autoStart: boolean;
    progress: UploadAggregateProgress;
    destroyed: boolean;
};

export type UploadFailureKind = 'http' | 'network' | 'timeout' | 'stalled' | 'preparation' | 'unavailable';

/** Safe structured failure context. Server response text is intentional; request secrets and raw exceptions are not. */
export type UploadFailure = {
    id: UploadId;
    attempt: number;
    kind: UploadFailureKind;
    response: UploadResponse | null;
};

export type UploadSuccess = {
    upload: UploadSnapshot;
    response: UploadResponse;
};

export type UploadError = {
    id: string;
    message: string;

    /** Terminal transfer errors supply UploadFailure; configuration failures supply the rejected key. */
    metadata: unknown;
};

export type UploadConfigInputFields = {

    /** Required. A descriptor or resolver; only HTTP(S) destinations are accepted. No backend/storage SDK. */
    request: UploadRequestSource;

    /** Positive safe integer, default 3. Lowering it never aborts existing attempts. */
    concurrency?: number;

    /** Default false. Affects future additions only; start() explicitly enqueues existing ready items. */
    autoStart?: boolean;

    /** Native XHR deadline from send through final response. Integer 0..2147483647; 0 disables it, default 0. */
    timeoutMs?: number;

    /** Integer 0..2147483647, default 30000. Arm at send, reset on byte advancement, stop at body completion; 0 disables. */
    stallTimeoutMs?: number;

    /**
     * Default []: no automatic retries. Dense integer delays 0..2147483647; each permits one additional attempt.
     * Opt-in permits whole-request replay for network/timeouts/stalls and HTTP 408, 429, or 5xx only.
     * Caller must accept duplicate-write risk or supply backend-supported idempotency via request settings.
     * No generated idempotency key, rollback guarantee, chunk recovery, or retry after success/cancellation.
     */
    retryDelaysMs?: readonly number[];

    /** Initial snapshot at construction, then meaningful changes. Current callback replacements remain live. */
    onChange?: (state: UploadState) => void;
    onSuccess?: (result: UploadSuccess) => void;
    onError?: (error: UploadError) => void;
};

export type UploadConfigFields = Required<Omit<UploadConfigInputFields, 'onChange' | 'onSuccess' | 'onError'>> & {
    onChange: UploadConfigInputFields['onChange'];
    onSuccess: UploadConfigInputFields['onSuccess'];
    onError: UploadConfigInputFields['onError'];
};

export type UploadOptions = {

    /** Inert realm anchor; capture its original document/window once. Disconnected same-document elements are valid. */
    element: HTMLElement;
    config: UploadConfig;
};

/**
 * Headless HTTP upload controller. No file picker, drag/drop, rendering, framework, storage provider, or server logic.
 * Request settings, resolver identity, timeouts and retry delays are captured at start/manual retry, not at add.
 * Queued attempts and automatic retries retain that cycle policy. Concurrency and callbacks remain live.
 * Invalid immediate arguments throw before mutation. Resolver/native failures become terminal state + shared errors.
 * Action counts describe admission/cancellation, not asynchronous success. Observe state/onSuccess/onError for results.
 * After destroy, actions return null/false/0 without inspecting inputs; getState remains readable and empty.
 * Terminal outcomes are committed before consumer callbacks; callback failure cannot retry a successful request.
 */
export type UploadEngine = {
    readonly config: UploadReactiveConfig;
    getState: () => UploadState;
    subscribe: (listener: (state: UploadState) => void) => () => void;

    /** Capture input once; fresh generated ID, no filename deduplication. Add as ready, or queued when autoStart. */
    add: (input: UploadInput) => UploadId | null;

    /** Ready -> queued. Omitted ID selects all currently ready records; repeated starts do not duplicate work. */
    start: (id?: UploadId) => number;

    /** Failed/cancelled -> FIFO tail once, with fresh cycle settings and progress reset; retransmits from byte zero. */
    retry: (id?: UploadId) => number;

    /** Cancel nonterminal records and remove their queued references before callouts. Omitted ID selects all; retain source. */
    cancel: (id?: UploadId) => number;

    /** Remove queued references before callouts, cancel if needed, release source/response/policy. Unknown IDs return false. */
    remove: (id: UploadId) => boolean;

    /** Atomically remove the current set and its queue references before callouts; preserve reentrant additions. Return count. */
    clear: () => number;
    getUpload: (id: UploadId) => UploadSnapshot | null;

    /** No final notification. Abort/release all owned work; cancellation cannot undo a server-side commit. */
    destroy: () => void;
};

/** Private normalized transport captured without mutable caller-owned containers. */
export type UploadCapturedRequest = {
    url: string;
    method: 'POST' | 'PUT' | 'PATCH';
    body: 'multipart' | 'raw';
    headers: Record<string, string>;
    withCredentials: boolean;
    fieldName: string;
    fields: Record<string, string>;
};

export type UploadCycle = {
    request: UploadCapturedRequest | Exclude<UploadRequestSource, UploadRequest>;
    timeoutMs: number;
    stallTimeoutMs: number;
    retryDelaysMs: number[];
};

export type UploadEntry = {
    snapshot: UploadSnapshot;

    /** Retain until removal/destroy, or release after success because succeeded items cannot be retried. */
    file: Blob | null;

    /** Retain only while queued, active or retry-wait. Clear before terminal callouts; manual retry captures a new cycle. */
    cycle: UploadCycle | null;
    attempt: UploadAttempt | null;
    retryTimer: number | null;
    retryDeadline: number | null;
    generation: number;
};

/** Unique object identity per attempt; never reuse an aborted controller or settled XHR. */
export type UploadAttempt = {
    entry: UploadEntry | null;
    generation: number;
    number: number;
    controller: AbortController | null;
    xhr: XMLHttpRequest | null;
    cleanups: (() => void)[];
    stallTimer: number | null;
    stallRevision: number;
    settled: boolean;
};

export type UploadAttemptOutcome = {
    kind: 'success';
    response: UploadResponse;
} | {
    kind: 'failure';
    failure: UploadFailure;
} | {
    kind: 'cancelled';
};

export type UploadConfig = {
    request: UploadConfigInputFields['request'];
    queue?: {
        concurrency?: UploadConfigInputFields['concurrency'];
        autoStart?: {
            enabled?: UploadConfigInputFields['autoStart'];
        };
    };
    timeouts?: {
        requestMs?: UploadConfigInputFields['timeoutMs'];
        stallMs?: UploadConfigInputFields['stallTimeoutMs'];
    };
    retry?: {
        delaysMs?: UploadConfigInputFields['retryDelaysMs'];
    };
    events?: {
        onChange?: UploadConfigInputFields['onChange'];
        onSuccess?: UploadConfigInputFields['onSuccess'];
        onError?: UploadConfigInputFields['onError'];
    };
};

export interface UploadReactiveConfigQueueAutoStart {
    enabled: UploadConfigFields['autoStart'];
}

export interface UploadReactiveConfigQueue {
    concurrency: UploadConfigFields['concurrency'];
    get autoStart(): UploadReactiveConfigQueueAutoStart;
    set autoStart(value: {
        enabled?: UploadConfigInputFields['autoStart'];
    });
}

export interface UploadReactiveConfigTimeouts {
    requestMs: UploadConfigFields['timeoutMs'];
    stallMs: UploadConfigFields['stallTimeoutMs'];
}

export interface UploadReactiveConfigRetry {
    delaysMs: UploadConfigFields['retryDelaysMs'];
}

export interface UploadReactiveConfigEvents {
    onChange?: UploadConfigFields['onChange'];
    onSuccess?: UploadConfigFields['onSuccess'];
    onError?: UploadConfigFields['onError'];
}

export interface UploadReactiveConfig {
    request: UploadConfigFields['request'];
    get queue(): UploadReactiveConfigQueue;
    set queue(value: {
        concurrency?: UploadConfigInputFields['concurrency'];
        autoStart?: {
            enabled?: UploadConfigInputFields['autoStart'];
        };
    });
    get timeouts(): UploadReactiveConfigTimeouts;
    set timeouts(value: {
        requestMs?: UploadConfigInputFields['timeoutMs'];
        stallMs?: UploadConfigInputFields['stallTimeoutMs'];
    });
    get retry(): UploadReactiveConfigRetry;
    set retry(value: {
        delaysMs?: UploadConfigInputFields['retryDelaysMs'];
    });
    get events(): UploadReactiveConfigEvents;
    set events(value: {
        onChange?: UploadConfigInputFields['onChange'];
        onSuccess?: UploadConfigInputFields['onSuccess'];
        onError?: UploadConfigInputFields['onError'];
    });
}

export type UploadConfigSnapshot = Readonly<Omit<UploadReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
