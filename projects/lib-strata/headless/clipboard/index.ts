import { callConsumer, createErrorReporter, createNotifier, captureEngineConfig, createEngineConfig } from "lib-strata/headless/core";
import type { ClipboardReactiveConfig } from "#headless/clipboard/types.js";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { ClipboardBlobAccess, ClipboardCapabilities, ClipboardCapturedRepresentation, ClipboardEngine, ClipboardMimeType, ClipboardNativeAccess, ClipboardNativeMethod, ClipboardOperation, ClipboardOperationTicket, ClipboardOptions, ClipboardConfigFields, ClipboardReadItem, ClipboardState, ClipboardWriteItem } from "#headless/clipboard/types.js";

export type { ClipboardConfigSnapshot, ClipboardCapabilities, ClipboardConfig, ClipboardEngine, ClipboardError, ClipboardMimeType, ClipboardOperation, ClipboardOptions, ClipboardReactiveConfig, ClipboardReadItem, ClipboardRepresentation, ClipboardState, ClipboardValue, ClipboardWriteItem } from "#headless/clipboard/types.js";

/**
 * Native clipboard calls stay in the action's synchronous turn to preserve browser activation.
 * Browser constraints informing the contracts:
 * https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API
 * https://developer.mozilla.org/en-US/docs/Web/API/ClipboardItem/ClipboardItem
 * https://www.w3.org/TR/clipboard-apis/#clipboarditem
 * https://webkit.org/blog/10855/async-clipboard-api/
 * https://html.spec.whatwg.org/multipage/nav-history-apis.html#the-windowproxy-exotic-object
 */
