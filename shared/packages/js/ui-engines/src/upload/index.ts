import {callConsumer, createErrorReporter, createNotifier} from 'workspace-packages/ui-engines/shared/core';
import type {UploadReactiveConfig} from 'workspace-packages/ui-engines/upload/types';
import {captureEngineConfig, createEngineConfig} from 'workspace-packages/ui-engines/shared/engine-config';
import type {ConfigUpdate} from 'workspace-packages/ui-engines/shared/types';
import type {UploadAggregateProgress, UploadAttempt, UploadAttemptOutcome, UploadCapturedRequest, UploadCycle, UploadEngine, UploadEntry, UploadFailure, UploadFailureKind, UploadId, UploadInput, UploadOptions, UploadProgress, UploadConfigFields, UploadRequest, UploadRequestSource, UploadResponse, UploadSnapshot, UploadState, UploadSuccess} from 'workspace-packages/ui-engines/upload/types';

export type {UploadConfigSnapshot, UploadAggregateProgress, UploadConfig, UploadEngine, UploadError, UploadFailure, UploadFailureKind, UploadId, UploadInput, UploadMultipartRequest, UploadOptions, UploadProgress, UploadRawRequest, UploadReactiveConfig, UploadRequest, UploadRequestContext, UploadRequestSettings, UploadRequestSource, UploadResponse, UploadSnapshot, UploadState, UploadStatus, UploadSuccess} from 'workspace-packages/ui-engines/upload/types';

