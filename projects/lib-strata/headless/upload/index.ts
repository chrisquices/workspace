import { captureEngineConfig, createErrorReporter, createNotifier, createEngineConfig } from "lib-strata/headless/core";
import type { ConfigUpdate } from "lib-strata/headless/core";
import type { UploadAddResult, UploadConfigFields, UploadEngine, UploadEntry, UploadError, UploadErrorMetadata, UploadHandle, UploadInput, UploadItem, UploadOptions, UploadProgress, UploadProgressInput, UploadQueueStatus, UploadReactiveConfig, UploadRejection, UploadState } from "#headless/upload/types.js";
import { configurationLayout, isFilePattern, validateUploadConfigFields } from "#headless/upload/configuration.js";
import { captureEntries, collectHandles, parentPaths, rejectEntry, validateCandidate } from "#headless/upload/intake.js";
import type { EntryRejection, UploadCandidate } from "#headless/upload/intake.js";
import { createMeter, createProgress, emptyProgress, measureRate } from "#headless/upload/progress.js";
import type { TransferMeter } from "#headless/upload/progress.js";

export type { UploadAddResult, UploadConfig, UploadConfigSnapshot, UploadContext, UploadDirectoryEntry, UploadEngine, UploadEntry, UploadError, UploadErrorMetadata, UploadEvents, UploadFileConfig, UploadFileEntry, UploadHandle, UploadInput, UploadItem, UploadOptions, UploadParent, UploadProgress, UploadProgressInput, UploadQueueConfig, UploadQueueStatus, UploadReactiveConfig, UploadRejection, UploadState, UploadTransport } from "#headless/upload/types.js";

interface UploadAttempt {
    id: string
    pathKey: string
    entry: UploadEntry
    number: number
    controller: AbortController
}

interface UploadTracking {
    pathKey: string
    size: number
    meter: TransferMeter | null
}

type UploadOutcome<TResult> = { status: "succeeded", result: TResult } | { status: "failed", cause: unknown };
type WithoutStatusLabel<T> = T extends unknown ? Omit<T, "statusFormatted"> : never;
type UploadSummaryCounts = Record<"uploading" | "queued" | "uploaded" | "finalizing" | "failed" | "cancelled" | "blocked", number>;

const itemStatusLabels: Record<UploadItem["status"], string> = {
    queued: "Queued",
    uploading: "Uploading…",
    cancelled: "Cancelled",
    blocked: "Blocked",
    succeeded: "Succeeded",
    failed: "Failed",
};

const queueStatusLabels: Record<UploadQueueStatus, string> = {
    'idle': "Idle",
    'processing': "Processing…",
    'finishing': "Finishing…",
    'paused': "Paused",
    'needs-attention': "Needs attention",
    'completed': "Completed",
};

