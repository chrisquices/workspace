import { createErrorReporter, createNotifier } from "workspace-packages/ui-engines/shared/core";
import { captureEngineConfig, createEngineConfig } from "workspace-packages/ui-engines/shared/engine-config";
import type { ConfigUpdate } from "workspace-packages/ui-engines/shared/types";
import type { UploadConfigFields, UploadEngine, UploadError, UploadErrorMetadata, UploadItem, UploadOptions, UploadProgress, UploadProgressInput, UploadReactiveConfig, UploadState } from "workspace-packages/ui-engines/upload/types";

export type { UploadConfig, UploadConfigSnapshot, UploadContext, UploadEngine, UploadError, UploadErrorMetadata, UploadEvents, UploadItem, UploadOptions, UploadProgress, UploadProgressInput, UploadQueueConfig, UploadReactiveConfig, UploadState, UploadTransport } from "workspace-packages/ui-engines/upload/types";

interface UploadAttempt {
    id: string
    number: number
    controller: AbortController
}

type UploadOutcome<TResult> = { status: "succeeded", result: TResult } | { status: "failed", cause: unknown };

/** Own an upload queue without prescribing file intake, requests, or a rendering framework. */
export function createUpload<TResult = unknown>(options: UploadOptions<TResult>): UploadEngine<TResult> {

    // region --- Configuration ----------------------------------------------------------------------------------------
    if (!options || typeof options !== "object" || Array.isArray(options)) {
        throw new TypeError("createUpload: 'options' must be an object.");
    }

    if (typeof options.transport !== "function") {
        throw new TypeError("createUpload: 'transport' must be a function.");
    }

    const input = captureEngineConfig(options.config, configurationLayout);
    const {
        queue: { enabled: enabled = false, concurrency: concurrency = 3 } = {},
        events: { onChange: onChange, onError: onError } = {},
    } = input;
    const configValues: UploadConfigFields<TResult> = {
        enabled: enabled,
        concurrency: concurrency,
        onChange: onChange,
        onError: onError,
    };
    let transport: UploadOptions<TResult>["transport"] | undefined = options.transport;
    let destroyed = false;
    const cleanups: Array<() => void> = [];

    validateConfig();

    function validateConfig(update?: ConfigUpdate<keyof UploadConfigFields<TResult>>): boolean {
        if (destroyed) return false;

        const values = update?.values ?? configValues;

        if (typeof values.enabled !== "boolean") {
            throw new TypeError("queue.enabled must be a boolean.");
        }

        if (typeof values.concurrency !== "number" || !Number.isSafeInteger(values.concurrency) || values.concurrency <= 0) {
            throw new TypeError("queue.concurrency must be a positive safe integer.");
        }

        if (values.onChange !== undefined && typeof values.onChange !== "function") {
            throw new TypeError("events.onChange must be a function when provided.");
        }

        if (values.onError !== undefined && typeof values.onError !== "function") {
            throw new TypeError("events.onError must be a function when provided.");
        }

        return true;
    }
    // endregion

    // region --- State ------------------------------------------------------------------------------------------------
    const items = new Map<string, UploadItem<TResult>>();
    let itemSnapshot: readonly UploadItem<TResult>[] | null = null;
    let stateSnapshot: UploadState<TResult> | null = null;
    let lastNotifiedState: UploadState<TResult> | null = null;
    const notifier = createNotifier(getState);

    function getState(): UploadState<TResult> {
        const config = configuration.getSnapshot();

        itemSnapshot ??= Object.freeze([...items.values()]);

        if (!stateSnapshot || stateSnapshot.config !== config || stateSnapshot.items !== itemSnapshot
            || stateSnapshot.activeCount !== active.size || stateSnapshot.destroyed !== destroyed) {
            stateSnapshot = Object.freeze({
                config: config,
                items: itemSnapshot,
                activeCount: active.size,
                destroyed: destroyed,
            });
        }

        return stateSnapshot;
    }

    function subscribe(listener: (state: UploadState<TResult>) => void): () => void {
        return notifier.subscribe(listener);
    }

    function setItem(item: UploadItem<TResult>): void {
        items.set(item.id, Object.freeze(item));

        itemSnapshot = null;
    }

    function notify(): void {
        if (destroyed || configuration.isApplying()) return;

        configuration.sync();

        if (destroyed) return;

        const state = getState();

        if (state !== lastNotifiedState) {
            lastNotifiedState = state;

            notifier.notify();
        }

        schedule();
    }
    // endregion

    // region --- Reactive Configuration -------------------------------------------------------------------------------
    const configuration = createEngineConfig<UploadConfigFields<TResult>, UploadReactiveConfig<TResult>>({
        layout: configurationLayout,
        values: configValues,
        validate: validateConfig,

        canApply: function () { return !destroyed; },

        notify: notify,

        reportFailure: function (_update, cause) {
            if (!destroyed) {
                reportError("config-update-failed", "An upload setting could not be updated.", Object.freeze({
                    cause: cause,
                }));
            }
        },

        cleanups: cleanups,
    });
    // endregion

    // region --- Errors -----------------------------------------------------------------------------------------------
    const reportError = createErrorReporter<UploadErrorMetadata>(function (error) {
        if (!destroyed) configValues.onError?.(error);
    });

    function createFailure(attempt: UploadAttempt, cause: unknown): UploadError {
        return Object.freeze({
            id: "upload-failed",
            message: cause instanceof Error && cause.message ? cause.message : "The upload failed.",
            metadata: Object.freeze({
                itemId: attempt.id,
                attempt: attempt.number,
                cause: cause,
            }),
        });
    }
    // endregion

    // region --- Queue ------------------------------------------------------------------------------------------------
    const pending = new Set<string>();
    const active = new Map<string, UploadAttempt>();
    let nextId = 0;
    let scheduling = false;

    function addFiles(files: File | FileList | readonly File[]): string[] {
        if (destroyed) return [];

        let candidates: File[];

        if (typeof File !== "undefined" && files instanceof File) {
            candidates = [files];
        } else if (Array.isArray(files) || (typeof FileList !== "undefined" && files instanceof FileList)) {
            candidates = Array.from(files as FileList | readonly File[]);
        } else {
            throw new TypeError("addFiles requires a File, FileList, or array of Files.");
        }

        if (candidates.some(function (file) { return typeof File === "undefined" || !(file instanceof File); })) {
            throw new TypeError("Every upload item must be a File.");
        }

        const ids = candidates.map(function (file) {
            const id = `upload-${++nextId}`;

            setItem({
                id: id,
                file: file,
                attempt: 0,
                status: "queued",
                progress: emptyProgress(),
            });
            pending.add(id);

            return id;
        });

        if (ids.length) notify();

        return ids;
    }

    function start(): void {
        if (!destroyed) {
            configuration.config.queue.enabled = true;
        }
    }

    function schedule(): void {
        if (scheduling || destroyed || configuration.isApplying()) {
            return;
        }

        scheduling = true;

        try {
            while (!destroyed && configValues.enabled && active.size < configValues.concurrency) {

                // A retried item can still be waiting for its cancelled attempt to settle.
                let id: string | undefined;

                for (const candidate of pending) {
                    if (!active.has(candidate)) {
                        id = candidate;
                        break;
                    }
                }

                if (id === undefined) break;

                beginAttempt(id);
            }
        } finally {
            scheduling = false;
        }
    }

    function cancel(id: string): boolean {
        if (destroyed) return false;

        const item = items.get(id);

        if (!item || (item.status !== "queued" && item.status !== "uploading")) {
            return false;
        }

        pending.delete(id);
        setItem({
            id: item.id,
            file: item.file,
            attempt: item.attempt,
            progress: item.progress,
            status: "cancelled",
        });
        active
            .get(id)?.controller
            .abort();
        notify();

        return true;
    }

    function retry(id: string): boolean {
        if (destroyed) return false;

        const item = items.get(id);

        if (!item || (item.status !== "failed" && item.status !== "cancelled")) {
            return false;
        }

        setItem({
            id: id,
            file: item.file,
            attempt: item.attempt,
            status: "queued",
            progress: emptyProgress(),
        });
        pending.add(id);
        notify();

        return true;
    }

    function remove(id: string): boolean {
        if (destroyed || !items.delete(id)) return false;

        itemSnapshot = null;

        pending.delete(id);
        active
            .get(id)?.controller
            .abort();
        notify();

        return true;
    }

    function clear(): void {
        if (destroyed || !items.size) return;

        const attempts = [...active.values()];

        items.clear();
        pending.clear();

        itemSnapshot = null;

        // Invalidate the collection before abort listeners can call back into the engine.
        for (const attempt of attempts) attempt.controller.abort();

        notify();
    }
    // endregion

    // region --- Attempts ---------------------------------------------------------------------------------------------
    function beginAttempt(id: string): void {
        const item = items.get(id)!;
        const attempt: UploadAttempt = {
            id: id,
            number: item.attempt + 1,
            controller: new AbortController(),
        };

        pending.delete(id);
        active.set(id, attempt);
        setItem({
            id: item.id,
            file: item.file,
            progress: item.progress,
            status: "uploading",
            attempt: attempt.number,
        });

        let completion: Promise<TResult>;

        try {

            // Reserve the slot and publish state before transport code can report progress or cancel.
            completion = Promise.resolve(transport!(item.file, Object.freeze({
                id: id,
                attempt: attempt.number,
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

        const current = isCurrentAttempt(attempt);

        active.delete(attempt.id);

        if (current) {
            const item = items.get(attempt.id)!;

            if (outcome.status === "succeeded") {
                setItem({
                    id: item.id,
                    file: item.file,
                    attempt: item.attempt,
                    status: "succeeded",
                    result: outcome.result,
                    progress: Object.freeze({
                        loaded: item.progress.loaded,
                        total: item.progress.total,
                        ratio: 1,
                    }),
                });
            } else {
                const error = createFailure(attempt, outcome.cause);

                setItem({
                    id: item.id,
                    file: item.file,
                    attempt: item.attempt,
                    progress: item.progress,
                    status: "failed",
                    error: error,
                });
                reportError(error.id, error.message, error.metadata);
            }
        }

        notify();
    }
    // endregion

    // region --- Progress ---------------------------------------------------------------------------------------------
    function emptyProgress(): UploadProgress {
        return Object.freeze({
            loaded: 0,
            total: null,
            ratio: null,
        });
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

        setItem({
            id: item.id,
            file: item.file,
            attempt: item.attempt,
            status: "uploading",
            progress: Object.freeze({
                loaded: loaded,
                total: total,
                ratio: total === null ? null : loaded / total,
            }),
        });
        notify();
    }
    // endregion

    // region --- Destruction ------------------------------------------------------------------------------------------
    function destroy(): void {
        if (destroyed) return;

        destroyed = true;

        notifier.destroy();

        const attempts = [...active.values()];

        active.clear();
        pending.clear();
        items.clear();

        itemSnapshot = null;
        stateSnapshot = null;
        lastNotifiedState = null;
        transport = undefined;
        configValues.onChange = undefined;
        configValues.onError = undefined;

        for (const cleanup of cleanups) cleanup();

        cleanups.length = 0;
        for (const attempt of attempts) attempt.controller.abort();
    }
    // endregion

    lastNotifiedState = getState();

    notifier.subscribe(function (state) { configValues.onChange?.(state); });

    return {
        config: configuration.config,
        getState: getState,
        subscribe: subscribe,
        addFiles: addFiles,
        start: start,
        cancel: cancel,
        retry: retry,
        remove: remove,
        clear: clear,
        destroy: destroy,
    };
}

const configurationLayout = {
    enabled: {
        path: ["queue", "enabled"],
    },
    concurrency: {
        path: ["queue", "concurrency"],
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;
