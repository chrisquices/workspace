<script setup lang="ts">
import { router, usePage } from "@inertiajs/vue3";
import { http, HttpResponseError, objectToFormData } from "@inertiajs/core";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Check, CircleAlert, Clock9, RotateCcw, X } from "@lucide/vue";
import { computed, onBeforeUnmount, reactive, shallowRef, useId, useTemplateRef, watch } from "vue";
import { toast } from "workspace-packages/ui/toast";
import { useDropzone } from "workspace-packages/ui-engines/dropzone/vue";
import type { DropzoneError, DropzoneState } from "workspace-packages/ui-engines/dropzone";
import { useUpload } from "workspace-packages/ui-engines/upload/vue";
import type { UploadContext, UploadEntry, UploadError } from "workspace-packages/ui-engines/upload";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { ScrollArea } from "workspace-packages/ui/scroll-area";
import { Spinner } from "workspace-packages/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { store } from "@/actions/App/Http/Controllers/UploadController";
import { useUploadConstraints } from "@/lib/upload";
import { mediaIcons } from "@/lib/media";
import AlertDialogUploadErrorDetails from "@/pages/Spaces/partials/AlertDialogUploadErrorDetails.vue";
import type { Space, SpaceCollection, SpaceItem } from "@/types/space";
import type { SpaceUploadIntake, SpaceUploadTarget, UploadValidationResponse } from "@/types/upload";

const props = defineProps<{
    dropTarget: HTMLElement | null
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    canUpload: boolean
}>();

