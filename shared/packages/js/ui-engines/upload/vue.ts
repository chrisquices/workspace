import { getCurrentScope, onScopeDispose, shallowReadonly, shallowRef, toValue, watch } from "vue";
import type { MaybeRefOrGetter } from "vue";
import { createUpload } from "workspace-packages/ui-engines/upload";
import type { UploadConfig, UploadEngine, UploadState, UploadTransport } from "workspace-packages/ui-engines/upload";

export interface UseUploadOptions<TResult = unknown> {
    transport: UploadTransport<TResult>
    config: MaybeRefOrGetter<UploadConfig<TResult>>
}

/** Keep one upload engine for the current Vue scope; configuration changes preserve its queue. */
export function useUpload<TResult = unknown>(options: UseUploadOptions<TResult>) {
    if (!getCurrentScope()) {
        throw new TypeError("useUpload requires an active Vue scope.");
    }

    const instance = createUpload<TResult>({
        transport: options.transport,
        config: toValue(options.config),
    });
    const engine = shallowRef<UploadEngine<TResult> | null>(instance);
    const state = shallowRef<UploadState<TResult> | null>(instance.getState());
    const unsubscribe = instance.subscribe(function (value) { state.value = value; });
    const stopWatching = watch(
        function () { return toValue(options.config); },
        function (value) {
            Object.assign(instance.config, value);
        },
        {
            deep: true,
            flush: "sync",
        },
    );

    onScopeDispose(function () {
        stopWatching();
        unsubscribe();
        instance.destroy();

        engine.value = null;
        state.value = null;
    });

    return {
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
    };
}
