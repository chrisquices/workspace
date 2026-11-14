<script setup lang="ts">
import { router, usePage } from "@inertiajs/vue3";
import { Check, ChevronDown, CloudUpload, RotateCcw, X } from "@lucide/vue";
import { computed, onMounted, reactive, shallowRef, toRef } from "vue";
import { toast } from "vue-sonner";
import { useDropzone } from "workspace-packages/ui-engines/dropzone/vue";
import type { DropzoneError, DropzoneState } from "workspace-packages/ui-engines/dropzone";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import type { UploadContext, UploadEntry, UploadError } from "workspace-packages/ui-engines/upload";
import { Button } from "workspace-packages/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { ScrollArea } from "workspace-packages/ui/scroll-area";
import { Spinner } from "workspace-packages/ui/spinner";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { store } from "@/actions/App/Http/Controllers/UploadController";
import { useUploadConstraints } from "@/lib/upload";
import { mediaIcons } from "@/lib/media";
import type { LibraryFolder } from "@/types/library";
import type { LibraryUploadTarget } from "@/types/upload";

const props = defineProps<{
    selectedFolder: LibraryFolder[];
    disabled: boolean;
}>();

const page = usePage<{config: {supportedFileFormats: Record<string, string[]>}}>();

const dropTarget = shallowRef<HTMLElement | null>(null);
const destinationUid = computed(function () {
    const uid = props.selectedFolder.at(-1)?.uid ?? null;

    return uid === "/" ? null : uid;
});

const uploads = reactive({
    constraints: useUploadConstraints(),
    targets: new Map<string, LibraryUploadTarget>(),
    parentUid: null as string | null,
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

    failedCount: computed(function (): number {
        return uploadEngine.state.value?.items.filter(function (item) { return item.status === "failed"; }).length ?? 0;
    }),

    summary: computed(function (): string {
        const items = uploadEngine.state.value?.items ?? [];
        const completed = items.filter(function (item) { return item.status === "succeeded"; }).length;

        if (uploads.isBusy) return `Uploading ${completed}/${items.length}`;
        if (uploads.failedCount) return `${uploads.failedCount} Failed Upload${uploads.failedCount === 1 ? "" : "s"}`;
        return "Upload Complete";
    }),

    icon(entry: UploadEntry) {
        if (entry.kind === "directory") return mediaIcons.folder;

        const name = entry.file.name.toLowerCase();
        const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";

        for (const type of ["image", "audio", "video"] as const) {
            if (page.props.config.supportedFileFormats[type]?.includes(extension)) return mediaIcons[type];
        }

        return mediaIcons.file;
    },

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
        }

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
    pickFolder: dropzone.openFolderPicker,
    canAdd: toRef(uploads, "canAdd"),
    canPickFiles: computed(function () {
        return uploads.canAdd && Boolean(dropzone.engine.value);
    }),
});
</script>

<template>
    <Teleport v-if="dropTarget" to="body">
        <div v-if="dropzone.state.value?.draggingOver && uploads.canAdd" class="pointer-events-none fixed inset-0 z-overlay flex items-center justify-center border-2 border-dashed border-primary bg-background/90" role="status">
            <div class="flex flex-col items-center gap-3">
                <CloudUpload class="size-10" />
                <p>Drop files or folders to upload</p>
            </div>
        </div>

        <Card v-if="uploadEngine.state.value?.items.length" class="fixed inset-x-2 bottom-2 z-overlay gap-0 overflow-hidden bg-popover py-0 shadow-xl sm:left-auto sm:w-96" role="region" aria-label="Uploads">
            <Collapsible v-model:open="uploads.expanded">
                <CardHeader class="flex flex-row items-center gap-2 py-3! pl-4! pr-3!" :class="{'border-b border-border-faint': uploads.expanded}">
                    <CardTitle class="sr-only">Uploads</CardTitle>
                    <CollapsibleTrigger as-child>
                        <Button type="button" variant="link" size="sm" class="min-w-0 flex-1 justify-start px-0!">
                            <Spinner v-if="uploads.isBusy" class="size-4 shrink-0" />
                            <X v-else-if="uploads.failedCount" class="size-4 shrink-0 text-destructive" />
                            <Check v-else class="size-4 shrink-0 text-foreground" />
                            <span class="sr-only">Toggle uploads</span>
                            <span class="truncate pl-1.5 text-sm">{{ uploads.summary }}</span>
                        </Button>
                    </CollapsibleTrigger>

                    <Button type="button" variant="ghost" size="icon-sm" :disabled="uploads.isBusy" @click="uploads.clear()">
                        <X />
                        <span class="sr-only">Clear uploads</span>
                    </Button>
                </CardHeader>

                <CollapsibleContent>
                    <CardContent class="min-w-0 p-0">
                        <ScrollArea class="h-[min(18rem,50dvh)] min-w-0 w-full [&_[data-slot=scroll-area-viewport]>div]:w-full [&_[data-slot=scroll-area-viewport]>div]:min-w-0!">
                            <ul class="w-full min-w-0 divide-y divide-border-faint">
                                <li v-for="item in uploadEngine.state.value.items" :key="item.id"
                                    class="relative isolate flex items-center gap-3 overflow-hidden pl-4 pr-3 py-2 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:-z-10 before:w-(--upload-progress) before:bg-accent/10 after:pointer-events-none after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-(--upload-progress) after:bg-accent"
                                    :style="{'--upload-progress': `${item.status === 'uploading' && item.progress.ratio !== null ? item.progress.ratio * 100 : 0}%`}">
                                    <component :is="uploads.icon(item.entry)" class="size-4 shrink-0" />
                                    <div class="min-w-0 flex-1 space-y-1">
                                        <TruncateMiddle as="p" class="w-full text-sm" :title="item.entry.path">{{ item.entry.path }}</TruncateMiddle>
                                        <p class="text-xs text-foreground-muted" role="status">{{ uploads.labels[item.status] }}<template v-if="item.status === 'uploading' && item.progress.ratio !== null"> · {{ Math.round(item.progress.ratio * 100) }}%</template></p>
                                        <span v-if="item.status === 'uploading'" class="sr-only" role="progressbar" :aria-label="item.entry.path" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="item.progress.ratio === null ? undefined : Math.round(item.progress.ratio * 100)" />
                                        <p v-if="item.status === 'failed'" class="break-words text-xs text-destructive">{{ item.error.message }}</p>
                                    </div>

                                    <Button v-if="item.status === 'failed' || item.status === 'cancelled'" type="button" variant="ghost" size="icon-sm" @click="uploadEngine.engine.value?.retry(item.id)">
                                        <RotateCcw />
                                        <span class="sr-only">Retry upload</span>
                                    </Button>

                                    <Button v-if="item.status === 'queued' || item.status === 'uploading' || item.status === 'blocked'" type="button" variant="ghost" size="icon-sm" @click="uploadEngine.engine.value?.cancel(item.id)">
                                        <X />
                                        <span class="sr-only">Cancel upload</span>
                                    </Button>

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
</template>
