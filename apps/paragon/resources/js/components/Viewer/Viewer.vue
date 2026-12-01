<script setup lang="ts">
import { Copy, Download, Share2 } from "@lucide/vue";
import { useSupported } from "@vueuse/core";
import { computed, useTemplateRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "workspace-packages/ui/dialog";
import { toast } from "workspace-packages/ui/toast";
import { show } from "@/actions/App/Http/Controllers/FileController";
import type { ViewerFile, ViewerFileSlot } from "@/components/Viewer/types";
import ViewerCloseButton from "@/components/Viewer/ViewerCloseButton.vue";
import ViewerContainer from "@/components/Viewer/ViewerContainer.vue";
import ViewerContent from "@/components/Viewer/ViewerContent.vue";
import ViewerFileMetadata from "@/components/Viewer/ViewerFileMetadata.vue";
import ViewerFileTools from "@/components/Viewer/ViewerFileTools.vue";
import ViewerFooter from "@/components/Viewer/ViewerFooter.vue";
import ViewerHeader from "@/components/Viewer/ViewerHeader.vue";
import ViewerHeaderActions from "@/components/Viewer/ViewerHeaderActions.vue";
import ViewerHeaderTitle from "@/components/Viewer/ViewerHeaderTitle.vue";
import ViewerHeaderTitleIcon from "@/components/Viewer/ViewerHeaderTitleIcon.vue";
import ViewerPaginator from "@/components/Viewer/ViewerPaginator.vue";
import ViewerRenderer from "@/components/Viewer/ViewerRenderer.vue";
import { mediaIcons } from "@/lib/media";
import { downloadFile } from "@/lib/paragon";

const props = defineProps<{
    files: readonly ViewerFile[]
}>();
const open = defineModel<boolean>("open", { required: true });
const index = defineModel<number>({ required: true });
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>();

defineSlots<{
    default?: (props: ViewerFileSlot) => unknown
}>();

// region --- Current file ---------------------------------------------------------------------------------------------
const file = computed(function () {
    return props.files[index.value] ?? null;
});

const source = computed(function () {
    return file.value ? show.url(file.value.uid) : "";
});

function navigate(direction: -1 | 1): void {
    const nextIndex = index.value + direction;

    if (nextIndex >= 0 && nextIndex < props.files.length) {
        index.value = nextIndex;
    }
}

// endregion

// region --- Renderer controls ----------------------------------------------------------------------------------------
const beforeControlsTarget = useTemplateRef<HTMLElement>("beforeControlsTarget");
const afterControlsTarget = useTemplateRef<HTMLElement>("afterControlsTarget");

// endregion

// region --- Dialog dismissal and keyboard navigation -----------------------------------------------------------------
function closeViewer(): void {
    open.value = false;
}

function focusViewer(event: Event): void {
    if (event.target instanceof HTMLElement) {
        event.preventDefault();
        event.target.focus();
    }
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [data-viewer-keyboard], audio, video")) {
        return;
    }

    if (event.key === " ") {
        if (event.target instanceof Element && event.target.closest("button, a[href], [role=button]")) return;

        event.preventDefault();
        closeViewer();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(event.key === "ArrowLeft" ? -1 : 1);
    }
}

// endregion

// region --- Download and sharing -------------------------------------------------------------------------------------
const canShare = useSupported(function () {
    return typeof navigator !== "undefined" && typeof navigator.share === "function";
});

function downloadCurrentFile(): void {
    if (file.value) downloadFile(file.value.uid, "original");
}

async function copyFileLink(): Promise<void> {
    if (!file.value) return;

    try {
        await navigator.clipboard.writeText(new URL(source.value, window.location.origin).href);
        toast.success("File link copied");
    } catch {
        toast.error("Unable to copy the file link.");
    }
}

