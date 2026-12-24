import { computed, getCurrentScope, onScopeDispose, shallowReadonly, shallowRef, toValue, watch } from "vue";
import type { MaybeRefOrGetter } from "vue";
import { createUpload } from "#headless/upload/index.js";
import type { UploadConfig, UploadEngine, UploadState, UploadTransport } from "#headless/upload/index.js";
import { captureUploadConfig } from "#headless/upload/configuration.js";

export interface UseUploadOptions<TResult = unknown> {
    transport: UploadTransport<TResult>
    config: MaybeRefOrGetter<UploadConfig<TResult>>
}

/** Keep one upload engine for the current Vue scope; configuration changes preserve its queue. */
function createUploadAdapter<TResult = unknown>(options: UseUploadOptions<TResult>) {
    if (!getCurrentScope()) {
        throw new TypeError(`useUpload requires an active Vue scope.`);
    }

    const config = computed(function () { return captureUploadConfig(toValue(options.config)); });
    const instance = createUpload<TResult>({
        transport: options.transport,
        config: config.value,
    });
    const engine = shallowRef<UploadEngine<TResult> | null>(instance);
    const state = shallowRef<UploadState<TResult> | null>(instance.getState());
    const unsubscribe = instance.subscribe(function (value) { state.value = value; });
    const destroyEngine = instance.destroy;
    let disposed = false;

    // This scope owns the instance, including destruction requested through the exposed engine.
    instance.destroy = removeInstance;

    const stopWatching = watch(
        config,
        function (value, previous) {
            if (disposed) return;

            const events = getChanges(value.events, previous.events);
            const queue = getChanges(value.queue, previous.queue);
            const files = getChanges(value.files, previous.files);

            // Validate against live settings too: direct writes may differ from the previous source.
            captureUploadConfig({
                events: Object.assign({}, instance.config.events, events),
                queue: Object.assign({}, instance.config.queue, queue),
                files: Object.assign({}, instance.config.files, files),
            });

            if (events) instance.config.events = events;

            // Disable first so callbacks from a filter change cannot enqueue work under old settings.
            if (!disposed && config.value === value && queue?.enabled === false) {
                instance.config.queue = queue;
            }

            if (!disposed && config.value === value && files) {
                instance.config.files = files;
            }

            if (!disposed && config.value === value && queue && queue.enabled !== false) {
                instance.config.queue = queue;
            }
        },
        {
            flush: "sync",
        },
    );

    onScopeDispose(removeInstance);

    function removeInstance(): void {
        if (disposed) return;

        disposed = true;

        stopWatching();
        unsubscribe();
        destroyEngine();

        engine.value = null;
        state.value = null;
    }

    return {
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
    };
}

/** Omitted and unchanged source fields leave direct engine writes intact. */
function getChanges<T extends object>(value: T | undefined, previous: T | undefined): Partial<T> | undefined {
    if (!value) return undefined;

    const changes: Partial<T> = {};

    for (const key of Object.keys(value) as Array<keyof T>) {
        const next = value[key];
        const before = previous?.[key];
        const same = Array.isArray(next) && Array.isArray(before)
            ? next.length === before.length && next.every(function (entry, index) { return Object.is(entry, before[index]); })
            : Object.is(next, before);

        if (!previous || !Object.hasOwn(previous, key) || !same) {
            changes[key] = value[key];
        }
    }

    return Object.keys(changes).length ? changes : undefined;
}

export { createUploadAdapter as useUpload };