// One native request per source. Transmission completion and backend acceptance are separate outcomes.
// XHR upload listeners may require cross-origin preflight; retries replay the entire request and are opt-in.
// https://xhr.spec.whatwg.org/#the-send()-method
// https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2
export function createUpload(options: UploadOptions): UploadEngine {

    // region ----- Configuration ------------------------------------------------------------------------------------------
    validateOptions();

    const {element: element, config: config} = options;
    let {
        request: request,
        queue: {
            concurrency: concurrency = 3,
            autoStart: {
                enabled: autoStart = false,
            } = {},
        } = {},
        timeouts: {
            requestMs: timeoutMs = 0,
            stallMs: stallTimeoutMs = 30000,
        } = {},
        retry: {
            delaysMs: retryDelaysMs = [],
        } = {},
        events: {
            onChange: onChange,
            onSuccess: onSuccess,
            onError: onError,
        } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError(`createUpload: 'options' must be an object.`);
        }

        if (!options.element || options.element.nodeType !== 1 || !options.element.ownerDocument?.defaultView) {
            throw new TypeError(`createUpload: 'element' must be an element with an owner document and window.`);
        }

        if (!options.config || typeof options.config !== 'object' || Array.isArray(options.config)) {
            throw new TypeError(`createUpload: 'config' must be an options object.`);
        }

        options = {...options, config: captureEngineConfig(options.config, configurationLayout)};
    }

    function validateConfig(update?: ConfigUpdate<keyof UploadConfigFields>): boolean | void {
        if (update) {
            if (destroyed) return false;
            const values = {...configValues, ...(update.values as Partial<UploadConfigFields>), [update.key]: update.value};
            values.retryDelaysMs = getRetryDelays(values.retryDelaysMs);

            if (!values.request || typeof values.request !== 'function' && (typeof values.request !== 'object' || Array.isArray(values.request))) {
                throw new TypeError(`request must be an HTTP request descriptor or resolver function.`);
            }

            if (!Number.isSafeInteger(values.concurrency) || values.concurrency < 1) {
                throw new TypeError(`queue.concurrency must be a positive safe integer.`);
            }

            if (typeof values.autoStart !== 'boolean') {
                throw new TypeError(`queue.autoStart.enabled must be a boolean.`);
            }

            if (typeof values.timeoutMs !== 'number' || !Number.isInteger(values.timeoutMs) || values.timeoutMs < 0 || values.timeoutMs > 2147483647) {
                throw new TypeError(`timeouts.requestMs must be integer milliseconds from 0 through 2147483647.`);
            }

            if (typeof values.stallTimeoutMs !== 'number' || !Number.isInteger(values.stallTimeoutMs) || values.stallTimeoutMs < 0 || values.stallTimeoutMs > 2147483647) {
                throw new TypeError(`timeouts.stallMs must be integer milliseconds from 0 through 2147483647.`);
            }

            if (!Array.isArray(values.retryDelaysMs) || values.retryDelaysMs.findIndex(function (delay) {return typeof delay !== 'number' || !Number.isInteger(delay) || delay < 0 || delay > 2147483647;}) !== -1) {
                throw new TypeError(`retry.delaysMs must be a dense array of integer delays from 0 through 2147483647 milliseconds.`);
            }

            if (values.onChange !== undefined && typeof values.onChange !== 'function') {
                throw new TypeError(`events.onChange must be a function when provided.`);
            }

            if (values.onSuccess !== undefined && typeof values.onSuccess !== 'function') {
                throw new TypeError(`events.onSuccess must be a function when provided.`);
            }

            if (values.onError !== undefined && typeof values.onError !== 'function') {
                throw new TypeError(`events.onError must be a function when provided.`);
            }

            if (update.key === 'request') {
                update.value = getRequestSource(values.request);
            }

            if (update.key === 'retryDelaysMs') {
                update.value = [...values.retryDelaysMs];
            }

            return !destroyed;
        }

        if (!request || typeof request !== 'function' && (typeof request !== 'object' || Array.isArray(request))) {
            throw new TypeError(`request must be an HTTP request descriptor or resolver function.`);
        }

        if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
            throw new TypeError(`queue.concurrency must be a positive safe integer.`);
        }

        if (typeof autoStart !== 'boolean') {
            throw new TypeError(`queue.autoStart.enabled must be a boolean.`);
        }

        if (typeof timeoutMs !== 'number' || !Number.isInteger(timeoutMs) || timeoutMs < 0 || timeoutMs > 2147483647) {
            throw new TypeError(`timeouts.requestMs must be integer milliseconds from 0 through 2147483647.`);
        }

        if (typeof stallTimeoutMs !== 'number' || !Number.isInteger(stallTimeoutMs) || stallTimeoutMs < 0 || stallTimeoutMs > 2147483647) {
            throw new TypeError(`timeouts.stallMs must be integer milliseconds from 0 through 2147483647.`);
        }

        retryDelaysMs = getRetryDelays(retryDelaysMs);

        if (!Array.isArray(retryDelaysMs) || retryDelaysMs.findIndex(function (delay) {return typeof delay !== 'number' || !Number.isInteger(delay) || delay < 0 || delay > 2147483647;}) !== -1) {
            throw new TypeError(`retry.delaysMs must be a dense array of integer delays from 0 through 2147483647 milliseconds.`);
        }

        if (onChange !== undefined && typeof onChange !== 'function') {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onSuccess !== undefined && typeof onSuccess !== 'function') {
            throw new TypeError(`events.onSuccess must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== 'function') {
            throw new TypeError(`events.onError must be a function when provided.`);
        }
    }

    // endregion

    // region ----- Init ---------------------------------------------------------------------------------------------------
    const ownerDocument = element.ownerDocument;
    const defaultView = ownerDocument.defaultView!;
    const baseUrl = ownerDocument.baseURI;
    const configValues: UploadConfigFields = {
        request: request,
        concurrency: concurrency,
        autoStart: autoStart,
        timeoutMs: timeoutMs,
        stallTimeoutMs: stallTimeoutMs,
        retryDelaysMs: [...retryDelaysMs],
        onChange: onChange,
        onSuccess: onSuccess,
        onError: onError,
    };
    let destroyed = false;

    function init(): void {
        try {
            registerAllEventListeners();
            setRequest(getRequestSource(request));
            retryDelaysMs = [...retryDelaysMs];
            configValues.retryDelaysMs = retryDelaysMs;
            notifier.subscribe(function () {
                if (!destroyed && onChange) {
                    callConsumer(onChange, getState());
                }
            });
            notify();
        } catch (error) {
            destroy();
            throw error;
        }
    }

    // endregion

    // region ----- Event Listeners ----------------------------------------------------------------------------------------
    const cleanups: (() => void)[] = [];

    function registerEventListener(target: EventTarget, event: string, handler: EventListener, attempt: UploadAttempt): void {
        if (!isAttemptCurrent(attempt)) return;
        let disposed = false;
        target.addEventListener(event, handler);
        cleanups.push(removeListener);
        attempt.cleanups.push(clearListener);
        if (!isAttemptCurrent(attempt)) clearListener();

        function removeListener(): void {
            target.removeEventListener(event, handler);
        }

        function clearListener(): void {
            if (disposed) return;
            disposed = true;
            const scopedIndex = attempt.cleanups.indexOf(clearListener);

            if (scopedIndex !== -1) {
                attempt.cleanups.splice(scopedIndex, 1);
            }

            const index = cleanups.indexOf(removeListener);
            if (index !== -1) cleanups.splice(index, 1);
            removeListener();
        }
    }

    function registerAllEventListeners(): void {

        // No engine-wide DOM, online/offline, visibility, unload, dropzone, or clipboard listeners.
    }

    function registerRequestEventListeners(attempt: UploadAttempt): void {
        const xhr = attempt.xhr!;
        const upload = xhr.upload;
        if (!isAttemptCurrent(attempt)) return;

        // Body transmission does not settle the final HTTP response.
        registerEventListener(upload, 'progress', function (event) {handleUploadProgress(attempt, event as ProgressEvent);}, attempt);
        registerEventListener(upload, 'load', function () {handleUploadComplete(attempt);}, attempt);

        // Every terminal listener passes through the same ownership and settlement gate.
        registerEventListener(xhr, 'load', function () {handleRequestComplete(attempt);}, attempt);
        registerEventListener(xhr, 'error', function () {if (isAttemptCurrent(attempt)) {
            handleAttemptFailure(attempt, 'network');
        }}, attempt);
        registerEventListener(xhr, 'timeout', function () {if (isAttemptCurrent(attempt)) {
            handleAttemptFailure(attempt, 'timeout');
        }}, attempt);
        registerEventListener(xhr, 'abort', function () {
            if (isAttemptCurrent(attempt)) {
                settleAttempt(attempt, {kind: 'cancelled'});
            }
        }, attempt);
    }

    // endregion

    // region ----- State --------------------------------------------------------------------------------------------------
    const notifier = createNotifier<UploadState, number>(getState);
    const subscribers = new Map<(state: UploadState) => void, () => void>();
    let lastEmittedState: UploadState | null = null;

    function subscribe(listener: (state: UploadState) => void): () => void {
        if (destroyed) return function unsubscribe() {};

        if (typeof listener !== 'function') {
            throw new TypeError(`createUpload: 'listener' must be a function.`);
        }

        const existing = subscribers.get(listener);
        if (existing) return existing;
        const unsubscribeNotifier = notifier.subscribe(callListener);
        let subscribed = true;
        subscribers.set(listener, unsubscribe);
        return unsubscribe;

        function callListener(): void {
            if (!destroyed) callConsumer(listener, getState());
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
        if (destroyed || mutationDepth > 0) return;
        configuration.sync();
        const configChanged = configuration.hasChanges();
        if (destroyed) return;
        const state = getState();
        const previous = lastEmittedState;

        if (!configChanged && previous && state.concurrency === previous.concurrency && state.autoStart === previous.autoStart
            && state.active === previous.active && state.queued === previous.queued && state.retrying === previous.retrying
            && state.uploads.length === previous.uploads.length
            && state.uploads.every(function (upload, index) {return isSameUpload(upload, previous.uploads[index]);})) return;

        lastEmittedState = state;
        notifier.notify();
    }

    function getState(): UploadState {
        const uploads = Array.from(entries.values(), getUploadSnapshot);
        return {
            config: configuration.getSnapshot(),
            uploads: uploads,
            active: activeAttempts.size,
            queued: uploads.filter(function (upload) {return upload.status === 'queued';}).length,
            retrying: uploads.filter(function (upload) {return upload.status === 'retry-wait';}).length,
            concurrency: concurrency,
            autoStart: autoStart,
            progress: getAggregateProgress(),
            destroyed: destroyed,
        };
    }

    // endregion

    // region ----- Reactive Configuration ---------------------------------------------------------------------------------
    const configuration = createEngineConfig<UploadConfigFields, UploadReactiveConfig>({
        layout: configurationLayout,
        excludeSnapshot: ['document', 'source', 'src', 'sources'],
        values: configValues,
        validate: validateConfig,
        canApply: function () {return !destroyed;},
        isOpaque: function () {return destroyed;},
        apply: {
            request: setRequest,
            concurrency: setConcurrency,
            autoStart: setAutoStart,
            timeoutMs: setRequestTimeout,
            stallTimeoutMs: setStallTimeout,
            retryDelaysMs: setRetryDelays,
            onChange: setOnChange,
            onSuccess: setOnSuccess,
            onError: setOnError,
        },
        notify: notify,
        reportFailure: function (update) {
            if (destroyed) return;
            reportError('config-update-failed', 'An upload setting could not be updated.', {key: update.key});
        },
        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;

    function setRequest(value: UploadConfigFields['request']): void {
        request = value;
        configValues.request = value;
    }

    function setConcurrency(value: number): void {
        concurrency = value;
        configValues.concurrency = value;
        notify();
        startQueuePump();
    }

    function setAutoStart(value: boolean): void {
        autoStart = value;
        configValues.autoStart = value;
        notify();
    }

    function setRequestTimeout(value: number): void {
        timeoutMs = value;
        configValues.timeoutMs = value;
    }

    function setStallTimeout(value: number): void {
        stallTimeoutMs = value;
        configValues.stallTimeoutMs = value;
    }

    function setRetryDelays(value: readonly number[]): void {
        retryDelaysMs = [...value];
        configValues.retryDelaysMs = retryDelaysMs;
    }

    function setOnChange(value: UploadConfigFields['onChange']): void {
        onChange = value;
        configValues.onChange = value;
    }

    function setOnSuccess(value: UploadConfigFields['onSuccess']): void {
        onSuccess = value;
        configValues.onSuccess = value;
    }

    function setOnError(value: UploadConfigFields['onError']): void {
        onError = value;
        configValues.onError = value;
        reportError = createErrorReporter(value);
    }

    // endregion

    // region ----- Error Handling -----------------------------------------------------------------------------------------
    let reportError = createErrorReporter(onError);

    function reportUploadFailure(failure: UploadFailure): void {
        if (destroyed) return;
        const metadata = {...failure, response: getResponseCopy(failure.response)};

        switch (failure.kind) {
            case 'http': reportError('upload-http-failed', 'The server did not accept the upload.', metadata); break;
            case 'network': reportError('upload-network-failed', 'The upload connection failed.', metadata); break;
            case 'timeout': reportError('upload-timeout', 'The upload request timed out.', metadata); break;
            case 'stalled': reportError('upload-stalled', 'The upload stopped making progress.', metadata); break;
            case 'preparation': reportError('upload-preparation-failed', 'The upload request could not be prepared.', metadata); break;
            case 'unavailable': reportError('upload-unavailable', 'Uploading is unavailable in the original document.', metadata); break;
        }
    }

    // endregion

    // region ----- Files --------------------------------------------------------------------------------------------------
    const entries = new Map<UploadId, UploadEntry>();
    let nextId = 0;
    const blobSize = Object.getOwnPropertyDescriptor(globalThis.Blob.prototype, 'size')?.get;
    const blobType = Object.getOwnPropertyDescriptor(globalThis.Blob.prototype, 'type')?.get;
    const fileName = globalThis.File && Object.getOwnPropertyDescriptor(globalThis.File.prototype, 'name')?.get;

    function addUpload(input: UploadInput): UploadId | null {
        if (destroyed) return null;

        if (!input || typeof input !== 'object' || Array.isArray(input)) {
            throw new TypeError(`Upload input must be an object with a native File or Blob.`);
        }

        const keys = Reflect.ownKeys(input);
        if (destroyed) return null;

        if (keys.some(function (key) {return key !== 'file' && key !== 'name';})) {
            throw new TypeError(`Upload input must contain only file and optional name.`);
        }

        const file = input.file;
        if (destroyed) return null;
        const suppliedName = input.name;
        if (destroyed) return null;

        if (suppliedName !== undefined && (typeof suppliedName !== 'string' || suppliedName.length === 0)) {
            throw new TypeError(`Upload name must be a nonempty string when supplied.`);
        }

        let size: number;
        let type: string;
        let name = suppliedName ?? 'blob';
        try {
            size = Reflect.apply(blobSize!, file, []);
            type = Reflect.apply(blobType!, file, []);
        } catch {
            throw new TypeError(`Upload file must be a native File or Blob.`);
        }

        if (suppliedName === undefined && fileName) {
            try {
                name = Reflect.apply(fileName, file, []);
            } catch {

                // Plain Blobs have no File name slot.
            }
        }

        if (destroyed) return null;
        let cycle: UploadCycle | null;
        try {
            cycle = autoStart ? getCycle() : null;
        } catch (error) {
            if (destroyed) return null;
            throw error;
        }

        if (destroyed) return null;
        const id = `upload-${++nextId}`;
        const entry: UploadEntry = {
            snapshot: {
                id: id, name: name, type: type, size: size,
                status: cycle ? 'queued' : 'ready', attempt: 0,
                progress: {sentBytes: 0, totalBytes: null, ratio: 0}, response: null, retryAt: null,
            },
            file: file, cycle: cycle, attempt: null, retryTimer: null, retryDeadline: null, generation: 0,
        };
        entries.set(id, entry);
        if (cycle) queue.push(entry);
        notify();
        startQueuePump();
        return id;
    }

    function getUpload(id: UploadId): UploadSnapshot | null {
        if (destroyed) return null;
        validateId(id);
        const entry = entries.get(id);
        return entry ? getUploadSnapshot(entry) : null;
    }

    function getUploadSnapshot(entry: UploadEntry): UploadSnapshot {
        const snapshot = entry.snapshot;
        return {...snapshot, progress: {...snapshot.progress}, response: getResponseCopy(snapshot.response)};
    }

    function removeUpload(id: UploadId): boolean {
        if (destroyed) return false;
        validateId(id);
        const entry = entries.get(id);
        if (!entry) return false;
        clearEntries(new Set([entry]), true);
        notify();
        startQueuePump();
        return true;
    }

    function clearUploads(): number {
        if (destroyed || entries.size === 0) return 0;
        const selected = new Set(entries.values());
        clearEntries(selected, true);
        notify();
        startQueuePump();
        return selected.size;
    }

    function validateId(id: UploadId): void {
        if (typeof id !== 'string' || id.length === 0) {
            throw new TypeError(`Upload ID must be a nonempty string.`);
        }
    }

    function isSameUpload(left: UploadSnapshot, right: UploadSnapshot): boolean {
        return left.id === right.id && left.name === right.name && left.type === right.type && left.size === right.size
            && left.status === right.status && left.attempt === right.attempt && left.retryAt === right.retryAt
            && left.progress.sentBytes === right.progress.sentBytes && left.progress.totalBytes === right.progress.totalBytes
            && left.progress.ratio === right.progress.ratio && isSameResponse(left.response, right.response);
    }

    function isSameResponse(left: UploadResponse | null, right: UploadResponse | null): boolean {
        if (left === null || right === null) return left === right;
        return left.status === right.status && left.body === right.body
            && Object.keys(left.headers).length === Object.keys(right.headers).length
            && Object.keys(left.headers).every(function (key) {return left.headers[key] === right.headers[key];});
    }

    function getResponseCopy(response: UploadResponse | null): UploadResponse | null {
        return response && {...response, headers: {...response.headers}};
    }

    // endregion

    // region ----- Queue --------------------------------------------------------------------------------------------------
    // Each queued entry appears exactly once. Cancel/remove/clear must eagerly prune selected references before
    // callouts; changing an entry's generation cannot invalidate an old queue reference to that same mutable entry.
    const queue: UploadEntry[] = [];
    const activeAttempts = new Set<UploadAttempt>();
    let pumpScheduled = false;
    let pumping = false;
    let mutationDepth = 0;

    function startUploads(id?: UploadId): number {
        return startSelectedUploads(id, false);
    }

    function getCycle(): UploadCycle {
        const source = request;
        const capturedTimeout = timeoutMs;
        const capturedStallTimeout = stallTimeoutMs;
        const delays = [...retryDelaysMs];
        return {
            request: typeof source === 'function' ? source : getCapturedRequest(source),
            timeoutMs: capturedTimeout,
            stallTimeoutMs: capturedStallTimeout,
            retryDelaysMs: delays,
        };
    }

    function startQueuePump(): void {
        if (destroyed || pumpScheduled || mutationDepth > 0) return;
        pumpScheduled = true;
        queueMicrotask(function () {
            pumpScheduled = false;

            if (!destroyed && mutationDepth === 0 && !pumping) {
                startQueuedUploads();
            }
        });
    }

    function startQueuedUploads(): void {
        if (destroyed || pumping || mutationDepth > 0) return;
        pumping = true;
        try {
            while (!destroyed && mutationDepth === 0 && activeAttempts.size < concurrency && queue.length > 0) {
                const entry = queue.shift()!;

                if (entries.get(entry.snapshot.id) !== entry || entry.snapshot.status !== 'queued') {
                    continue;
                }

                startAttempt(entry);
            }
        } finally {
            pumping = false;
        }
    }

    function startSelectedUploads(id: UploadId | undefined, retry: boolean): number {
        if (destroyed) return 0;
        if (id !== undefined) validateId(id);
        const selected = Array.from(entries.values()).filter(function (entry) {
            return (id === undefined || entry.snapshot.id === id) && (retry
                ? entry.snapshot.status === 'failed' || entry.snapshot.status === 'cancelled'
                : entry.snapshot.status === 'ready');
        }).map(function (entry) {return {entry: entry, generation: entry.generation, status: entry.snapshot.status};});
        if (selected.length === 0) return 0;
        let cycle: UploadCycle;
        try {
            cycle = getCycle();
        } catch (error) {
            if (destroyed) return 0;
            throw error;
        }

        if (destroyed || selected.some(function (selection) {
            return entries.get(selection.entry.snapshot.id) !== selection.entry
                || selection.entry.generation !== selection.generation || selection.entry.snapshot.status !== selection.status;
        })) return 0;

        for (const {entry: entry} of selected) {
            entry.generation++;
            entry.cycle = cycle;
            entry.snapshot.status = 'queued';
            entry.snapshot.attempt = 0;
            entry.snapshot.progress = {sentBytes: 0, totalBytes: null, ratio: 0};
            entry.snapshot.response = null;
            entry.snapshot.retryAt = null;
            queue.push(entry);
        }

        notify();
        startQueuePump();
        return selected.length;
    }

    // endregion

    // region ----- Requests -----------------------------------------------------------------------------------------------
    function isHostCurrent(): boolean {
        try {
            return element.ownerDocument === ownerDocument && defaultView.document === ownerDocument;
        } catch {
            return false;
        }
    }

    function isAttemptCurrent(attempt: UploadAttempt): boolean {
        if (!hasAttemptOwnership(attempt)) return false;
        const current = isHostCurrent();
        if (!hasAttemptOwnership(attempt)) return false;

        if (current && attempt.controller && !attempt.controller.signal.aborted) {
            return true;
        }

        settleAttempt(attempt, {kind: 'failure', failure: {
            id: attempt.entry!.snapshot.id, attempt: attempt.number, kind: 'unavailable', response: null,
        }});
        return false;
    }

    function startAttempt(entry: UploadEntry): void {
        const attempt: UploadAttempt = {
            entry: entry, generation: entry.generation, number: entry.snapshot.attempt + 1,
            controller: null, xhr: null, cleanups: [], stallTimer: null, stallRevision: 0, settled: false,
        };
        entry.attempt = attempt;
        entry.snapshot.attempt = attempt.number;
        entry.snapshot.status = 'preparing';
        entry.snapshot.progress = {sentBytes: 0, totalBytes: null, ratio: 0};
        activeAttempts.add(attempt);

        try {
            if (!isHostCurrent() || !hasAttemptOwnership(attempt)) {
                handleAttemptFailure(attempt, 'unavailable');
                return;
            }

            const Controller = (defaultView as Window & typeof globalThis).AbortController;
            if (!hasAttemptOwnership(attempt)) return;

            if (!isHostCurrent() || typeof Controller !== 'function') {
                handleAttemptFailure(attempt, 'unavailable');
                return;
            }

            const controller = new Controller();

            if (!hasAttemptOwnership(attempt)) {
                callConsumer(function () {controller.abort();}, undefined);
                return;
            }

            attempt.controller = controller;
            if (!isAttemptCurrent(attempt)) return;
            notify();
            if (!isAttemptCurrent(attempt)) return;
            void resolveRequest(attempt).then(function (settings) {
                if (settings && isAttemptCurrent(attempt)) {
                    createRequest(attempt, settings);
                }
            }, function () {
                if (isAttemptCurrent(attempt)) {
                    handleAttemptFailure(attempt, 'preparation');
                }
            });
        } catch {
            handleAttemptFailure(attempt, 'unavailable');
        }
    }

    function resolveRequest(attempt: UploadAttempt): Promise<UploadCapturedRequest | null> {
        if (!isAttemptCurrent(attempt)) {
            return Promise.resolve(null);
        }

        try {
            const entry = attempt.entry!;
            const source = entry.cycle!.request;

            if (typeof source !== 'function') {
                return Promise.resolve(source);
            }

            const result = source({
                id: entry.snapshot.id, file: entry.file!, name: entry.snapshot.name,
                type: entry.snapshot.type, size: entry.snapshot.size, attempt: attempt.number, signal: attempt.controller!.signal,
            });
            const then = result !== null && (typeof result === 'object' || typeof result === 'function') ? Reflect.get(result, 'then') : undefined;

            if (typeof then === 'function') {

                // Adopt exactly once even if a resolver/getter cancelled us; late rejection remains observed.
                return resolveDeferredRequest(result, then).then(function (value) {
                    if (!isAttemptCurrent(attempt)) return null;
                    const captured = getCapturedRequest(value as UploadRequest, true, attempt);
                    return isAttemptCurrent(attempt) ? captured : null;
                });
            }

            if (!isAttemptCurrent(attempt)) {
                return Promise.resolve(null);
            }

            const captured = getCapturedRequest(result as UploadRequest, true, attempt);
            return Promise.resolve(isAttemptCurrent(attempt) ? captured : null);
        } catch (error) {
            return Promise.reject(error);
        }
    }

    function getCapturedRequest(value: UploadRequest, resolveUrl = true, attempt?: UploadAttempt): UploadCapturedRequest {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new TypeError(`request must be an HTTP request descriptor.`);
        }

        const keys = Reflect.ownKeys(value);
        validateCapture(attempt);

        if (keys.some(function (key) {return typeof key !== 'string' || !['url', 'method', 'body', 'headers', 'withCredentials', 'fieldName', 'fields'].includes(key);})) {
            throw new TypeError(`request must contain only url, method, body, headers, withCredentials, fieldName, and fields.`);
        }

        const url = value.url;
        validateCapture(attempt);
        const method = value.method;
        validateCapture(attempt);
        const body = value.body;
        validateCapture(attempt);
        const headers = value.headers;
        validateCapture(attempt);
        const withCredentials = value.withCredentials;
        validateCapture(attempt);
        const fieldName = value.fieldName;
        validateCapture(attempt);
        const fields = value.fields;
        validateCapture(attempt);

        if (typeof url !== 'string' || url.trim().length === 0) {
            throw new TypeError(`request.url must be a nonempty HTTP(S) URL string.`);
        }

        let absolute: URL;
        try {
            absolute = new URL(url, baseUrl);
            validateCapture(attempt);
        } catch {
            throw new TypeError(`request.url must be a valid HTTP(S) URL.`);
        }

        if (absolute.protocol !== 'http:' && absolute.protocol !== 'https:') {
            throw new TypeError(`request.url must use HTTP or HTTPS.`);
        }

        if (method !== undefined && method !== 'POST' && method !== 'PUT' && method !== 'PATCH') {
            throw new TypeError(`request.method must be POST, PUT, or PATCH when provided.`);
        }

        if (body !== undefined && body !== 'multipart' && body !== 'raw') {
            throw new TypeError(`request.body must be multipart or raw when provided.`);
        }

        if (withCredentials !== undefined && typeof withCredentials !== 'boolean') {
            throw new TypeError(`request.withCredentials must be a boolean when provided.`);
        }

        if (body === 'raw' && (keys.includes('fieldName') || keys.includes('fields'))) {
            throw new TypeError(`request raw bodies cannot include fieldName or fields.`);
        }

        if (fieldName !== undefined && (typeof fieldName !== 'string' || fieldName.length === 0)) {
            throw new TypeError(`request.fieldName must be a nonempty string when provided.`);
        }

        const capturedHeaders = getStringRecord(headers, 'headers', true, attempt);
        const capturedFields = getStringRecord(fields, 'fields', false, attempt);
        const name = fieldName ?? 'file';

        if (body !== 'raw' && Object.keys(capturedHeaders).some(function (key) {return key.toLowerCase() === 'content-type';})) {
            throw new TypeError(`request.headers cannot include Content-Type for multipart bodies.`);
        }

        if (Object.hasOwn(capturedFields, name)) {
            throw new TypeError(`request.fields must not contain the file fieldName.`);
        }

        return {
            url: resolveUrl ? absolute.href : url, method: method ?? (body === 'raw' ? 'PUT' : 'POST'),
            body: body ?? 'multipart', headers: capturedHeaders, withCredentials: withCredentials ?? false,
            fieldName: name, fields: capturedFields,
        };
    }

    function createRequestBody(attempt: UploadAttempt, settings: UploadCapturedRequest): FormData | Blob | null {
        const entry = attempt.entry!;
        if (settings.body === 'raw') return entry.file!;
        const Form = (defaultView as Window & typeof globalThis).FormData;
        if (!isAttemptCurrent(attempt)) return null;

        if (typeof Form !== 'function') {
            handleAttemptFailure(attempt, 'unavailable');
            return null;
        }

        const body = new Form();
        if (!isAttemptCurrent(attempt)) return null;
        for (const [key, value] of Object.entries(settings.fields)) {
            body.append(key, value);
            if (!isAttemptCurrent(attempt)) return null;
        }

        body.append(settings.fieldName, entry.file!, entry.snapshot.name);
        return isAttemptCurrent(attempt) ? body : null;
    }

    function createRequest(attempt: UploadAttempt, settings: UploadCapturedRequest): void {
        if (!isAttemptCurrent(attempt)) return;
        try {
            const Request = (defaultView as Window & typeof globalThis).XMLHttpRequest;
            if (!isAttemptCurrent(attempt)) return;

            if (typeof Request !== 'function') {
                handleAttemptFailure(attempt, 'unavailable');
                return;
            }

            const xhr = new Request();

            if (!isAttemptCurrent(attempt)) {
                callConsumer(function () {xhr.abort();}, undefined);
                return;
            }

            attempt.xhr = xhr;
            registerRequestEventListeners(attempt);
            if (!isAttemptCurrent(attempt)) return;
            xhr.open(settings.method, settings.url, true);
            if (!isAttemptCurrent(attempt)) return;
            xhr.withCredentials = settings.withCredentials;
            if (!isAttemptCurrent(attempt)) return;
            xhr.timeout = attempt.entry!.cycle!.timeoutMs;
            if (!isAttemptCurrent(attempt)) return;
            xhr.responseType = 'text';
            if (!isAttemptCurrent(attempt)) return;
            for (const [name, value] of Object.entries(settings.headers)) {
                xhr.setRequestHeader(name, value);
                if (!isAttemptCurrent(attempt)) return;
            }

            const body = createRequestBody(attempt, settings);
            if (!body || !isAttemptCurrent(attempt)) return;
            attempt.entry!.snapshot.status = 'uploading';
            resetStallTimer(attempt);
            if (!isAttemptCurrent(attempt)) return;
            xhr.send(body);
            if (isAttemptCurrent(attempt)) notify();
        } catch {
            if (isAttemptCurrent(attempt)) {
                handleAttemptFailure(attempt, 'preparation');
            }
        }
    }

    function validateCapture(attempt?: UploadAttempt): void {
        if (destroyed || attempt && !isAttemptCurrent(attempt)) {
            throw new Error(`Upload capture is no longer current.`);
        }
    }

    function hasAttemptOwnership(attempt: UploadAttempt): boolean {
        const entry = attempt.entry;
        return !destroyed && !attempt.settled && entry !== null && entries.get(entry.snapshot.id) === entry
            && entry.generation === attempt.generation && entry.attempt === attempt;
    }

    function handleAttemptFailure(attempt: UploadAttempt, kind: UploadFailureKind): void {
        if (!hasAttemptOwnership(attempt)) return;
        settleAttempt(attempt, {kind: 'failure', failure: {
            id: attempt.entry!.snapshot.id, attempt: attempt.number, kind: kind, response: null,
        }});
    }

    function resolveDeferredRequest(value: unknown, then: (...args: unknown[]) => unknown): Promise<unknown> {
        return new Promise<unknown>(function (resolve, reject) {
            Promise.resolve().then(function () {Reflect.apply(then, value, [resolve, reject]);}).catch(reject);
        });
    }

    function getRequestSource(value: UploadRequestSource): UploadRequestSource {
        if (typeof value === 'function') return value;
        const captured = getCapturedRequest(value, false);

        if (captured.body !== 'raw') {
            return {...captured, body: 'multipart'};
        }

        return {
            url: captured.url, method: captured.method, body: 'raw',
            headers: captured.headers, withCredentials: captured.withCredentials,
        };
    }

    function getStringRecord(value: unknown, field: string, headers: boolean, attempt?: UploadAttempt): Record<string, string> {
        const captured: Record<string, string> = {};
        if (value === undefined) return captured;

        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new TypeError(`request.${field} must be a string-valued record when provided.`);
        }

        const names = new Set<string>();
        const keys = Reflect.ownKeys(value);
        validateCapture(attempt);
        for (const key of keys) {
            if (typeof key !== 'string') {
                throw new TypeError(`request.${field} must contain only string keys.`);
            }

            const item = Reflect.get(value, key);
            validateCapture(attempt);

            if (typeof item !== 'string') {
                throw new TypeError(`request.${field} values must be strings.`);
            }

            if (headers && (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key) || /[\r\n\0]/.test(item) || /[^\x00-\xff]/.test(item))) {
                throw new TypeError(`request.headers must contain valid HTTP header names and single-line byte-string values.`);
            }

            const name = headers ? key.toLowerCase() : key;

            if (names.has(name)) {
                throw new TypeError(`request.headers must not contain duplicate case-insensitive names.`);
            }

            names.add(name);
            Object.defineProperty(captured, key, {value: item, enumerable: true, configurable: true, writable: true});
        }

        return captured;
    }

    // endregion

    // region ----- Progress -----------------------------------------------------------------------------------------------
    function handleUploadProgress(attempt: UploadAttempt, event: ProgressEvent): void {
        if (!isAttemptCurrent(attempt) || attempt.entry!.snapshot.status !== 'uploading') {
            return;
        }

        const loaded = event.loaded;
        if (!isAttemptCurrent(attempt)) return;
        const total = event.total;
        if (!isAttemptCurrent(attempt)) return;
        const computable = event.lengthComputable;
        if (!isAttemptCurrent(attempt)) return;

        if (!Number.isFinite(loaded) || loaded < 0 || !Number.isFinite(total) || total < 0) {
            return;
        }

        const previous = attempt.entry!.snapshot.progress;
        const progress: UploadProgress = {
            sentBytes: loaded,
            totalBytes: computable && total > 0 ? total : null,
            ratio: computable && total > 0 ? Math.max(0, Math.min(1, loaded / total)) : null,
        };
        attempt.entry!.snapshot.progress = progress;
        if (loaded > previous.sentBytes) resetStallTimer(attempt);
        if (isAttemptCurrent(attempt)) notify();
    }

    function handleUploadComplete(attempt: UploadAttempt): void {
        if (!isAttemptCurrent(attempt) || attempt.entry!.snapshot.status !== 'uploading') {
            return;
        }

        attempt.entry!.snapshot.status = 'awaiting-response';
        attempt.entry!.snapshot.progress.ratio = 1;
        const timer = attempt.stallTimer;
        attempt.stallTimer = null;
        attempt.stallRevision++;

        if (timer !== null) {
            callConsumer(function () {defaultView.clearTimeout(timer);}, undefined);
        }

        if (isAttemptCurrent(attempt)) notify();
    }

    function getAggregateProgress(): UploadAggregateProgress {
        if (entries.size === 0) {
            return {totalBytes: 0, estimatedSentBytes: 0, ratio: null};
        }

        let scale = 0;
        let total = 0;
        let sent = 0;
        let totalBytes = 0;
        let estimatedSentBytes = 0;
        let unknown = false;
        let succeeded = true;
        for (const entry of entries.values()) {
            const snapshot = entry.snapshot;
            if (snapshot.status !== 'succeeded') succeeded = false;
            if (snapshot.size <= 0) continue;

            if (snapshot.size > scale) {
                const factor = scale / snapshot.size;
                total *= factor;
                sent *= factor;
                scale = snapshot.size;
            }

            const weight = snapshot.size / scale;
            const ratio = snapshot.status === 'succeeded' ? 1 : snapshot.progress.ratio;
            total += weight;
            totalBytes = Math.min(Number.MAX_VALUE, totalBytes + snapshot.size);

            if (ratio === null) unknown = true;
            else {
                sent += weight * ratio;
                estimatedSentBytes = Math.min(Number.MAX_VALUE, estimatedSentBytes + snapshot.size * ratio);
            }
        }

        if (scale === 0) {
            return {totalBytes: 0, estimatedSentBytes: 0, ratio: succeeded ? 1 : 0};
        }

        return {
            totalBytes: totalBytes,
            estimatedSentBytes: unknown ? null : estimatedSentBytes,
            ratio: unknown ? null : Math.max(0, Math.min(1, sent / total)),
        };
    }

    // endregion

    // region ----- Completion ---------------------------------------------------------------------------------------------
    function handleRequestComplete(attempt: UploadAttempt): void {
        if (!isAttemptCurrent(attempt)) return;
        try {
            const response = getResponse(attempt.xhr!, attempt);
            if (!isAttemptCurrent(attempt)) return;

            if (response.status >= 200 && response.status <= 299) {
                settleAttempt(attempt, {kind: 'success', response: response});
                return;
            }

            settleAttempt(attempt, {kind: 'failure', failure: {
                id: attempt.entry!.snapshot.id, attempt: attempt.number,
                kind: response.status === 0 ? 'network' : 'http', response: response.status === 0 ? null : response,
            }});
        } catch {
            if (isAttemptCurrent(attempt)) {
                handleAttemptFailure(attempt, 'preparation');
            }
        }
    }

    function getResponse(xhr: XMLHttpRequest, attempt: UploadAttempt): UploadResponse {
        const status = xhr.status;
        validateCapture(attempt);
        const body = xhr.responseText;
        validateCapture(attempt);
        const rawHeaders = xhr.getAllResponseHeaders();
        validateCapture(attempt);
        const headers: Record<string, string> = {};
        for (const line of rawHeaders.split(/\r?\n/)) {
            const separator = line.indexOf(':');
            if (separator < 1) continue;
            const name = line.slice(0, separator).trim().toLowerCase();
            const value = line.slice(separator + 1).trim();
            const combined = Object.hasOwn(headers, name) ? `${headers[name]}, ${value}` : value;
            Object.defineProperty(headers, name, {value: combined, enumerable: true, configurable: true, writable: true});
        }

        return {status: status, body: body, headers: headers};
    }

    function settleAttempt(attempt: UploadAttempt, outcome: UploadAttemptOutcome): void {
        if (!hasAttemptOwnership(attempt)) return;
        const entry = attempt.entry!;
        const delay = outcome.kind === 'failure' ? getRetryDelay(attempt, outcome.failure) : null;
        const generation = entry.generation;
        attempt.settled = true;
        entry.attempt = null;
        activeAttempts.delete(attempt);
        entry.snapshot.retryAt = null;
        entry.snapshot.response = null;

        if (outcome.kind === 'success') {
            entry.snapshot.status = 'succeeded';
            entry.snapshot.progress.ratio = 1;
            entry.snapshot.response = getResponseCopy(outcome.response);
            entry.file = null;
            entry.cycle = null;
        } else if (outcome.kind === 'cancelled') {
            entry.snapshot.status = 'cancelled';
            entry.cycle = null;
        } else if (delay !== null) {
            entry.snapshot.status = 'retry-wait';
            entry.snapshot.retryAt = Date.now() + delay;
        } else {
            entry.snapshot.status = 'failed';
            entry.cycle = null;
        }

        const success = outcome.kind === 'success' ? {
            upload: getUploadSnapshot(entry), response: getResponseCopy(outcome.response)!,
        } : null;
        mutationDepth++;
        try {
            clearAttempt(attempt);
        } finally {
            mutationDepth--;
        }

        if (destroyed) return;
        if (success) callSuccess(success);

        if (outcome.kind === 'failure' && delay === null) {
            reportUploadFailure(outcome.failure);
        }

        if (delay !== null && entries.get(entry.snapshot.id) === entry && entry.generation === generation && entry.snapshot.status === 'retry-wait') {
            startRetryTimer(entry, delay);
        }

        notify();
        startQueuePump();
    }

    function callSuccess(result: UploadSuccess): void {
        if (!destroyed && onSuccess) {
            callConsumer(onSuccess, {
                upload: {...result.upload, progress: {...result.upload.progress}, response: getResponseCopy(result.upload.response)},
                response: getResponseCopy(result.response)!,
            });
        }
    }

    // endregion

    // region ----- Retries ------------------------------------------------------------------------------------------------
    function startRetries(id?: UploadId): number {
        return startSelectedUploads(id, true);
    }

    function getRetryDelays(value: readonly number[]): number[] {
        if (!Array.isArray(value)) {
            throw new TypeError(`retry.delaysMs must be a dense array of integer delays from 0 through 2147483647 milliseconds.`);
        }

        const length = value.length;

        if (!Number.isInteger(length) || length < 0 || length > 4294967295) {
            throw new TypeError(`retry.delaysMs must have a valid array length.`);
        }

        const delays: number[] = [];
        for (let index = 0; index < length; index++) {
            const present = Object.hasOwn(value, index);
            const delay = present ? value[index] : undefined;

            if (typeof delay !== 'number' || !Number.isInteger(delay) || delay < 0 || delay > 2147483647) {
                throw new TypeError(`retry.delaysMs must be a dense array of integer delays from 0 through 2147483647 milliseconds.`);
            }

            delays.push(delay);
        }

        return delays;
    }

    function getRetryDelay(attempt: UploadAttempt, failure: UploadFailure): number | null {
        const delays = attempt.entry!.cycle!.retryDelaysMs;
        const delay = delays[attempt.number - 1];

        if (delay === undefined || !['network', 'timeout', 'stalled', 'http'].includes(failure.kind)) {
            return null;
        }

        if (failure.kind !== 'http') return delay;
        const response = failure.response!;

        if (response.status !== 408 && response.status !== 429 && (response.status < 500 || response.status > 599)) {
            return null;
        }

        const retryAfter = response.headers['retry-after']?.trim();
        if (!retryAfter) return delay;
        let serverDelay = 0;

        if (/^\d+$/.test(retryAfter)) {
            serverDelay = Number(retryAfter) * 1000;
        } else {
            const now = Date.now();
            const timestamp = getRetryDate(retryAfter, now);

            if (timestamp !== null) {
                serverDelay = Math.max(0, timestamp - now);
            }
        }

        const result = Math.max(delay, serverDelay);
        return Number.isFinite(result) && result <= 2147483647 ? result : null;
    }

    function getRetryDate(value: string, now: number): number | null {
        const shortDay = '(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)';
        const month = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
        const time = '(\\d{2}):(\\d{2}):(\\d{2})';
        let match: string[] | null = new RegExp(`^${shortDay}, (\\d{2}) ${month} (\\d{4}) ${time} GMT$`).exec(value);
        let shortYear = false;

        if (!match) {
            match = new RegExp(`^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\\d{2})-${month}-(\\d{2}) ${time} GMT$`).exec(value);
            shortYear = match !== null;
        }

        if (!match) {
            const legacy = new RegExp(`^${shortDay} ${month} ( \\d|\\d{2}) ${time} (\\d{4})$`).exec(value);
            if (!legacy) return null;
            match = [legacy[0], legacy[2], legacy[1], legacy[6], legacy[3], legacy[4], legacy[5]];
        }

        const day = Number(match[1]);
        const monthIndex = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(match[2]);
        let year = Number(match[3]);

        if (shortYear) {
            const currentYear = new Date(now).getUTCFullYear();
            year += Math.floor(currentYear / 100) * 100;
            if (year > currentYear + 50) year -= 100;
        }

        const hour = Number(match[4]);
        const minute = Number(match[5]);
        const second = Number(match[6]);
        const date = new Date(0);
        date.setUTCFullYear(year, monthIndex, day);
        date.setUTCHours(hour, minute, second, 0);

        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== monthIndex || date.getUTCDate() !== day
            || date.getUTCHours() !== hour || date.getUTCMinutes() !== minute || date.getUTCSeconds() !== second) return null;

        return date.getTime();
    }

    function startRetryTimer(entry: UploadEntry, delay: number): void {
        const generation = entry.generation;
        try {
            if (!isCurrent()) return;

            if (!isHostCurrent()) {
                handleUnavailable();
                return;
            }

            const now = defaultView.performance.now();
            if (!isCurrent()) return;
            entry.retryDeadline = now + delay;
            entry.snapshot.retryAt = Date.now() + delay;
            startTimer();
        } catch {
            handleUnavailable();
        }

        function isCurrent(): boolean {
            return !destroyed && entries.get(entry.snapshot.id) === entry && entry.generation === generation && entry.snapshot.status === 'retry-wait';
        }

        function handleUnavailable(): void {
            if (!isCurrent()) return;
            entry.snapshot.status = 'failed';
            entry.cycle = null;
            clearRetry(entry);
            reportUploadFailure({id: entry.snapshot.id, attempt: entry.snapshot.attempt, kind: 'unavailable', response: null});
            notify();
            startQueuePump();
        }

        function startTimer(): void {
            if (!isCurrent()) return;

            if (!isHostCurrent()) {
                handleUnavailable();
                return;
            }

            const remaining = Math.max(0, entry.retryDeadline! - defaultView.performance.now());
            if (!isCurrent()) return;

            if (!isHostCurrent()) {
                handleUnavailable();
                return;
            }

            const handle = defaultView.setTimeout(handleTimer, Math.min(2147483647, remaining));

            if (!isCurrent()) {
                callConsumer(function () {defaultView.clearTimeout(handle);}, undefined);
                return;
            }

            entry.retryTimer = handle;
        }

        function handleTimer(): void {
            if (!isCurrent() || entry.retryDeadline === null) return;
            entry.retryTimer = null;
            try {
                if (!isHostCurrent()) {
                    handleUnavailable();
                    return;
                }

                const now = defaultView.performance.now();
                if (!isCurrent()) return;

                if (now < entry.retryDeadline!) {
                    startTimer();
                    return;
                }

                entry.retryDeadline = null;
                entry.snapshot.retryAt = null;
                entry.snapshot.status = 'queued';
                queue.push(entry);
                notify();
                startQueuePump();
            } catch {
                handleUnavailable();
            }
        }
    }

    // endregion

    // region ----- Cancellation -------------------------------------------------------------------------------------------
    function setUploadsCancelled(id?: UploadId): number {
        if (destroyed) return 0;
        if (id !== undefined) validateId(id);
        const selected = new Set(Array.from(entries.values()).filter(function (entry) {
            return (id === undefined || entry.snapshot.id === id)
                && !['succeeded', 'failed', 'cancelled'].includes(entry.snapshot.status);
        }));
        if (selected.size === 0) return 0;
        clearEntries(selected, false);
        notify();
        startQueuePump();
        return selected.size;
    }

    function clearAttempt(attempt: UploadAttempt): void {
        const controller = attempt.controller;
        const xhr = attempt.xhr;
        const timer = attempt.stallTimer;
        const disposers = attempt.cleanups.splice(0);
        attempt.entry = null;
        attempt.controller = null;
        attempt.xhr = null;
        attempt.stallTimer = null;
        attempt.stallRevision++;
        for (const dispose of disposers) callConsumer(dispose, undefined);

        if (timer !== null) {
            callConsumer(function () {defaultView.clearTimeout(timer);}, undefined);
        }

        if (controller) {
            callConsumer(function () {controller.abort();}, undefined);
        }

        if (xhr) {
            callConsumer(function () {xhr.abort();}, undefined);
        }
    }

    function clearRetry(entry: UploadEntry): void {
        const timer = entry.retryTimer;
        entry.retryTimer = null;
        entry.retryDeadline = null;
        entry.snapshot.retryAt = null;

        if (timer !== null) {
            callConsumer(function () {defaultView.clearTimeout(timer);}, undefined);
        }
    }

    function resetStallTimer(attempt: UploadAttempt): void {
        if (!isAttemptCurrent(attempt)) return;
        const delay = attempt.entry!.cycle!.stallTimeoutMs;
        const previous = attempt.stallTimer;
        const revision = ++attempt.stallRevision;
        attempt.stallTimer = null;

        if (previous !== null) {
            callConsumer(function () {defaultView.clearTimeout(previous);}, undefined);
        }

        if (!delay || !isAttemptCurrent(attempt)) return;
        const handle = defaultView.setTimeout(function () {
            if (!isAttemptCurrent(attempt) || revision !== attempt.stallRevision || attempt.entry!.snapshot.status !== 'uploading') {
                return;
            }

            handleAttemptFailure(attempt, 'stalled');
        }, delay);

        if (!isAttemptCurrent(attempt) || revision !== attempt.stallRevision) {
            callConsumer(function () {defaultView.clearTimeout(handle);}, undefined);
            return;
        }

        attempt.stallTimer = handle;
    }

    function clearEntries(selected: Set<UploadEntry>, remove: boolean): void {
        const attempts: UploadAttempt[] = [];
        mutationDepth++;
        try {
            for (let index = queue.length - 1; index >= 0; index--) {
                if (selected.has(queue[index])) queue.splice(index, 1);
            }

            for (const entry of selected) {
                entry.generation++;

                if (entry.attempt) {
                    entry.attempt.settled = true;
                    activeAttempts.delete(entry.attempt);
                    attempts.push(entry.attempt);
                    entry.attempt = null;
                }

                entry.cycle = null;
                entry.snapshot.response = null;
                entry.snapshot.retryAt = null;
                entry.retryDeadline = null;

                if (remove) {
                    entries.delete(entry.snapshot.id);
                    entry.file = null;
                } else {
                    entry.snapshot.status = 'cancelled';
                }
            }

            // Every old queue occurrence and every selected public state is settled before cleanup can reenter.
            for (const entry of selected) clearRetry(entry);
            for (const attempt of attempts) clearAttempt(attempt);
        } finally {
            mutationDepth--;
        }
    }

    // endregion

    // region ----- Destroy ------------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;
        destroyed = true;
        pumpScheduled = false;
        notifier.destroy();
        subscribers.clear();
        lastEmittedState = null;
        onChange = undefined;
        onSuccess = undefined;
        onError = undefined;
        configValues.onChange = undefined;
        configValues.onSuccess = undefined;
        configValues.onError = undefined;
        request = {url: ''};
        configValues.request = request;
        retryDelaysMs = [];
        configValues.retryDelaysMs = retryDelaysMs;
        reportError = createErrorReporter(undefined);
        options = {element: element, config: {request: request}};
        clearEntries(new Set(entries.values()), true);
        queue.length = 0;
        activeAttempts.clear();
        for (const cleanup of cleanups.splice(0)) callConsumer(cleanup, undefined);
    }

    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        add: addUpload,
        start: startUploads,
        retry: startRetries,
        cancel: setUploadsCancelled,
        remove: removeUpload,
        clear: clearUploads,
        getUpload: getUpload,
        destroy: destroy,
    };
}

const configurationLayout = {
    request: {path: ["request"]},
    concurrency: {path: ["queue","concurrency"]},
    autoStart: {path: ["queue","autoStart","enabled"]},
    timeoutMs: {path: ["timeouts","requestMs"]},
    stallTimeoutMs: {path: ["timeouts","stallMs"]},
    retryDelaysMs: {path: ["retry","delaysMs"]},
    onChange: {path: ["events","onChange"], optional: true},
    onSuccess: {path: ["events","onSuccess"], optional: true},
    onError: {path: ["events","onError"], optional: true},
} as const;
