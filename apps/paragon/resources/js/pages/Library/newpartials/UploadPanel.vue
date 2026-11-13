<script setup lang="ts">
import { router } from "@inertiajs/vue3";
import { ChevronDown, CloudUpload, File, Folder, FolderUp, RotateCcw, Upload, X } from "@lucide/vue";
import { computed, onMounted, reactive, shallowRef } from "vue";
import { toast } from "vue-sonner";
import { useDropzone } from "workspace-packages/ui-engines/dropzone/vue";
import type { DropzoneError, DropzoneState } from "workspace-packages/ui-engines/dropzone";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import type { UploadContext, UploadEntry, UploadError } from "workspace-packages/ui-engines/upload";
import { Button } from "workspace-packages/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { Progress } from "workspace-packages/ui/progress";
import { ScrollArea } from "workspace-packages/ui/scroll-area";
import { store } from "@/actions/App/Http/Controllers/UploadController";
import { useUploadConstraints } from "@/lib/upload";
import type { LibraryFolder } from "@/types/library";
import type { LibraryUploadTarget } from "@/types/upload";

const props = defineProps<{
    selectedFolder: LibraryFolder[];
    disabled: boolean;
}>();

// region --- Library Uploads ------------------------------------------------------------------------------------------
const dropTarget = shallowRef<HTMLElement | null>(null);
const destinationUid = computed(function () {
    const uid = props.selectedFolder.at(-1)?.uid ?? null;

    return uid === "/" ? null : uid;
});

const uploads = reactive({
    constraints: useUploadConstraints(),
    targets: new Map<string, LibraryUploadTarget>(),
    parentUid: null as string | null,
    folderName: "Library",
    expanded: true,
    labels: {
        queued: "Queued",
        uploading: "Uploading",
        succeeded: "Completed",
        failed: "Failed",
        cancelled: "Cancelled",
        blocked: "Waiting for folder retry",
    },

    canAdd: computed(function (): boolean {
        return !props.disabled && (!uploadEngine.state.value?.items.length || uploads.parentUid === destinationUid.value);
    }),

    isBusy: computed(function (): boolean {
        return Boolean(uploadEngine.state.value?.activeCount || uploadEngine.state.value?.items.some(function (item) {
            return item.status === "queued" || item.status === "uploading";
        }));
    }),

    add(state: DropzoneState): void {
        if (!state.files.length && !state.folderPaths?.length) return;

        const engine = uploadEngine.engine.value;
        const intake = dropzone.engine.value;

        if (!engine || !intake || !uploads.canAdd) return;

        const entries: UploadEntry[] = [];

        for (const path of state.folderPaths ?? []) {
            entries.push({kind: "directory", path: path.join("/")});
        }

        for (const entry of state.files) {
            entries.push({
                kind: "file",
                path: [...intake.getFolderPath(entry.file), entry.file.name].join("/"),
                file: entry.file,
            });
        }

        if (!engine.getState().items.length) {
            uploads.parentUid = destinationUid.value;
            uploads.folderName = props.selectedFolder.at(-1)?.name ?? "Library";
        }

        // Intake can start requests synchronously. Assign destinations and retry IDs first.
        engine.config.queue.enabled = false;

        try {
            engine.addEntries(entries);

            for (const item of engine.getState().items) {
                if (uploads.targets.has(item.id)) continue;

                uploads.targets.set(item.id, {
                    clientId: crypto.randomUUID().replaceAll("-", ""),
                    parentUid: uploads.parentUid,
                });
            }

            uploads.expanded = true;
        } finally {
            intake.clearFiles();
            engine.start();
        }
    },

    clear(): void {
        if (uploads.isBusy) return;

        uploadEngine.engine.value?.clear();
        uploads.targets.clear();
    },

    transport(entry: UploadEntry, context: UploadContext<void>): Promise<void> {
        const target = uploads.targets.get(context.id);

        if (!target) throw new Error("The upload destination is missing.");

        context.signal.throwIfAborted();

        const path = entry.path.split("/");
        const file = entry.kind === "file" ? entry.file : null;
        const folderPath = entry.kind === "directory" ? path : path.slice(0, -1);

        return new Promise<void>(function (resolve, reject) {
            let succeeded = false;
            let failure: Error | null = null;
            let cleanup = function (): void {};

            try {
                router.post(store.url(), {
                    file: file,
                    clientId: target.clientId,
                    parentUid: target.parentUid,
                    folderPath: folderPath,
                }, {
                    async: true,
                    forceFormData: true,
                    invalidateCacheTags: ["library"],
                    only: ["items", "folders"],
                    showProgress: false,
                    preserveScroll: true,
                    preserveState: true,

                    onCancelToken: function (token) {
                        const abort = function (): void {
                            token.cancel();
                        };

                        context.signal.addEventListener("abort", abort, {once: true});
                        cleanup = function (): void {
                            context.signal.removeEventListener("abort", abort);
                        };

                        if (context.signal.aborted) abort();
                    },

                    onProgress: function (progress) {
                        if (progress) context.reportProgress({loaded: progress.loaded, total: progress.total});
                    },

                    onSuccess: function () {
                        succeeded = true;
                    },

                    onError: function (errors) {
                        failure = new Error(Object.values(errors)[0] ?? "The upload failed.");
                    },

                    onHttpException: function () {
                        failure = new Error("Upload failed. Please try again.");

                        return false;
                    },

                    onNetworkError: function () {
                        failure = new Error("Connection lost. Please try again.");

                        return false;
                    },

                    onCancel: function () {
                        failure = new DOMException("Upload cancelled.", "AbortError");
                    },

                    onFinish: function () {
                        cleanup();

                        if (context.signal.aborted) {
                            reject(new DOMException("Upload cancelled.", "AbortError"));
                        } else if (failure || !succeeded) {
                            reject(failure ?? new Error("The upload did not complete."));
                        } else {
                            resolve();
                        }
                    },
                });
            } catch (error) {
                cleanup();
                reject(error);
            }
        });
    },
});