async function shareCurrentFile(): Promise<void> {
    if (!file.value) return;

    try {
        await navigator.share({
            title: file.value.name,
            url: new URL(source.value, window.location.origin).href,
        });
    } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;

        toast.error("Unable to share the file link.");
    }
}

// endregion
</script>

<template>
    <!-- Viewer Dialog -->
    <Dialog v-model:open="open">
        <DialogContent
            :show-close-button="false"
            class="flex h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-none flex-col gap-0 overflow-hidden rounded-xl p-0 focus:outline-none sm:h-[calc(100dvh-3rem)] sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)] sm:max-w-none motion-reduce:animate-none"
            overlay-class="motion-reduce:animate-none"
            @open-auto-focus="focusViewer"
            @close-auto-focus="emit('closeAutoFocus', $event)"
            @keydown="handleKeydown">
            <ViewerContainer>
                <ViewerHeader>
                    <ViewerHeaderTitleIcon>
                        <component :is="mediaIcons[file?.type ?? 'file']" />
                    </ViewerHeaderTitleIcon>

                    <DialogTitle as-child class="text-sm font-medium">
                        <ViewerHeaderTitle :title="file?.name">{{ file?.name ?? 'File viewer' }}</ViewerHeaderTitle>
                    </DialogTitle>

                    <DialogDescription class="sr-only">Use the arrow keys to browse files. Press Escape to close the viewer.</DialogDescription>

                    <ViewerHeaderActions>
                        <ViewerCloseButton @close="closeViewer" />
                    </ViewerHeaderActions>
                </ViewerHeader>

                <ViewerContent v-if="file">
                    <slot :file="file" :index="index">
                        <ViewerRenderer
                            :file="file"
                            :source="source"
                            :player-id="`preview-${file.uid}`"
                            :before-controls-target="beforeControlsTarget"
                            :after-controls-target="afterControlsTarget" />
                    </slot>

                    <template #metadata>
                        <ViewerFileMetadata :metadata="file.metadata ?? {Name: file.name}" />
                    </template>
                </ViewerContent>

                <ViewerFooter v-if="file">
                    <template #start>
                        <ViewerFileTools>
                            <!-- Download file -->
                            <Tooltip>
                                <TooltipTrigger as-child>
                                    <Button type="button" variant="secondary" size="sm" @click.exact="downloadCurrentFile()">
                                        <Download aria-hidden="true" />
                                        <span>Download file</span>
                                    </Button>
                                </TooltipTrigger>

                                <TooltipContent side="top" class="z-60">Download file</TooltipContent>
                            </Tooltip>

                            <!-- Copy file link -->
                            <Tooltip>
                                <TooltipTrigger as-child>
                                    <Button type="button" variant="secondary" size="sm" @click.exact="copyFileLink()">
                                        <Copy aria-hidden="true" />
                                        <span>Copy file link</span>
                                    </Button>
                                </TooltipTrigger>

                                <TooltipContent side="top" class="z-60">Copy file link</TooltipContent>
                            </Tooltip>

                            <!-- Share file link -->
                            <Tooltip v-if="canShare">
                                <TooltipTrigger as-child>
                                    <Button type="button" variant="secondary" size="sm" @click.exact="shareCurrentFile()">
                                        <Share2 aria-hidden="true" />
                                        <span>Share file link</span>
                                    </Button>
                                </TooltipTrigger>

                                <TooltipContent side="top" class="z-60">Share file link</TooltipContent>
                            </Tooltip>
                        </ViewerFileTools>
                    </template>

                    <template #before>
                        <div ref="beforeControlsTarget" class="min-w-0 max-w-full empty:hidden"></div>
                    </template>

                    <ViewerPaginator v-model="index" :count="props.files.length" />

                    <template #after>
                        <div ref="afterControlsTarget" class="min-w-0 max-w-full empty:hidden"></div>
                    </template>
                </ViewerFooter>
            </ViewerContainer>
        </DialogContent>
    </Dialog>
</template>

<style></style>