/** Own file and directory intake, scheduling, and upload state. */
export function createUpload<TResult = unknown>(options: UploadOptions<TResult>): UploadEngine<TResult> {

    // region --- Configuration ----------------------------------------------------------------------------------------
    validateOptions();

    const { transport: initialTransport, config: config } = options;
    const {
        queue: { enabled: enabled = false, concurrency: concurrency = 3 } = {},
        files: { accept: accept, exclude: exclude, minSize: minSize, maxSize: maxSize } = {},
        events: { onChange: onChange, onError: onError } = {},
    } = config;

    validateConfig();

    function validateOptions(): void {
        if (!options || typeof options !== "object" || Array.isArray(options)) {
            throw new TypeError(`createUpload: 'options' must be an object.`);
        }

        if (typeof options.transport !== "function") {
            throw new TypeError(`createUpload: 'transport' must be a function.`);
        }

        if (!options.config || typeof options.config !== "object" || Array.isArray(options.config)) {
            throw new TypeError(`createUpload: 'config' must be an options object.`);
        }

        options = {
            transport: options.transport,
            config: captureEngineConfig(options.config, configurationLayout),
        };
    }

    function validateConfig(update?: ConfigUpdate<keyof UploadConfigFields<TResult>>): boolean {
        if (update) {
            if (destroyed) return false;

            validateUploadConfigFields(update.values ?? configValues);

            return true;
        }

        if (typeof enabled !== "boolean") {
            throw new TypeError(`queue.enabled must be a boolean.`);
        }

        if (!Number.isSafeInteger(concurrency) || concurrency <= 0) {
            throw new TypeError(`queue.concurrency must be a positive safe integer.`);
        }

        if (accept !== undefined && (!Array.isArray(accept) || !accept.every(isFilePattern))) {
            throw new TypeError(`files.accept must contain extensions, MIME types, or MIME wildcards.`);
        }

        if (exclude !== undefined && (!Array.isArray(exclude) || !exclude.every(isFilePattern))) {
            throw new TypeError(`files.exclude must contain extensions, MIME types, or MIME wildcards.`);
        }

        if (minSize !== undefined && (!Number.isSafeInteger(minSize) || minSize < 0)) {
            throw new TypeError(`files.minSize must be a nonnegative safe integer of bytes.`);
        }

        if (maxSize !== undefined && (!Number.isSafeInteger(maxSize) || maxSize < 0)) {
            throw new TypeError(`files.maxSize must be a nonnegative safe integer of bytes.`);
        }

        if (onChange !== undefined && typeof onChange !== "function") {
            throw new TypeError(`events.onChange must be a function when provided.`);
        }

        if (onError !== undefined && typeof onError !== "function") {
            throw new TypeError(`events.onError must be a function when provided.`);
        }

        if (minSize !== undefined && maxSize !== undefined && minSize > maxSize) {
            throw new TypeError(`files.minSize cannot exceed files.maxSize.`);
        }

        return true;
    }

    // endregion

    // region --- Init -------------------------------------------------------------------------------------------------
    let transport: UploadOptions<TResult>["transport"] | undefined = initialTransport;
    const configValues: UploadConfigFields<TResult> = {
        enabled: enabled,
        concurrency: concurrency,
        accept: accept?.slice(),
        exclude: exclude?.slice(),
        minSize: minSize,
        maxSize: maxSize,
        onChange: onChange,
        onError: onError,
    };
    let destroyed = false;

    function init(): void {
        lastNotifiedState = getState();

        registerAllEventListeners();
    }

    // endregion

    // region --- Event Listeners --------------------------------------------------------------------------------------
    const cleanups: Array<() => void> = [];

    function registerEventListener(listener: (state: UploadState<TResult>) => void): void {
        cleanups.push(notifier.subscribe(listener));
    }

    function registerAllEventListeners(): void {

        // State — forward changes to the configured callback
        registerEventListener(function (state) { configValues.onChange?.(state); });
    }

    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const items = new Map<string, UploadItem<TResult>>();
    let itemSnapshot: readonly UploadItem<TResult>[] | null = null;
    let stateSnapshot: UploadState<TResult> | null = null;
    let lastNotifiedState: UploadState<TResult> | null = null;
    let callbackDepth = 0;
    const notifier = createNotifier(getState);

    function subscribe(listener: (state: UploadState<TResult>) => void): () => void {
        return notifier.subscribe(listener);
    }

    function notify(): void {
        if (destroyed || configuration.isApplying()) return;

        configuration.sync();

        if (destroyed) return;

        const state = getState();

        // Callback-only writes must not start work inside an ongoing notification.
        if (state === lastNotifiedState) return;

        const previous = lastNotifiedState;
        const queueChanged = !previous || state.items !== previous.items || state.activeCount !== previous.activeCount
            || state.config.queue.enabled !== previous.config.queue.enabled
            || state.config.queue.concurrency !== previous.config.queue.concurrency;

        lastNotifiedState = state;

        callCallback(function () { notifier.notify(); });

        // Admission filters are visible settings, but changing them cannot start pending work.
        if (queueChanged) startQueuedTransfers();
    }


    function getState(): UploadState<TResult> {
        const config = configuration.getSnapshot();

        itemSnapshot ??= Object.freeze([...items.values()]);

        if (!stateSnapshot || stateSnapshot.config !== config || stateSnapshot.items !== itemSnapshot
            || stateSnapshot.activeCount !== active.size || stateSnapshot.destroyed !== destroyed
            || stateSnapshot.progress.elapsedSeconds !== queueElapsedMs / 1000) {
            const summary = getQueueSummary(itemSnapshot);

            stateSnapshot = Object.freeze({
                config: config,
                items: itemSnapshot,
                status: summary.status,
                statusFormatted: queueStatusLabels[summary.status],
                statusSummaryFormatted: summary.statusSummaryFormatted,
                progress: summary.progress,
                activeCount: active.size,
                destroyed: destroyed,
            });
        }

        return stateSnapshot;
    }

    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<UploadConfigFields<TResult>, UploadReactiveConfig<TResult>>({
        layout: configurationLayout,
        values: configValues,
        validate: validateConfig,
        apply: {
            onError: function (value) {
                configValues.onError = value;
                reportError = createErrorReporter<UploadErrorMetadata>(value);
            },
        },

        canApply: function () { return !destroyed; },

        notify: notify,

        reportFailure: function (_update, cause) {
            if (!destroyed) {
                callCallback(function () {
                    reportError("config-update-failed", "An upload setting could not be updated.", Object.freeze({
                        cause: cause,
                    }));
                });
            }
        },

        cleanups: cleanups,
    });
    const reactiveConfig = configuration.config;
    // endregion

    // region --- Error Handling ---------------------------------------------------------------------------------------
    let reportError = createErrorReporter<UploadErrorMetadata>(onError);

    function createFailure(attempt: UploadAttempt, cause: unknown): UploadError & { readonly id: "upload-failed" } {
        let message = "The upload failed.";

        try {
            const value: unknown = cause instanceof Error ? cause.message : undefined;

            if (typeof value === "string" && value.length) {
                message = value;
            }
        } catch {

            // Rejection values may have inaccessible properties; retain the cause and a safe message.
        }

        return Object.freeze({
            id: "upload-failed",
            message: message,
            metadata: Object.freeze({
                itemId: attempt.id,
                attempt: attempt.number,
                path: attempt.entry.path,
                entry: attempt.entry,
                cause: cause,
            }),
        });
    }
    // endregion

    // region --- Queue ------------------------------------------------------------------------------------------------
    const pending = new Set<string>();
    const active = new Map<string, UploadAttempt>();
    const paths = new Map<string, string>();
    let nextId = 0;
    let intakeGeneration = 0;
    let scheduling = false;
    let scheduleRequested = false;

    function setItem(item: WithoutStatusLabel<UploadItem<TResult>>): void {

        // Keep directory results for their children. Only pending and running files reserve a path.
        if (item.entry.kind === "directory" || item.status === "queued") {
            paths.set(tracking.get(item.id)!.pathKey, item.id);
        } else if (item.status !== "uploading") {
            clearPathReservation(item.id);
        }

        items.set(item.id, Object.freeze(Object.assign({}, item, {
            statusFormatted: itemStatusLabels[item.status],
        })));

        itemSnapshot = null;
    }

    function callCallback(callback: () => void): void {
        callbackDepth++;
        try {
            callback();
        } finally {
            callbackDepth--;

            if (!callbackDepth && scheduleRequested) {
                startQueuedTransfers();
            }
        }
    }

    function clearPathReservation(id: string): void {
        const pathKey = tracking.get(id)!.pathKey;

        if (paths.get(pathKey) === id) {
            paths.delete(pathKey);
        }
    }

    function addResult(accepted: string[] = [], rejected: UploadRejection[] = []): UploadAddResult {
        return Object.freeze({
            accepted: Object.freeze(accepted),
            rejected: Object.freeze(rejected),
        });
    }

    function validateDestination(destination: string): void {
        if (typeof destination !== "string" || !destination.trim()) {
            throw new TypeError(`Upload destination must be a nonempty string.`);
        }
    }

    function addFiles(files: File | FileList | readonly File[], destination: string): UploadAddResult {
        if (destroyed) return addResult();

        const generation = intakeGeneration;
        let candidates: File[];

        if (typeof File !== "undefined" && files instanceof File) {
            candidates = [files];
        } else if (Array.isArray(files) || (typeof FileList !== "undefined" && files instanceof FileList)) {
            candidates = Array.from(files as FileList | readonly File[]);
        } else {
            throw new TypeError(`addFiles requires a File, FileList, or array of Files.`);
        }

        if (candidates.some(function (file) { return typeof File === "undefined" || !(file instanceof File); })) {
            throw new TypeError(`Every upload item must be a File.`);
        }

        return destroyed || generation !== intakeGeneration ? addResult() : addEntries(candidates, destination);
    }

    function addEntries(entries: UploadInput | readonly UploadInput[], destination: string): UploadAddResult {
        if (destroyed) return addResult();

        validateDestination(destination);

        const generation = intakeGeneration;
        const candidates = captureEntries(entries);

        // Caller-owned getters can clear or destroy the engine while inputs are captured.
        return destroyed || generation !== intakeGeneration ? addResult() : addCandidate(candidates, destination);
    }

    async function addHandles(handles: UploadHandle | readonly UploadHandle[], destination: string): Promise<UploadAddResult> {
        if (destroyed) return addResult();

        validateDestination(destination);

        const generation = intakeGeneration;

        function isCurrent() { return !destroyed && generation === intakeGeneration; }

        const collection = await collectHandles(handles, isCurrent);

        if (!isCurrent()) return addResult();

        const candidates = captureEntries(collection.entries);

        return isCurrent() ? addCandidate(candidates, destination, collection.rejected) : addResult();
    }

    function addCandidate(candidates: UploadCandidate[], destination: string, rejected: EntryRejection[] = []): UploadAddResult {
        const staged: UploadCandidate[] = [];
        const stagedPaths = new Map<string, UploadEntry["kind"]>();
        const prefix = JSON.stringify(destination) + "/";
        let canCommit = rejected.length === 0;

        function getKindAt(path: string): UploadEntry["kind"] | undefined {
            return stagedPaths.get(path) ?? items.get(paths.get(prefix + path) ?? "")?.entry.kind;
        }

        // Validate the entire selection, including collisions within it, without changing the queue.
        for (const candidate of candidates) {
            const entry = candidate.entry;
            const rejection = validateCandidate(candidate, configValues);

            if (rejection) {
                canCommit = false;

                rejected.push(rejection);

                continue;
            }

            const ancestors = parentPaths(entry.path);
            const existingKind = getKindAt(entry.path);

            if (entry.kind === "file" && existingKind === "file") {
                rejected.push(rejectEntry(entry.path, entry, "path-conflict", `"${entry.path}" is already queued or uploading.`));

                continue;
            }

            if ((existingKind && existingKind !== entry.kind) || ancestors.some(function (path) { return getKindAt(path) === "file"; })) {
                canCommit = false;

                rejected.push(rejectEntry(entry.path, entry, "path-conflict", "A file and directory would share a path."));

                continue;
            }

            for (const path of ancestors) stagedPaths.set(path, "directory");

            stagedPaths.set(entry.path, entry.kind);
            staged.push(candidate);
        }

        const accepted: string[] = [];
        const before = items.size;

        for (const candidate of canCommit ? staged : []) {
            const entry = candidate.entry;
            let parentId: string | null = null;

            for (const path of parentPaths(entry.path)) {
                const pathKey = prefix + path;

                parentId = paths.get(pathKey) ?? addToQueue(Object.freeze({
                    kind: "directory",
                    path: path,
                }), parentId, pathKey);
            }

            const pathKey = prefix + entry.path;

            accepted.push(paths.get(pathKey) ?? addToQueue(entry, parentId, pathKey, candidate.size));
        }

        // Commit the complete batch before any external code can inspect or mutate it.
        const result = addResult(accepted, rejected);
        const changed = items.size !== before;

        for (const rejection of rejected) {
            if (!destroyed) {
                callCallback(function () { reportError(rejection.error.id, rejection.error.message, rejection.error.metadata); });
            }
        }

        if (changed) notify();

        return result;
    }

    function addToQueue(entry: UploadEntry, parentId: string | null, pathKey: string, size = 0): string {
        const id = `upload-${++nextId}`;
        const blockedBy = getBlockingAncestor(parentId);
        const fields = {
            id: id,
            entry: entry,
            parentId: parentId,
            attempt: 0,
            progress: emptyProgress(),
        };

        tracking.set(id, {
            pathKey: pathKey,
            size: size,
            meter: null,
        });

        if (blockedBy) {
            setItem(Object.assign(fields, {
                status: "blocked" as const,
                blockedBy: blockedBy,
            }));
        } else {
            setItem(Object.assign(fields, {
                status: "queued" as const,
            }));
            pending.add(id);
        }

        return id;
    }

    function getBlockingAncestor(parentId: string | null): string | undefined {
        while (parentId) {
            const parent = items.get(parentId)!;

            if (parent.status === "blocked") {
                return parent.blockedBy;
            }

            if (parent.status === "failed" || parent.status === "cancelled") {
                return parent.id;
            }

            parentId = parent.parentId;
        }
    }

    function start(): void {
        if (!destroyed) {
            configuration.config.queue.enabled = true;
        }
    }

    function startQueuedTransfers(): void {
        scheduleRequested = true;

        if (callbackDepth || scheduling || destroyed || configuration.isApplying()) {
            return;
        }

        scheduling = true;

        try {
            while (!destroyed && configValues.enabled && active.size < configValues.concurrency) {

                // A retried item can still be waiting for its cancelled attempt to settle.
                let id: string | undefined;

                for (const candidate of pending) {
                    const item = items.get(candidate)!;

                    if ((!item.parentId || items.get(item.parentId)?.status === "succeeded") && !isPathActive(tracking.get(item.id)!.pathKey)) {
                        id = candidate;
                        break;
                    }
                }

                if (id === undefined) break;

                startAttempt(id);
            }
        } finally {
            scheduling = false;
            scheduleRequested = false;
        }
    }

    function isPathActive(pathKey: string): boolean {
        for (const attempt of active.values()) {
            if (attempt.pathKey === pathKey
                || attempt.pathKey.startsWith(`${pathKey}/`)
                || pathKey.startsWith(`${attempt.pathKey}/`)) {
                return true;
            }
        }

        return false;
    }

    function collectSubtree(root: UploadItem<TResult>): UploadItem<TResult>[] {
        const prefix = tracking.get(root.id)!.pathKey + "/";

        return [...items.values()].filter(function (item) {
            return item.id === root.id || (root.entry.kind === "directory" && tracking
                .get(item.id)!.pathKey
                .startsWith(prefix));
        });
    }

    function handleCancellation(id: string): boolean {
        if (destroyed) return false;

        const item = items.get(id);

        if (!item) return false;

        const targets = collectSubtree(item).filter(function (child) { return child.status === "queued" || child.status === "uploading" || child.status === "blocked"; });

        if (!targets.length) return false;

        const attempts: UploadAttempt[] = [];
        const now = performance.now();

        for (const child of targets) {
            pending.delete(child.id);
            setItem({
                id: child.id,
                entry: child.entry,
                parentId: child.parentId,
                attempt: child.attempt,
                progress: getItemProgress(child, now, "cancelled"),
                status: "cancelled",
            });

            tracking.get(child.id)!.meter = null;

            const attempt = active.get(child.id);

            if (attempt) attempts.push(attempt);
        }

        syncClock(now);

        // All descendants are invalidated before an abort listener can reenter the queue.
        for (const attempt of attempts) attempt.controller.abort();

        notify();

        return true;
    }

    function retry(id: string): boolean {
        if (destroyed) return false;

        const item = items.get(id);

        if (!item || getBlockingAncestor(item.parentId)) {
            return false;
        }

        const before = pending.size;

        for (const child of collectSubtree(item)) {
            if (child.status !== "failed" && child.status !== "cancelled" && child.status !== "blocked") {
                continue;
            }

            if (child.entry.kind === "file" && paths.has(tracking.get(child.id)!.pathKey)) {
                continue;
            }

            setItem({
                id: child.id,
                entry: child.entry,
                parentId: child.parentId,
                attempt: child.attempt,
                status: "queued",
                progress: emptyProgress(),
            });
            pending.add(child.id);
        }

        if (pending.size === before) return false;

        notify();

        return true;
    }

    function remove(id: string): boolean {
        if (destroyed) return false;

        const item = items.get(id);

        if (!item) return false;

        const attempts: UploadAttempt[] = [];

        for (const child of collectSubtree(item)) {
            items.delete(child.id);
            clearPathReservation(child.id);
            tracking.delete(child.id);
            pending.delete(child.id);

            const attempt = active.get(child.id);

            if (attempt) attempts.push(attempt);
        }

        itemSnapshot = null;

        syncClock(performance.now());

        for (const attempt of attempts) attempt.controller.abort();

        notify();

        return true;
    }

    function clear(): void {
        if (destroyed) return;

        intakeGeneration++;
        if (!items.size) return;

        const attempts = [...active.values()];

        items.clear();
        pending.clear();
        paths.clear();
        tracking.clear();
        syncClock(performance.now());

        itemSnapshot = null;

        // Invalidate the collection before abort listeners can call back into the engine.
        for (const attempt of attempts) attempt.controller.abort();

        notify();
    }
    // endregion

    // region --- Attempts ---------------------------------------------------------------------------------------------
    function startAttempt(id: string): void {
        const item = items.get(id)!;
        const now = performance.now();
        const attempt: UploadAttempt = {
            id: id,
            pathKey: tracking.get(id)!.pathKey,
            entry: item.entry,
            number: item.attempt + 1,
            controller: new AbortController(),
        };

        pending.delete(id);
        active.set(id, attempt);

        tracking.get(id)!.meter = createMeter(now);

        setItem({
            id: item.id,
            entry: item.entry,
            parentId: item.parentId,
            progress: getItemProgress(item, now, "uploading"),
            status: "uploading",
            attempt: attempt.number,
        });
        syncClock(now);

        let completion: Promise<TResult>;
        const parent = item.parentId ? items.get(item.parentId) : undefined;

        try {

            // Reserve the slot and publish state before transport code can report progress or cancel.
            completion = Promise.resolve(transport!(item.entry, Object.freeze({
                id: id,
                attempt: attempt.number,
                parent: parent?.status === "succeeded"
                    ? Object.freeze({
                            id: parent.id,
                            path: parent.entry.path,
                            result: parent.result,
                        })
                    : null,
                signal: attempt.controller.signal,

                reportProgress: function (progress: UploadProgressInput) { reportProgress(attempt, progress); },
            })));
        } catch (cause) {
            completion = Promise.reject(cause);
        }

        void completion.then(
            function (result) {
                settle(attempt, {
                    status: "succeeded",
                    result: result,
                });
            },
            function (cause: unknown) {
                settle(attempt, {
                    status: "failed",
                    cause: cause,
                });
            },
        );

        notify();
    }

    function isCurrentAttempt(attempt: UploadAttempt): boolean {
        const item = items.get(attempt.id);

        return !destroyed && active.get(attempt.id) === attempt && !attempt.controller.signal.aborted
            && item?.status === "uploading" && item.attempt === attempt.number;
    }

    function settle(attempt: UploadAttempt, outcome: UploadOutcome<TResult>): void {
        if (destroyed || active.get(attempt.id) !== attempt) {
            return;
        }

        const error = outcome.status === "failed" && isCurrentAttempt(attempt) ? createFailure(attempt, outcome.cause) : undefined;

        // Reading a rejection's message can cancel, retry, remove, or destroy this attempt.
        if (destroyed || active.get(attempt.id) !== attempt) {
            return;
        }

        const current = isCurrentAttempt(attempt);
        const now = performance.now();

        active.delete(attempt.id);

        if (current) {
            const item = items.get(attempt.id)!;

            if (outcome.status === "succeeded") {
                setItem({
                    id: item.id,
                    entry: item.entry,
                    parentId: item.parentId,
                    attempt: item.attempt,
                    status: "succeeded",
                    result: outcome.result,
                    progress: getItemProgress(item, now, "succeeded"),
                });
            } else if (error) {
                setItem({
                    id: item.id,
                    entry: item.entry,
                    parentId: item.parentId,
                    attempt: item.attempt,
                    progress: getItemProgress(item, now, "failed"),
                    status: "failed",
                    error: error,
                });

                if (item.entry.kind === "directory") {
                    for (const child of collectSubtree(item)) {
                        if (child.status !== "queued") {
                            continue;
                        }

                        pending.delete(child.id);
                        setItem({
                            id: child.id,
                            entry: child.entry,
                            parentId: child.parentId,
                            attempt: child.attempt,
                            progress: child.progress,
                            status: "blocked",
                            blockedBy: item.id,
                        });
                    }
                }

            }

            tracking.get(item.id)!.meter = null;
        }

        syncClock(now);

        if (current && error) {
            if (!destroyed) {
                callCallback(function () { reportError(error.id, error.message, error.metadata); });
            }
        }

        notify();
    }
    // endregion

    // region --- Progress ---------------------------------------------------------------------------------------------
    const tracking = new Map<string, UploadTracking>();
    let progressTimer: ReturnType<typeof setInterval> | null = null;
    let queueElapsedMs = 0;
    let queueObservedAt: number | null = null;

    function syncClock(now: number): void {
        if (queueObservedAt !== null) {
            queueElapsedMs += Math.max(0, now - queueObservedAt);
        }

        const running = [...active.values()].some(isCurrentAttempt);

        queueObservedAt = running ? now : null;
        if (!items.size) queueElapsedMs = 0;

        if (running && progressTimer === null) {
            const timer = setInterval(
                function () {
                    if (destroyed || progressTimer !== timer) {
                        return;
                    }

                    const time = performance.now();

                    for (const attempt of active.values()) {
                        if (!isCurrentAttempt(attempt)) {
                            continue;
                        }

                        const item = items.get(attempt.id)!;

                        setItem(Object.assign({}, item, {
                            progress: getItemProgress(item, time),
                        }));
                    }

                    syncClock(time);
                    notify();
                },
                1000,
            );

            progressTimer = timer;
        } else if (!running && progressTimer !== null) {
            clearInterval(progressTimer);

            progressTimer = null;
        }
    }

    function getItemProgress(item: UploadItem<TResult>, now: number, status = item.status, bytes: Pick<UploadProgress, "loaded" | "total" | "ratio"> = item.progress): UploadProgress {
        const value = tracking.get(item.id)!;
        const meter = value.meter;
        const uploading = status === "uploading" && item.entry.kind === "file";
        const finishing = isFinishing(item, status, bytes);
        const speed = uploading && !finishing && meter ? measureRate(meter, bytes.loaded, now) : null;
        const ratio = status === "succeeded" ? 1 : bytes.ratio;
        const elapsed = meter ? Math.max(0, now - meter.startedAt) / 1000 : item.progress.elapsedSeconds;
        let remaining: number | null = null;

        if (status === "succeeded") {
            remaining = 0;
        } else if (!finishing && bytes.total !== null && speed !== null && speed > 0) {
            remaining = (bytes.total - bytes.loaded) / speed;
        }

        return createProgress({
            loaded: bytes.loaded,
            total: bytes.total,
            ratio: ratio,
            elapsedSeconds: elapsed,
            remainingSeconds: remaining,
            bytesPerSecond: speed,
            calculating: uploading && !finishing,
        });
    }

    function isFinishing(item: UploadItem<TResult>, status = item.status, bytes: Pick<UploadProgress, "loaded" | "total"> = item.progress): boolean {
        return status === "uploading" && item.entry.kind === "file"
            && (bytes.total !== null ? bytes.loaded === bytes.total : tracking.get(item.id)!.size === 0);
    }

    function getQueueSummary(values: readonly UploadItem<TResult>[]): Pick<UploadState<TResult>, "status" | "statusSummaryFormatted" | "progress"> {
        let loaded = 0;
        let total = 0;
        let speed = 0;
        let measured = false;
        let unknownRate = false;
        let unknownProgress = false;
        let estimable = true;
        let calculating = false;
        const counts: UploadSummaryCounts = {
            uploading: 0,
            queued: 0,
            uploaded: 0,
            finalizing: 0,
            failed: 0,
            cancelled: 0,
            blocked: 0,
        };

        for (const item of values) {
            if (item.status === "uploading") {
                if (isFinishing(item)) {
                    counts.finalizing++;
                } else {
                    counts.uploading++;

                    if (item.entry.kind === "file") {
                        calculating = true;
                    }
                }
            } else if (item.status === "succeeded") {
                counts.uploaded++;
            } else {
                counts[item.status]++;
            }

            if (item.status !== "succeeded") {
                if (item.entry.kind === "directory" || (item.status !== "uploading" && item.status !== "queued")
                    || (item.status === "queued" && !configValues.enabled)) {
                    estimable = false;
                }
            }

            if (item.entry.kind !== "file") continue;

            const size = tracking.get(item.id)!.size;

            total += size;

            if (item.status === "succeeded") {
                loaded += size;
            } else if (item.progress.ratio !== null) {
                loaded += size * item.progress.ratio;
            } else if (item.status !== "queued" && size > 0) {
                unknownProgress = true;
            }

            if (item.status === "uploading" && size > 0 && item.progress.ratio !== 1) {
                if (item.progress.total === null || item.progress.bytesPerSecond === null) {
                    unknownRate = true;
                } else {
                    measured = true;
                    speed += (item.progress.bytesPerSecond / item.progress.total) * size;
                }
            }
        }

        let status: UploadQueueStatus = "completed";

        if (!values.length) {
            status = "idle";
        } else if (counts.uploading || counts.finalizing) {
            status = !counts.uploading && !counts.queued && !counts.blocked ? "finishing" : "processing";
        } else if (counts.queued) {
            status = configValues.enabled ? "processing" : "paused";
        } else if (counts.blocked) {
            status = "needs-attention";
        }

        const rate = measured && !unknownRate ? speed : null;
        let ratio: number | null = null;
        let remaining: number | null = null;

        if (values.length > 0 && counts.uploaded === values.length) {
            ratio = 1;
            remaining = 0;
        } else {
            if (!unknownProgress && total > 0) {
                ratio = loaded / total;
            }

            if (estimable && !unknownProgress && rate !== null && rate > 0 && loaded < total) {
                remaining = (total - loaded) / rate;
            }
        }

        return {
            status: status,
            statusSummaryFormatted: formatStatusSummary(counts, status),
            progress: createProgress({
                loaded: loaded,
                total: total,
                ratio: ratio,
                elapsedSeconds: queueElapsedMs / 1000,
                remainingSeconds: remaining,
                bytesPerSecond: rate,
                calculating: estimable && calculating,
            }),
        };
    }

    function formatStatusSummary(counts: UploadSummaryCounts, status: UploadQueueStatus): string {
        const order: Array<keyof UploadSummaryCounts> = status === "paused"
            ? ["uploaded", "queued", "uploading", "finalizing", "failed", "cancelled", "blocked"]
            : ["uploading", "queued", "uploaded", "finalizing", "failed", "cancelled", "blocked"];
        const populated = order.filter(function (key) { return counts[key] > 0; });

        if (!populated.length) return "No items added";

        return populated
            .map(function (key, index) {
                const count = counts[key];
                const label = key === "queued" && status === "paused" && populated.length > 1 ? "waiting" : key;
                const noun = count === 1 ? "item" : "items";

                if (populated.length === 1 || (status === "completed" && index === 0)) {
                    return `${count} ${noun} ${label}`;
                }

                return `${count} ${label}`;
            })
            .join(" · ");
    }

    function reportProgress(attempt: UploadAttempt, input: UploadProgressInput): void {
        if (!isCurrentAttempt(attempt) || !input || typeof input !== "object" || Array.isArray(input)) {
            return;
        }

        const loaded = input.loaded;
        const reportedTotal = input.total;

        if (!isCurrentAttempt(attempt)) return;

        const item = items.get(attempt.id)!;
        const previous = item.progress;
        const total = reportedTotal === undefined ? previous.total : reportedTotal;

        if (!Number.isFinite(loaded) || loaded < previous.loaded) {
            return;
        }

        if (total !== null && (!Number.isFinite(total) || total <= 0 || loaded > total)) {
            return;
        }

        if (reportedTotal !== undefined && (reportedTotal === null || (previous.total !== null && reportedTotal !== previous.total))) {
            return;
        }

        if (loaded === previous.loaded && total === previous.total) {
            return;
        }

        const now = performance.now();

        tracking.get(item.id)!.meter!.observed = true;

        setItem({
            id: item.id,
            entry: item.entry,
            parentId: item.parentId,
            attempt: item.attempt,
            status: "uploading",
            progress: getItemProgress(item, now, "uploading", {
                loaded: loaded,
                total: total,
                ratio: total === null ? null : loaded / total,
            }),
        });
        syncClock(now);
        notify();
    }
    // endregion

    // region --- Destroy ----------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;
        intakeGeneration++;

        notifier.destroy();

        const attempts = [...active.values()];

        active.clear();
        pending.clear();
        items.clear();
        paths.clear();
        tracking.clear();
        syncClock(performance.now());

        itemSnapshot = null;
        stateSnapshot = null;
        lastNotifiedState = null;
        transport = undefined;
        configValues.onChange = undefined;
        configValues.onError = undefined;
        reportError = createErrorReporter<UploadErrorMetadata>(undefined);

        for (const cleanup of cleanups) cleanup();

        cleanups.length = 0;

        for (const attempt of attempts) attempt.controller.abort();
    }
    // endregion

    init();

    return {
        config: reactiveConfig,
        getState: getState,
        subscribe: subscribe,
        addFiles: addFiles,
        addEntries: addEntries,
        addHandles: addHandles,
        start: start,
        cancel: handleCancellation,
        retry: retry,
        remove: remove,
        clear: clear,
        destroy: destroy,
    };
}