const uploadEngine = useUpload<void>({
    transport: uploads.transport,
    config: reactive({
        queue: {concurrency: 1},
        files: computed(function () {
            return {
                accept: uploads.constraints.accept,
                maxSize: uploads.constraints.limits.maxSize,
            };
        }),
        events: {
            onError: function (error: UploadError) {
                toast.error(error.message);
            },
        },
    }),
});

const dropzone = useDropzone({
    element: dropTarget,
    config: reactive({
        enabled: computed(function () { return uploads.canAdd; }),
        files: computed(function () { return uploads.constraints; }),
        picker: {openOnClick: {enabled: false}},
        events: {
            onChange: uploads.add,
            onError: function (error: DropzoneError) {
                toast.error(error.message);
            },
        },
    }),
});

onMounted(function () {
    dropTarget.value = document.body;
});

defineExpose({
    pickFiles: dropzone.openFilePicker,
    canPickFiles: computed(function () {
        return uploads.canAdd && Boolean(dropzone.engine.value);
    }),
});
// endregion
</script>

<template>
    <div class="space-y-2 px-4 pb-3">
        <!-- Upload files -->
        <Button type="button" variant="secondary" size="sm" class="w-full justify-start" :disabled="!uploads.canAdd || !dropzone.engine.value" @click="dropzone.openFilePicker()">
            <Upload />
            <span>Upload files</span>
        </Button>

        <!-- Upload folder -->
        <Button type="button" variant="ghost" size="sm" class="w-full justify-start" :disabled="!uploads.canAdd || !dropzone.engine.value" @click="dropzone.openFolderPicker()">
            <FolderUp />
            <span>Upload folder</span>
        </Button>

        <p v-if="!props.disabled && !uploads.canAdd" class="text-xs text-foreground-muted">Clear the upload list before uploading to another folder.</p>

        <Teleport to="body">
            <!-- Drop files -->
            <div v-if="dropzone.state.value?.draggingOver && uploads.canAdd" class="pointer-events-none fixed inset-0 z-overlay flex items-center justify-center border-2 border-dashed border-primary bg-background/90" role="status">
                <div class="flex flex-col items-center gap-3">
                    <CloudUpload class="size-10" />
                    <p>Drop files or folders to upload</p>
                </div>
            </div>

            <!-- Uploads -->
            <Card v-if="uploadEngine.state.value?.items.length" class="fixed inset-x-4 bottom-4 z-overlay gap-0 overflow-hidden bg-popover py-0 shadow-xl sm:left-auto sm:w-96" role="region" aria-label="Uploads">
                <Collapsible v-model:open="uploads.expanded">
                    <CardHeader class="flex flex-row items-center gap-2 p-3">
                        <CardTitle class="sr-only">Uploads</CardTitle>
                        <CollapsibleTrigger as-child>
                            <!-- Toggle uploads -->
                            <Button type="button" variant="ghost" size="sm" class="min-w-0 flex-1 justify-start">
                                <ChevronDown :class="{'rotate-180': uploads.expanded}" />
                                <span class="sr-only">Toggle uploads</span>
                                <span class="truncate">Uploads to {{ uploads.folderName }} ({{ uploadEngine.state.value.items.length }})</span>
                            </Button>
                        </CollapsibleTrigger>

                        <!-- Clear uploads -->
                        <Button type="button" variant="ghost" size="icon-sm" :disabled="uploads.isBusy" @click="uploads.clear()">
                            <X />
                            <span class="sr-only">Clear uploads</span>
                        </Button>
                    </CardHeader>

                    <CollapsibleContent>
                        <CardContent class="p-0">
                            <ScrollArea class="h-72">
                                <ul class="divide-y divide-border">
                                    <li v-for="item in uploadEngine.state.value.items" :key="item.id" class="flex items-start gap-3 p-3">
                                        <Folder v-if="item.entry.kind === 'directory'" class="mt-1 size-4 shrink-0" />
                                        <File v-else class="mt-1 size-4 shrink-0" />
                                        <div class="min-w-0 flex-1 space-y-1">
                                            <p class="truncate text-sm" :title="item.entry.path">{{ item.entry.path }}</p>
                                            <p class="text-xs text-foreground-muted" role="status">{{ uploads.labels[item.status] }}</p>
                                            <Progress v-if="item.status === 'uploading'" :model-value="item.progress.ratio === null ? null : item.progress.ratio * 100" :aria-label="item.entry.path" />
                                            <p v-if="item.status === 'failed'" class="text-xs text-destructive">{{ item.error.message }}</p>
                                        </div>

                                        <!-- Retry upload -->
                                        <Button v-if="item.status === 'failed' || item.status === 'cancelled'" type="button" variant="ghost" size="icon-sm" @click="uploadEngine.engine.value?.retry(item.id)">
                                            <RotateCcw />
                                            <span class="sr-only">Retry upload</span>
                                        </Button>

                                        <!-- Cancel upload -->
                                        <Button v-if="item.status === 'queued' || item.status === 'uploading' || item.status === 'blocked'" type="button" variant="ghost" size="icon-sm" @click="uploadEngine.engine.value?.cancel(item.id)">
                                            <X />
                                            <span class="sr-only">Cancel upload</span>
                                        </Button>

                                        <!-- Remove upload -->
                                        <Button v-else type="button" variant="ghost" size="icon-sm" @click="uploadEngine.engine.value?.remove(item.id)">
                                            <X />
                                            <span class="sr-only">Remove upload</span>
                                        </Button>
                                    </li>
                                </ul>
                            </ScrollArea>
                        </CardContent>
                    </CollapsibleContent>
                </Collapsible>
            </Card>
        </Teleport>
    </div>
</template>
