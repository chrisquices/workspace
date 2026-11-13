import {computed, shallowReadonly, shallowRef, toValue, watch} from 'vue';
import type {MaybeRefOrGetter} from 'vue';
import {createDropzone} from 'workspace-packages/ui-engines/dropzone';
import type {DropzoneConfig, DropzoneEngine, DropzoneError, DropzoneState} from 'workspace-packages/ui-engines/dropzone';

export interface UseDropzoneOptions {
    element: MaybeRefOrGetter<HTMLElement | null | undefined>;
    config: MaybeRefOrGetter<DropzoneConfig>;
    onFilesAdded?: (files: File[], folderPaths: string[][]) => void;
}

/** Bind file intake to a Vue-owned element without prescribing UI or upload behavior. */
export function useDropzone(options: UseDropzoneOptions) {
    const engine = shallowRef<DropzoneEngine | null>(null);
    const state = shallowRef<DropzoneState | null>(null);
    const error = shallowRef<DropzoneError | null>(null);
    const config = computed(function (): DropzoneConfig {
        const value = toValue(options.config);

        return {
            ...value,
            files: value.files && {
                ...value.files,
                accept: value.files.accept?.slice(),
                exclude: value.files.exclude?.slice(),
                limits: value.files.limits && {...value.files.limits},
                multiple: value.files.multiple && {...value.files.multiple},
                dedupe: value.files.dedupe && {...value.files.dedupe},
            },
            picker: value.picker && {...value.picker, openOnClick: value.picker.openOnClick && {...value.picker.openOnClick}},
            previews: value.previews && {...value.previews, video: value.previews.video && {...value.previews.video}},
            thumbnails: value.thumbnails && {
                ...value.thumbnails,
                image: value.thumbnails.image && {...value.thumbnails.image},
                video: value.thumbnails.video && {...value.thumbnails.video},
                audio: value.thumbnails.audio && {...value.thumbnails.audio},
            },
            events: value.events && {...value.events},
        };
    });

    watch(function () {return toValue(options.element);}, function (root, _, onCleanup) {
        if (!root) return;

        let active = true;
        let instance: DropzoneEngine | null = null;
        onCleanup(function () {
            active = false;
            instance?.destroy();
            engine.value = null;
            state.value = null;
            error.value = null;
        });

        instance = createDropzone({
            element: root,
            config: {
                ...config.value,
                events: {
                    onChange: function (value) {
                        if (!active) return;

                        const previous = state.value;
                        // Record the snapshot before callbacks: a consumer may immediately clear the engine.
                        state.value = value;

                        const callback = config.value.events?.onChange;
                        callback?.(value);

                        if (active && options.onFilesAdded) {
                            const files = addedEntries(value.files, previous?.files ?? [], function (entry) {return entry.file;});
                            const folders = addedEntries(value.folderPaths ?? [], previous?.folderPaths ?? [], function (path) {return JSON.stringify(path);});

                            if (files.length || folders.length) {
                                const onFilesAdded = options.onFilesAdded;
                                onFilesAdded(files.map(function (entry) {return entry.file;}), folders);
                            }
                        }
                    },
                    onError: function (failure) {
                        if (!active) return;
                        error.value = failure;
                        const callback = config.value.events?.onError;
                        callback?.(failure);
                    },
                },
            },
        });

        if (!active) {
            instance.destroy();
            return;
        }
        engine.value = instance;
        state.value = instance.getState();
    }, {immediate: true, flush: 'post'});

    watch(config, function (value) {
        const instance = engine.value;
        if (!instance) return;

        Object.assign(instance.config, {
            ...value,
            events: {
                onChange: instance.config.events.onChange,
                onError: instance.config.events.onError,
            },
        });
    }, {flush: 'post'});

    function openFilePicker(): void {
        error.value = null;
        engine.value?.openFilePicker();
    }

    function openFolderPicker(): void {
        error.value = null;
        engine.value?.openFolderPicker();
    }

    return {
        engine: shallowReadonly(engine),
        state: shallowReadonly(state),
        error: shallowReadonly(error),
        openFilePicker: openFilePicker,
        openFolderPicker: openFolderPicker,
    };
}

/** Compare occurrences as well as identity, including when deduplication is disabled. */
function addedEntries<T>(current: T[], previous: T[], getKey: (entry: T) => unknown): T[] {
    const counts = new Map<unknown, number>();
    for (const entry of previous) {
        const key = getKey(entry);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return current.filter(function (entry) {
        const key = getKey(entry);
        const count = counts.get(key) ?? 0;
        if (!count) return true;
        counts.set(key, count - 1);
        return false;
    });
}