export function createClipboard(options: ClipboardOptions): ClipboardEngine {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { element: element, config: config } = options;
    let {
        events: {
            onChange: onChange,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createClipboard: 'options' must be an object.`);
        }

        if (!options.element || options.element.nodeType !== 1 || !options.element.ownerDocument?.defaultView) {
            throw new TypeError(`createClipboard: 'element' must be an element with an owner document and window.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createClipboard: 'config' must be an options object.`);
        }

        options = {
            element: options.element,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof ClipboardConfigFields>): boolean | void {
        if (update) {
            if (destroyed) return false;

            const values = Object.assign({
                onChange: configValues.onChange,
                onError: configValues.onError,
            }, update.values as Partial<ClipboardConfigFields>, {
                [update.key]: update.value,
            });

            if (values.onChange !== undefined && typeof values.onChange !== "function") {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== "function") {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            return !destroyed;
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    const ownerDocument = element.ownerDocument;
    const defaultView = ownerDocument.defaultView!;
    const configValues: ClipboardConfigFields = {
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false;

    function init(): void {
        capabilities = getCapabilities();

        registerAllEventListeners();

        notify();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = [];

    function registerEventListener(listener: () => void): void {
        cleanups.push(notifier.subscribe(listener));
    }

    function registerAllEventListeners(): void {

        // State — forward changes to the configured callback
        registerEventListener(function () {
            if (!destroyed && onChange) {
                callConsumer(onChange, getState());
            }
        });
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const notifier = createNotifier<ClipboardState, number>(getState);
    const subscribers = new Map<(state: ClipboardState) => void, () => void>();
    let lastEmittedState: ClipboardState | null = null;

    function subscribe(listener: (state: ClipboardState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== "function") {
            throw new TypeError(`createClipboard: 'listener' must be a function.`);
        }

        const existing = subscribers.get(listener);

        if (existing) return existing;

        const unsubscribeNotifier = notifier.subscribe(callListener);
        let subscribed = true;

        subscribers.set(listener, unsubscribe);

        return unsubscribe;

        function callListener(): void {
            if (!destroyed) {
                callConsumer(listener, getState());
            }
        }

        function unsubscribe(): void {
            if (!subscribed) return;

            subscribed = false;

            unsubscribeNotifier();
            subscribers.delete(listener);
        }
    }

    function notify(): void {
        if (configuration.isApplying()) return;
        if (destroyed) return;

        configuration.sync();

        const configChanged = configuration.hasChanges();

        if (destroyed) return;

        const state = getState();
        const previous = lastEmittedState;

        if (!configChanged && previous && state.pending === previous.pending && state.destroyed === previous.destroyed
            && state.capabilities.secureContext === previous.capabilities.secureContext
            && state.capabilities.writeText === previous.capabilities.writeText
            && state.capabilities.readText === previous.capabilities.readText
            && state.capabilities.write === previous.capabilities.write
            && state.capabilities.read === previous.capabilities.read) {
            return;
        }

        lastEmittedState = state;

        notifier.notify();
    }

    function getState(): ClipboardState {
        return {
            config: configuration.getSnapshot(),
            capabilities: {
                secureContext: capabilities!.secureContext,
                writeText: capabilities!.writeText,
                readText: capabilities!.readText,
                write: capabilities!.write,
                read: capabilities!.read,
            },
            pending: activeOperation?.kind ?? null,
            destroyed: destroyed,
        };
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<ClipboardConfigFields, ClipboardReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ["document", "source", "src", "sources"],
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        apply: {
            onChange: setOnChange,
            onError: setOnError,
        },
        notify: notify,

        reportFailure: function (update) {
            if (destroyed) return;

            reportError("config-update-failed", "A clipboard setting could not be updated.", {
                key: update.key,
            });
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setOnChange(value: ClipboardConfigFields["onChange"]): void {
        onChange = value;
        configValues.onChange = value;
    }

    function setOnError(value: ClipboardConfigFields["onError"]): void {
        onError = value;
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function handleOperationFailure(ticket: ClipboardOperationTicket): void {
        if (destroyed || activeOperation !== ticket) return;

        activeOperation = null;

        // Native/deferred rejection values can contain clipboard data; never inspect or forward them.
        if (ticket.kind === "write" || ticket.kind === "write-text") {
            reportError("clipboard-write-failed", "The clipboard could not be written.", {
                operation: ticket.kind,
            });
        } else {
            reportError("clipboard-read-failed", "The clipboard could not be read.", {
                operation: ticket.kind,
            });
        }

        if (!destroyed) notify();
    }

    function handleUnavailable(kind: ClipboardOperation, ticket?: ClipboardOperationTicket): void {
        if (destroyed) return;
        if (ticket && activeOperation !== ticket) return;
        if (ticket) activeOperation = null;

        reportError("clipboard-unavailable", "This clipboard operation is unavailable.", {
            operation: kind,
        });

        if (ticket && !destroyed) notify();
    }

    // endregion

    // region --- Capabilities -----------------------------------------------------------------------------------------
    let capabilities: ClipboardCapabilities | null = null;

    function getCapabilities(): ClipboardCapabilities {
        const result: ClipboardCapabilities = {
            secureContext: false,
            writeText: false,
            readText: false,
            write: false,
            read: false,
        };

        if (!isHostCurrent()) return result;

        try {
            result.secureContext = defaultView.isSecureContext === true;
            const clipboard = defaultView.navigator.clipboard;

            result.writeText = typeof clipboard?.writeText === "function";
            result.readText = typeof clipboard?.readText === "function";
            result.write = typeof clipboard?.write === "function" && typeof (defaultView as Window & typeof globalThis).ClipboardItem === "function";
            result.read = typeof clipboard?.read === "function";
        } catch {
            result.writeText = false;
            result.readText = false;
            result.write = false;
            result.read = false;
        }

        return isHostCurrent()
            ? result
            : {
                    secureContext: false,
                    writeText: false,
                    readText: false,
                    write: false,
                    read: false,
                };
    }

    function isHostCurrent(): boolean {
        try {
            return element.ownerDocument === ownerDocument && defaultView.document === ownerDocument;
        } catch {
            return false;
        }
    }

    function getNativeAccess<K extends ClipboardNativeMethod>(kind: ClipboardOperation, key: K): ClipboardNativeAccess<K> | null {
        if (destroyed) return null;

        if (!isHostCurrent()) {
            handleUnavailable(kind);

            return null;
        }

        if (destroyed) return null;

        try {
            const secure = defaultView.isSecureContext === true;

            if (destroyed) return null;

            const clipboard = defaultView.navigator.clipboard;

            if (destroyed) return null;

            const method = clipboard?.[key];

            if (destroyed) return null;

            const itemConstructor = kind === "write" && isHostCurrent() && !destroyed ? (defaultView as Window & typeof globalThis).ClipboardItem : null;
            const current = isHostCurrent();

            if (destroyed) return null;

            if (current && secure && typeof method === "function" && (kind !== "write" || typeof itemConstructor === "function")) {
                return {
                    clipboard: clipboard,
                    method: method,
                    itemConstructor: itemConstructor,
                };
            }
        } catch {

            // Inaccessible host properties are capability failures, not input errors.
        }

        handleUnavailable(kind);

        return null;
    }

    // endregion

    // region --- Operations -------------------------------------------------------------------------------------------
    let activeOperation: ClipboardOperationTicket | null = null;

    function startOperation(kind: ClipboardOperation): ClipboardOperationTicket | null {
        if (destroyed) return null;

        if (!isHostCurrent()) {
            handleUnavailable(kind);

            return null;
        }

        if (destroyed) return null;

        if (activeOperation) {
            reportError("clipboard-busy", "Another clipboard operation is still pending.", {
                operation: kind,
            });

            return null;
        }

        const ticket = {
            kind: kind,
        };

        activeOperation = ticket;
        return ticket;
    }

    function isDispatchCurrent(ticket: ClipboardOperationTicket): boolean {
        if (destroyed || activeOperation !== ticket) {
            return false;
        }

        const current = isHostCurrent();

        if (destroyed || activeOperation !== ticket) {
            return false;
        }

        if (current) return true;

        handleUnavailable(ticket.kind, ticket);

        return false;
    }

    function settleOperation(ticket: ClipboardOperationTicket): void {
        if (destroyed || activeOperation !== ticket) return;

        activeOperation = null;

        notify();
    }

    // endregion

    // region --- Text -------------------------------------------------------------------------------------------------
    function setClipboardText(text: string): Promise<boolean> {
        if (destroyed) return Promise.resolve(false);

        if (typeof text !== "string") {
            throw new TypeError(`Clipboard text must be a string.`);
        }

        const access = getNativeAccess("write-text", "writeText");

        if (!access) return Promise.resolve(false);

        const ticket = startOperation("write-text");

        if (!ticket || !isDispatchCurrent(ticket)) {
            return Promise.resolve(false);
        }

        try {
            const native = Reflect.apply(access.method, access.clipboard, [text]);
            const result = Promise
                .resolve(native)
                .then(
                    function () {
                        if (destroyed || activeOperation !== ticket) {
                            return false;
                        }

                        settleOperation(ticket);

                        return true;
                    },
                    function () {
                        handleOperationFailure(ticket);

                        return false;
                    },
                );

            notify();

            return result;
        } catch {
            handleOperationFailure(ticket);

            return Promise.resolve(false);
        }
    }

    function readText(): Promise<string | null> {
        if (destroyed) return Promise.resolve(null);

        const access = getNativeAccess("read-text", "readText");

        if (!access) return Promise.resolve(null);

        const ticket = startOperation("read-text");

        if (!ticket || !isDispatchCurrent(ticket)) {
            return Promise.resolve(null);
        }

        try {
            const native: Promise<string> = Reflect.apply(access.method, access.clipboard, []);
            const result = Promise
                .resolve(native)
                .then(
                    function (text) {
                        if (destroyed || activeOperation !== ticket) {
                            return null;
                        }

                        settleOperation(ticket);

                        return text;
                    },
                    function () {
                        handleOperationFailure(ticket);

                        return null;
                    },
                );

            notify();

            return result;
        } catch {
            handleOperationFailure(ticket);

            return Promise.resolve(null);
        }
    }

    // endregion

    // region --- Rich Content -----------------------------------------------------------------------------------------
    let blobAccess: ClipboardBlobAccess | null = null;

    function setClipboardData(item: ClipboardWriteItem): Promise<boolean> {
        if (destroyed) return Promise.resolve(false);

        if (!isHostCurrent()) {
            handleUnavailable("write");

            return Promise.resolve(false);
        }

        if (destroyed) return Promise.resolve(false);

        let representations: ClipboardCapturedRepresentation[];

        try {
            representations = getWriteRepresentations(item);
        } catch (error) {
            if (destroyed) return Promise.resolve(false);

            if (!isHostCurrent()) {
                handleUnavailable("write");

                return Promise.resolve(false);
            }

            throw error;
        }

        const access = getNativeAccess("write", "write");

        if (!access) return Promise.resolve(false);

        const ticket = startOperation("write");

        if (!ticket || !isDispatchCurrent(ticket)) {
            return Promise.resolve(false);
        }

        try {
            const nativeItem = createNativeItem(representations, access.itemConstructor!);

            if (!isDispatchCurrent(ticket)) {
                return Promise.resolve(false);
            }

            const native = Reflect.apply(access.method, access.clipboard, [
                [nativeItem],
            ]);
            const result = Promise
                .resolve(native)
                .then(
                    function () {
                        if (destroyed || activeOperation !== ticket) {
                            return false;
                        }

                        return Promise
                            .all(representations.map(function (representation) { return representation.validation; }))
                            .then(
                                function () {
                                    if (destroyed || activeOperation !== ticket) {
                                        return false;
                                    }

                                    settleOperation(ticket);

                                    return true;
                                },
                                function () {
                                    handleOperationFailure(ticket);

                                    return false;
                                },
                            );
                    },
                    function () {
                        handleOperationFailure(ticket);

                        return false;
                    },
                );

            notify();

            return result;
        } catch {
            handleOperationFailure(ticket);

            return Promise.resolve(false);
        }
    }

    function getWriteRepresentations(item: ClipboardWriteItem): ClipboardCapturedRepresentation[] {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new TypeError(`Clipboard item must be a non-array object with at least one supported MIME type.`);
        }

        if (!blobAccess) {
            const prototype = (defaultView as Window & typeof globalThis).Blob?.prototype;

            blobAccess = {
                type: prototype && Object.getOwnPropertyDescriptor(prototype, "type")?.get,
                size: prototype && Object.getOwnPropertyDescriptor(prototype, "size")?.get,
            };
        }

        const keys = Reflect.ownKeys(item);

        if (!keys.length || keys.some(function (key) { return key !== "text/plain" && key !== "text/html" && key !== "image/png"; })) {
            throw new TypeError(`Clipboard item must contain only text/plain, text/html, or image/png own keys, with at least one supplied.`);
        }

        const representations: ClipboardCapturedRepresentation[] = [];

        for (const key of keys) {
            if (destroyed) break;

            const type = key as ClipboardMimeType;
            const value = item[type];

            if (destroyed) break;

            const then = value !== null && (typeof value === "object" || typeof value === "function") ? Reflect.get(value, "then") : undefined;

            if (destroyed) break;

            if (typeof then === "function") {
                const adopted = new Promise<unknown>(function (resolve, reject) {
                    Promise
                        .resolve()
                        .then(function () {
                            Reflect.apply(then, value, [resolve, reject]);
                        })
                        .catch(reject);
                });
                const validated = adopted.then(function (resolved) {
                    if (destroyed) {
                        throw new Error(`The clipboard engine has been destroyed.`);
                    }

                    validateRepresentation(type, resolved);

                    return resolved as string | Blob;
                });

                // Capture may still fail or admission may be refused; every adopted rejection remains observed.
                void validated.catch(function () {});

                representations.push({
                    type: type,
                    value: validated,
                    validation: validated,
                });
            } else {
                validateRepresentation(type, value);
                representations.push({
                    type: type,
                    value: value as string | Blob,
                });
            }
        }

        return representations;
    }

    function validateRepresentation(type: ClipboardMimeType, value: unknown): void {
        if (type !== "image/png" && typeof value === "string") {
            return;
        }

        let valid = false;

        try {
            if (blobAccess?.type && blobAccess.size) {
                const blobType = Reflect.apply(blobAccess.type, value, []);
                const blobSize = Reflect.apply(blobAccess.size, value, []);

                valid = blobType === type && (type !== "image/png" || (typeof blobSize === "number" && blobSize > 0));
            }
        } catch {

            // Native Blob accessors brand-check values across realms without trusting spoofable properties.
        }

        if (valid) return;

        if (type === "image/png") {
            throw new TypeError(`image/png must be a nonempty Blob with the exact image/png type.`);
        }

        throw new TypeError(`${type} must be a string or Blob with the exact ${type} type.`);
    }

    function createNativeItem(representations: ClipboardCapturedRepresentation[], Item: typeof ClipboardItem): ClipboardItem {
        const values: Record<string, string | Blob | PromiseLike<string | Blob>> = {};

        for (const representation of representations) {
            values[representation.type] = representation.value;
        }

        return new Item(values);
    }

    function readItems(): Promise<ClipboardReadItem[] | null> {
        if (destroyed) return Promise.resolve(null);

        const access = getNativeAccess("read", "read");

        if (!access) return Promise.resolve(null);

        const ticket = startOperation("read");

        if (!ticket || !isDispatchCurrent(ticket)) {
            return Promise.resolve(null);
        }

        try {
            const native: Promise<ClipboardItem[]> = Reflect.apply(access.method, access.clipboard, []);
            const collected = Promise
                .resolve(native)
                .then(function (items) {
                    if (destroyed || activeOperation !== ticket) {
                        return null;
                    }

                    return Promise.all(Array.from(items, collectReadItem));
                });
            const result = collected.then(
                function (items) {
                    if (destroyed || activeOperation !== ticket || items === null) {
                        return null;
                    }

                    settleOperation(ticket);

                    return items as ClipboardReadItem[];
                },
                function () {
                    handleOperationFailure(ticket);

                    return null;
                },
            );

            notify();

            return result;
        } catch {
            handleOperationFailure(ticket);

            return Promise.resolve(null);
        }
    }

    async function collectReadItem(item: ClipboardItem): Promise<ClipboardReadItem | null> {
        if (destroyed) return null;

        const types = Array.from(item.types);
        const representations = await Promise.all(types.map(async function (type) {
            if (destroyed) return null;

            const data = await item.getType(type);

            if (destroyed) return null;

            return {
                type: type,
                data: data,
            };
        }));

        if (destroyed) return null;

        return {
            representations: representations as ClipboardReadItem["representations"],
        };
    }

    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        activeOperation = null;

        notifier.destroy();
        cleanups.forEach(function (cleanup) { callConsumer(cleanup, undefined); });

        cleanups.length = 0;

        subscribers.clear();

        lastEmittedState = null;
        onChange = undefined;
        onError = undefined;
        configValues.onChange = undefined;
        configValues.onError = undefined;
        reportError = createErrorReporter(undefined);
        blobAccess = null;

        // Validation captures this binding; release the caller's original options and callbacks.
        options = {
            element: element,
            config: {},
        };
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        writeText: setClipboardText,
        readText: readText,
        write: setClipboardData,
        read: readItems,
        destroy: destroy,
    };
}

const configurationLayout = {
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;