const alertDialogUploadErrorDetails = useTemplateRef<InstanceType<typeof AlertDialogUploadErrorDetails>>("alertDialogUploadErrorDetails");
const uploads = reactive({
    page: usePage<{ config: { supportedFileFormats: Record<string, string[]> }, selectedSpace?: Space, items?: SpaceItem[] }>(),
    queueId: useId(),

    toggleExpanded(): void {
        uploads.expanded = !uploads.expanded;
    },

    collecting: false,
    intake: null as SpaceUploadIntake | null,
    constraints: useUploadConstraints(function (): string[] { return uploads.intake?.allowedExtensions ?? props.selectedSpace.allowedExtensions; }),
    targets: new Map<string, SpaceUploadTarget>(),
    expanded: true,
    refreshUrl: "",
    cancelRefresh: null as (() => void) | null,
    validationErrors: [] as DropzoneError[],
    validationErrorPending: false,
    validationDescription: "Files were not uploaded because of the following errors.",

    labels: {
        queued: "Queued",
        uploading: "Uploading",
        succeeded: "Completed",
        failed: "Failed",
        cancelled: "Cancelled",
        blocked: "Waiting for folder retry",
    },

    canDrop: computed(function (): boolean {
        return props.canUpload && props.selectedCollection !== null;
    }),

    isBusy: computed(function (): boolean {
        return Boolean(uploads.collecting || uploadQueue.bindings.state.value?.activeCount || uploadQueue.bindings.state.value?.items.some(function (item) {
            return item.status === "queued" || item.status === "uploading";
        }));
    }),

    failedCount: computed(function (): number {
        return uploadQueue.bindings.state.value?.items.filter(function (item) { return item.status === "failed"; }).length ?? 0;
    }),

    summary: computed(function (): string {
        if (uploads.isBusy) {
            return uploadQueue.bindings.state.value?.progress.remainingFormatted ?? "Processing";
        }

        if (uploads.failedCount) {
            return `${uploads.failedCount} Failed Upload${uploads.failedCount === 1 ? "" : "s"}`;
        }

        return "Upload Complete";
    }),

    statusIcon(status: keyof typeof uploads.labels) {
        switch (status) {
            case "uploading": return Spinner;
            case "succeeded": return Check;
            case "queued":
            case "blocked": return Clock9;
            case "failed": return CircleAlert;
            case "cancelled": return X;
        }
    },

    icon(entry: UploadEntry) {
        if (entry.kind === "directory") {
            return mediaIcons.folder;
        }

        const name = entry.file.name.toLowerCase();
        const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";

        for (const type of ["image", "audio", "video"] as const) {
            if (uploads.page.props.config.supportedFileFormats[type]?.includes(extension)) {
                return mediaIcons[type];
            }
        }

        return mediaIcons.file;
    },

    validationError(error: DropzoneError): void {
        uploads.validationErrors.push(error);

        if (uploads.validationErrorPending) return;

        uploads.validationErrorPending = true;

        queueMicrotask(function () {
            const errors = uploads.validationErrors.splice(0);

            uploads.validationErrorPending = false;
            const details = errors.map(function (failure) {
                if (["single-file", "max-files", "max-total-size"].includes(failure.id) || !failure.metadata?.files.length) {
                    return failure.message;
                }

                const names = failure.metadata.files.map(function (file) {
                    const path = uploadIntake.bindings.engine.value?.getFolderPath(file) ?? [];

                    return [...path, file.name].join("/");
                });

                return `${names.join(", ")}: ${failure.message}`;
            });

            if (details.length > 5) {
                alertDialogUploadErrorDetails.value?.show({
                    description: uploads.validationDescription,
                    errors: details,
                });

                return;
            }

            toast.error([uploads.validationDescription, ...details.map(function (detail) { return `• ${detail}`; })].join("\n"));
        });
    },

    folderAt(target?: Element): SpaceItem | undefined {
        const uid = target?.closest<HTMLElement>("[data-slot=grid] [data-space-folder]")?.dataset.spaceFolder;

        if (uid) {
            return uploads.page.props.items?.find(function (item) { return (item.uid === uid && item.type === "folder"); });
        }
    },

    add(state: DropzoneState): void {
        if (state.collecting && !uploads.collecting && uploads.canDrop && props.selectedCollection) {
            uploads.intake = {
                spaceUid: props.selectedSpace.uid,
                collectionUid: props.selectedCollection.uid,
                parentUid: uploads.folderAt(state.dropTarget)?.uid ?? props.selectedFolder?.uid ?? null,
                allowedExtensions: props.selectedSpace.allowedExtensions.slice(),
            };
        }

        uploads.collecting = state.collecting;
        if (!state.collecting) uploads.intake = null;

        if (!state.files.length && !state.folderPaths?.length) {
            return;
        }

        const target = uploads.intake;
        const engine = uploadQueue.bindings.engine.value;
        const intake = uploadIntake.bindings.engine.value;

        if (!target) {
            intake?.clearFiles();

            return;
        }

        if (!engine || !intake) return;

        const entries: UploadEntry[] = [];

        for (const path of state.folderPaths ?? []) {
            entries.push({
                kind: "directory",
                path: path.join("/"),
            });
        }

        for (const entry of state.files) {
            entries.push({
                kind: "file",
                path: [...intake.getFolderPath(entry.file), entry.file.name].join("/"),
                file: entry.file,
            });
        }

        if (!entries.length) {
            intake.clearFiles();

            return;
        }

        engine.config.queue.enabled = false;
        try {
            engine.addEntries(entries, JSON.stringify([target.spaceUid, target.collectionUid, target.parentUid]));

            for (const item of engine.getState().items) {
                if (uploads.targets.has(item.id)) continue;

                uploads.targets.set(item.id, {
                    clientId: crypto
                        .randomUUID()
                        .replaceAll("-", ""),
                    spaceUid: target.spaceUid,
                    collectionUid: target.collectionUid,
                    parentUid: target.parentUid,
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

        uploadQueue.bindings.engine.value?.clear();
        uploads.targets.clear();
    },

    async transport(entry: UploadEntry, context: UploadContext<void>): Promise<void> {
        const target = uploads.targets.get(context.id);

        if (!target) {
            throw new Error("The upload destination is missing.");
        }

        context.signal.throwIfAborted();

        const path = entry.path.split("/");
        const file = entry.kind === "file" ? entry.file : null;
        const folderPath = entry.kind === "directory" ? path : path.slice(0, -1);

        try {
            const response = await http
                .getClient()
                .request({
                    method: "post",
                    url: store.url(),
                    data: objectToFormData({
                        file: file,
                        clientId: target.clientId,
                        spaceUid: target.spaceUid,
                        collectionUid: target.collectionUid,
                        parentUid: target.parentUid,
                        folderPath: folderPath,
                    }),
                    headers: {
                        Accept: "application/json",
                    },
                    signal: context.signal,

                    onUploadProgress: function (progress) {
                        context.reportProgress({
                            loaded: progress.loaded,
                            total: progress.total,
                        });
                    },
                });

            if (!response.headers["content-type"]?.includes("application/json")) {
                throw new Error("The upload could not finish. Please sign in and try again.");
            }
        } catch (error) {
            if (context.signal.aborted) {
                throw new DOMException("Upload cancelled.", "AbortError");
            }

            if (error instanceof HttpResponseError && error.response.headers["content-type"]?.includes("application/json")) {
                const response = JSON.parse(error.response.data) as UploadValidationResponse;

                throw new Error(response.message ?? "The upload failed.");
            }

            throw error;
        }

        router.flushByCacheTags(["space"]);

        if (uploads.page.props.selectedSpace?.uid === target.spaceUid) {
            uploads.cancelRefresh?.();

            uploads.refreshUrl = uploads.page.url;

            router.reload({
                onCancelToken: function (token) {
                    uploads.cancelRefresh = token.cancel;
                },

                only: ["items", "selectedSpace", "selectedCollection"],
                showProgress: false,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        }
    },
});

const uploadStatusIcon = computed(function () {
    if (uploads.isBusy) return Spinner;

    return uploads.failedCount ? X : Check;
});
const uploadQueue = reactive({
    bindings: shallowRef(useUpload<void>({
        transport: uploads.transport,
        config: reactive({
            queue: {
                concurrency: 1,
            },

            get files() {
                return {
                    accept: uploads.constraints.accept,
                    maxSize: uploads.constraints.limits.maxSize,
                };
            },

            events: {
                onError: function (error: UploadError) {
                    toast.error(error.message);
                },
            },
        }),
    })),
});

const uploadIntake = reactive({
    bindings: shallowRef(useDropzone({
        element: function () { return (props.dropTarget); },

        config: reactive({
            get enabled() { return uploads.intake !== null || uploads.canDrop; },

            get files() { return uploads.constraints; },

            picker: {
                openOnClick: {
                    enabled: false,
                },
            },

            events: {
                onChange: uploads.add,

                onError: function (error: DropzoneError) {
                    uploads.validationError(error);
                },
            },
        }),
    })),
});

const hoveredFolder = computed(() => {
    const state = uploadIntake.bindings.state.value;

    if (state?.draggingOver && uploads.canDrop) {
        return uploads.folderAt(state.dropTarget);
    }
});

// region --- Upload Pickers -------------------------------------------------------------------------------------------
const canPick = computed(function () {
    return !uploads.collecting && uploads.canDrop && uploadIntake.bindings.engine.value !== null;
});

defineExpose({
    showAreaDropzone: computed(() => Boolean(uploads.canDrop && uploadIntake.bindings.state.value?.draggingOver && !hoveredFolder.value)),
    hoveredFolderUid: computed(() => hoveredFolder.value?.uid),
    canPick: canPick,

    openFilePicker(): void {
        if (canPick.value) {
            uploadIntake.bindings.openFilePicker();
        }
    },

    openFolderPicker(): void {
        if (canPick.value) {
            uploadIntake.bindings.openFolderPicker();
        }
    },
});

// endregion

watch(
    function () { return uploads.page.url; },
    function (url) {
        if (url !== uploads.refreshUrl) {
            uploads.cancelRefresh?.();
        }
    },
    {
        flush: "sync",
    },
);

onBeforeUnmount(function () {
    uploads.cancelRefresh?.();
});
</script>

<template>

    <!-- Uploads -->
    <Card v-show="uploadQueue.bindings.state.value?.items.length" class="w-96 max-w-full gap-0 overflow-hidden bg-popover py-0 shadow-xl" role="region" aria-label="Uploads">
        <CardHeader class="flex shrink-0 flex-row items-center gap-2 py-3! pl-4! pr-3! h-topbar-height-lg" :class="{'border-b border-border-faint': uploads.expanded}">
            <CardTitle class="sr-only">Uploads</CardTitle>
            <CardAction class="flex min-w-0 flex-1 items-center gap-2 self-center">

                <!-- Toggle uploads -->
                <Button type="button" variant="link" size="sm" class="min-w-0 flex-1 justify-start px-0!" :aria-controls="uploads.queueId" :aria-expanded="uploads.expanded" @click.exact="uploads.toggleExpanded">
                    <span class="sr-only">Toggle uploads</span>
                    <component :is="uploadStatusIcon" :class="{'text-destructive': !uploads.isBusy && uploads.failedCount, 'text-foreground': !uploads.isBusy && !uploads.failedCount}" />
                    <span class="flex flex-col gap-1 pl-1.5 text-sm text-left">
                        <span>{{ uploadQueue.bindings.state.value?.statusFormatted }}</span>
                        <span class="text-xs tabular-nums text-foreground-muted">
                            {{ uploadQueue.bindings.state.value?.progress.remainingFormatted ?? uploadQueue.bindings.state.value?.statusSummaryFormatted }}
                        </span>
                    </span>
                </Button>

                <!-- Clear uploads -->
                <Button type="button" variant="ghost" size="icon-sm" :disabled="uploads.isBusy" @click.exact="uploads.clear()">
                    <X />
                    <span class="sr-only">Clear uploads</span>
                </Button>
            </CardAction>
        </CardHeader>

        <CardContent class="min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] p-0">
            <div :id="uploads.queueId" class="grid min-h-0 transition-[grid-template-rows] duration-200 motion-reduce:transition-none" :class="uploads.expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'" :inert="!uploads.expanded">
                <div class="min-h-0 overflow-hidden">

                    <!-- Upload list -->
                    <ScrollArea class="h-[min(18rem,50dvh)] max-h-full min-w-0 w-full [&_[data-slot=scroll-area-viewport]>div]:w-full [&_[data-slot=scroll-area-viewport]>div]:min-w-0!">
                        <ul class="w-full min-w-0 divide-y divide-border-faint">
                            <li v-for="item in uploadQueue.bindings.state.value?.items" :key="item.id"
                                class="relative isolate flex items-center gap-3 overflow-hidden h-topbar-height pl-4 pr-3 py-2 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:-z-10 before:w-(--upload-progress) before:bg-accent/10 after:pointer-events-none after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-(--upload-progress) after:bg-accent"
                                :class="{ 'bg-destructive/10': item.status === 'failed' }"
                                :style="{'--upload-progress': `${item.status === 'uploading' && item.progress.ratio !== null ? item.progress.ratio * 100 : 0}%`}">
                                <component :is="uploads.icon(item.entry)" />
                                <div class="min-w-0 flex-1">

                                    <!-- Upload error -->
                                    <Tooltip v-if="item.status === 'failed'">
                                        <TooltipTrigger as-child>

                                            <!-- File name -->
                                            <TruncateMiddle as="p" class="w-full cursor-help text-sm" tabindex="0" title="">{{ item.entry.path }}</TruncateMiddle>
                                        </TooltipTrigger>

                                        <TooltipContent class="max-w-xs [overflow-wrap:anywhere]">{{ item.error.message }}</TooltipContent>
                                    </Tooltip>

                                    <!-- File name -->
                                    <TruncateMiddle v-else as="p" class="w-full text-sm" :title="item.entry.path">{{ item.entry.path }}</TruncateMiddle>

                                    <span v-if="item.status === 'uploading'" class="sr-only" role="progressbar" :aria-label="item.entry.path" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="item.progress.ratio === null ? undefined : Math.round(item.progress.ratio * 100)" />
                                </div>

                                <!-- Retry upload -->
                                <Button v-if="item.status === 'failed' || item.status === 'cancelled'" type="button" variant="ghost" size="icon-sm" @click.exact="uploadQueue.bindings.engine.value?.retry(item.id)">
                                    <RotateCcw class="text-foreground-muted" />
                                    <span class="sr-only">Retry upload</span>
                                </Button>

                                <!-- Cancel or remove upload -->
                                <Button type="button" variant="ghost" size="icon-sm" class="group/upload-action" :title="item.status === 'uploading' ? 'Cancel upload' : 'Remove upload'" :aria-label="`${uploads.labels[item.status]}: ${item.status === 'uploading' ? 'Cancel upload' : 'Remove upload'}`" @click.exact="uploadQueue.bindings.engine.value?.remove(item.id)">
                                    <component :is="uploads.statusIcon(item.status)" class="group-hover/upload-action:hidden group-focus-visible/upload-action:hidden" :class="{'text-foreground-muted': item.status !== 'uploading'}" aria-hidden="true" />
                                    <X class="hidden group-hover/upload-action:block group-focus-visible/upload-action:block" aria-hidden="true" />
                                    <span class="sr-only">Cancel or remove upload</span>
                                </Button>
                            </li>
                        </ul>
                    </ScrollArea>
                </div>
            </div>

            <AlertDialogUploadErrorDetails ref="alertDialogUploadErrorDetails" key="alert-dialog-upload-error-details" />
        </CardContent>
    </Card>
</template>

<style></style>
