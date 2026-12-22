
/** Identifies the one admitted operation. Reads and writes share the same admission slot. */
export type ClipboardOperation = 'write-text' | 'read-text' | 'write' | 'read';

/** Presence checks in the captured host realm, not permission grants or promises of success. */
export type ClipboardCapabilities = {
    secureContext: boolean;
    writeText: boolean;
    readText: boolean;

    /** Requires both the native write method and the host realm's ClipboardItem constructor. */
    write: boolean;
    read: boolean;
};

/** Initial rich-write scope. Reads retain every MIME type actually exposed by the browser. */
export type ClipboardMimeType = 'text/plain' | 'text/html' | 'image/png';

/** Deferred content is passed into ClipboardItem without awaiting it before native dispatch. */
export type ClipboardValue<T> = T | PromiseLike<T>;

/**
 * One logical item with one or more representations. Unknown keys and explicit undefined values are invalid.
 * Text strings may be empty. Blobs must declare the exact matching MIME type; PNG requires a nonempty Blob.
 * Blob bytes are not decoded, transcoded, or inspected to verify their declared media type.
 * Containers are captured at admission; immutable Blobs retain identity. Promises are consumed once.
 * Supplied own MIME-key order is preserved through native submission. Earlier formats may convey higher fidelity
 * to some browsers/native applications; the engine cannot guarantee which representation a receiving app selects.
 * A plain-text alternative to HTML is caller-supplied; the engine never derives it or downgrades a write.
 */
export type ClipboardWriteItem = {
    'text/plain'?: ClipboardValue<string | Blob>;
    'text/html'?: ClipboardValue<string | Blob>;
    'image/png'?: ClipboardValue<Blob>;
};

/** A materialized browser-exposed representation. Blob is immutable and retains its native identity. */
export type ClipboardRepresentation = {
    type: string;
    data: Blob;
};

/** Owned array and records; never a lazy native ClipboardItem handle. Preserves browser item/type order. */
export type ClipboardReadItem = {
    representations: ClipboardRepresentation[];
};

/** No clipboard contents, successful-operation history, or runtime error payloads are retained. */
export type ClipboardState = {
    config: ClipboardConfigSnapshot;
    capabilities: ClipboardCapabilities;

    /** Null while idle. Permission UI or unresolved content may keep the engine busy. */
    pending: ClipboardOperation | null;
    destroyed: boolean;
};

export type ClipboardError = {
    id: string;
    message: string;
    metadata: unknown;
};

export type ClipboardConfigInputFields = {

    /** Initial snapshot during construction, then meaningful state changes. Consumer failures are isolated. */
    onChange?: (state: ClipboardState) => void;

    /** Runtime failures only; invalid immediate arguments throw. Never receives clipboard content. */
    onError?: (error: ClipboardError) => void;
};

/** Callback replacement affects subsequent delivery, including an already admitted operation's completion. */
export type ClipboardConfigFields = {
    onChange: ClipboardConfigInputFields['onChange'];
    onError: ClipboardConfigInputFields['onError'];
};

export type ClipboardOptions = {

    /**
     * Required realm anchor. Capture ownerDocument/defaultView once; never mutate, focus, or attach to it.
     * A disconnected element in the same current document is acceptable. Recreate after adoption or host navigation.
     * If the captured window no longer exposes the original document, actions report clipboard-unavailable and
     * resolve false/null before dispatch. They never adopt the successor document's clipboard context.
     */
    element: HTMLElement;
    config: ClipboardConfig;
};

/**
 * Native calls run in the public method's synchronous turn, before any await or consumer notification.
 * Call actions directly from the user's gesture where the browser requires it. Construction never requests access.
 * One active operation per instance; additional valid requests report clipboard-busy and resolve false/null.
 * Requests are never queued, retried, or used to cancel a preceding operation. Other instances and applications remain independent.
 * Immediate malformed inputs throw TypeError; native failures and invalid deferred values report and resolve false/null.
 * Once destroyed, actions resolve false/null without inspecting inputs or accessing the clipboard.
 * Host identity is checked before native dependency lookup and again after caller-controlled input capture,
 * immediately before native construction/dispatch. Mismatch or inaccessible lookup reports clipboard-unavailable.
 * Completion fixes its result after the final destruction check and before releasing the slot/notifying consumers.
 * Destruction or another operation started by that completion notification cannot rewrite the completed result.
 */
export type ClipboardEngine = {
    readonly config: ClipboardReactiveConfig;

    /** Fresh independently owned snapshot, including after destroy (pending: null, destroyed: true). */
    getState: () => ClipboardState;

    /** Change-only delivery. Duplicate listener identity shares one idempotent unsubscribe; no delivery after destroy. */
    subscribe: (listener: (state: ClipboardState) => void) => () => void;

    /** Native text-only write. Empty text is valid; true means the browser fulfilled this write. */
    writeText: (text: string) => Promise<boolean>;

    /** Native text-only read. Empty text is a success; null denotes failure or destruction. */
    readText: () => Promise<string | null>;

    /** Write one rich item. All supplied representations are submitted together, with no plain-text fallback. */
    write: (item: ClipboardWriteItem) => Promise<boolean>;

    /**
     * Read all browser-exposed items and eagerly fetch all their representations. Empty arrays are successful.
     * Any native read/getType failure fails the whole operation with null; no partial result is returned.
     * Browser filtering/sanitization still applies; returned HTML is not an engine-sanitized rendering input.
     */
    read: () => Promise<ClipboardReadItem[] | null>;

    /**
     * Idempotently detach subscriptions/config and clear owned state, with no final notification.
     * Release initial and current callback bindings and the error reporter's captured callback.
     * Native operations cannot be aborted or undone. Their promises settle when native work settles;
     * late completions resolve false/null, release temporary references, and never notify or report errors.
     */
    destroy: () => void;
};

/** Private admission identity, held only while an operation is active. No historical operation registry. */
export type ClipboardOperationTicket = {
    kind: ClipboardOperation;
};

/** Private captured input; mutable caller containers never cross an asynchronous boundary. */
export type ClipboardCapturedRepresentation = {
    type: ClipboardMimeType;
    value: ClipboardValue<string | Blob>;

    /** Only deferred values need completion checks; immediate Blobs must not be adopted again. */
    validation?: Promise<string | Blob>;
};

/** Private native dependencies captured before an operation is admitted. */
export type ClipboardNativeMethod = 'writeText' | 'readText' | 'write' | 'read';

export type ClipboardNativeAccess<K extends ClipboardNativeMethod> = {
    clipboard: Clipboard;
    method: Clipboard[K];
    itemConstructor: typeof ClipboardItem | null;
};

/** Original-realm Blob brand accessors; no clipboard bytes or caller containers are retained. */
export type ClipboardBlobAccess = {
    type: (() => unknown) | undefined;
    size: (() => unknown) | undefined;
};

export type ClipboardConfig = {
    events?: {
        onChange?: ClipboardConfigInputFields['onChange'];
        onError?: ClipboardConfigInputFields['onError'];
    };
};

export interface ClipboardReactiveConfigEvents {
    onChange?: ClipboardConfigFields['onChange'];
    onError?: ClipboardConfigFields['onError'];
}

export interface ClipboardReactiveConfig {
    get events(): ClipboardReactiveConfigEvents;
    set events(value: {
        onChange?: ClipboardConfigInputFields['onChange'];
        onError?: ClipboardConfigInputFields['onError'];
    });
}

export type ClipboardConfigSnapshot = Readonly<Omit<ClipboardReactiveConfig, 'events' | 'document' | 'source' | 'src' | 'sources'>>;
