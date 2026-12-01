<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "workspace-packages/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { show } from "@/actions/App/Http/Controllers/FileController";
import type { FileViewerItem, FileViewerItemSlot } from "@/components/FileViewer/types";
import FileViewerCloseButton from "@/components/FileViewer/FileViewerCloseButton.vue";
import FileViewerContainer from "@/components/FileViewer/FileViewerContainer.vue";
import FileViewerContent from "@/components/FileViewer/FileViewerContent.vue";
import FileViewerDetails from "@/components/FileViewer/FileViewerDetails.vue";
import FileViewerFooter from "@/components/FileViewer/FileViewerFooter.vue";
import FileViewerHeader from "@/components/FileViewer/FileViewerHeader.vue";
import FileViewerHeaderActions from "@/components/FileViewer/FileViewerHeaderActions.vue";
import FileViewerHeaderTitle from "@/components/FileViewer/FileViewerHeaderTitle.vue";
import FileViewerHeaderTitleIcon from "@/components/FileViewer/FileViewerHeaderTitleIcon.vue";
import FileViewerPaginator from "@/components/FileViewer/FileViewerPaginator.vue";
import FileViewerRenderer from "@/components/FileViewer/FileViewerRenderer.vue";
import { useLocalPreference } from "@/lib/local-preferences";
import { mediaIcons } from "@/lib/media";

const props = defineProps<{
    files: readonly FileViewerItem[]
    isTrash?: boolean
}>();
const open = defineModel<boolean>("open", { required: true });
const index = defineModel<number>({ required: true });
const emit = defineEmits<{
    closeAutoFocus: [event: Event]
    "open-file-viewer": [uid: string]
    rename: [uid: string]
    download: [uid: string]
    "delete-file": [uid: string]
}>();

defineSlots<{
    default?: (props: FileViewerItemSlot) => unknown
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

// region --- File details ------------------------------------------------------------------------------------------
const detailsOpen = useLocalPreference("file-viewer.sidebar-details.is-open");
const detailsId = useId();
const detailsToggleLabel = computed(function () {
    return detailsOpen.value ? "Hide File Details" : "Show File Details";
});

function toggleDetails(): void {
    detailsOpen.value = !detailsOpen.value;
}

// endregion

// region --- Footer controls -------------------------------------------------------------------------------------------
const beforeControlsTarget = useTemplateRef<HTMLElement>("beforeControlsTarget");
const afterControlsTarget = useTemplateRef<HTMLElement>("afterControlsTarget");

// endregion

// region --- Dialog lifecycle and keyboard navigation -----------------------------------------------------------------
const viewerContainer = useTemplateRef<InstanceType<typeof FileViewerContainer>>("viewerContainer");
const mediaReady = ref(false);

watch([open, viewerContainer], async function ([isOpen, container], _previous, onCleanup) {
    if (!isOpen) return;

    mediaReady.value = false;
    const element: unknown = container?.$el;
    if (!(element instanceof HTMLElement)) return;

    let cancelled = false;
    onCleanup(function () {
        cancelled = true;
    });

    await nextTick();
    if (cancelled) return;

    const dialog = element.closest('[data-slot="dialog-content"]');
    const animations = dialog?.getAnimations() ?? [];

    await Promise.allSettled(animations.map(function (animation) {
        return animation.finished;
    }));

    if (!cancelled) mediaReady.value = true;
}, { flush: "sync" });

function closeFileViewer(): void {
    open.value = false;
}

function focusFileViewer(event: Event): void {
    if (event.target instanceof HTMLElement) {
        event.preventDefault();
        event.target.focus();
    }
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [data-file-viewer-keyboard], audio, video")) {
        return;
    }

    if (event.key === " ") {
        if (event.target instanceof Element && event.target.closest("button, a[href], [role=button]")) return;

        event.preventDefault();
        closeFileViewer();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(event.key === "ArrowLeft" ? -1 : 1);
    }
}

// endregion

</script>

<template>
    <!-- File Viewer dialog -->
    <Dialog v-model:open="open">
        <DialogContent
            :show-close-button="false"
            class="flex h-dvh max-h-none w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 focus:outline-none sm:max-w-none motion-reduce:animate-none"
            overlay-class="motion-reduce:animate-none"
            @open-auto-focus="focusFileViewer"
            @close-auto-focus="emit('closeAutoFocus', $event)"
            @keydown="handleKeydown">
            <FileViewerContainer ref="viewerContainer">
                <FileViewerHeader>
                    <FileViewerHeaderTitleIcon>
                        <component :is="mediaIcons[file?.type ?? 'file']" />
                    </FileViewerHeaderTitleIcon>

                    <DialogTitle as-child class="text-xs">
                        <FileViewerHeaderTitle :file="file" />
                    </DialogTitle>

                    <DialogDescription class="sr-only">Use the arrow keys to browse files. Press Escape to close the File Viewer.</DialogDescription>

                    <FileViewerHeaderActions>
                        <!-- File details -->
                        <Tooltip v-if="file">
                            <TooltipTrigger as-child>
                                <Button type="button" variant="secondary" size="icon-sm" :aria-label="detailsToggleLabel" :aria-controls="detailsId" :aria-expanded="detailsOpen" @click.exact="toggleDetails()">
                                  <Info />
                                </Button>
                            </TooltipTrigger>

                            <TooltipContent>{{ detailsToggleLabel }}</TooltipContent>
                        </Tooltip>

                        <FileViewerCloseButton @close="closeFileViewer" />
                    </FileViewerHeaderActions>
                </FileViewerHeader>

                <FileViewerContent v-if="file">
                    <slot v-if="mediaReady" :file="file" :index="index">
                        <FileViewerRenderer
                            :file="file"
                            :source="source"
                            :player-id="`file-viewer-${file.uid}`"
                            :before-controls-target="beforeControlsTarget"
                            :after-controls-target="afterControlsTarget" />
                    </slot>

                    <template #metadata>
                        <Transition
                            enter-active-class="transition-opacity duration-150 ease-out motion-reduce:transition-none"
                            enter-from-class="opacity-0"
                            leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
                            leave-to-class="opacity-0">
                            <FileViewerDetails
                                v-show="detailsOpen"
                                :id="detailsId"
                                :file="file"
                                :is-trash="props.isTrash ?? false"
                                @open-file-viewer="emit('open-file-viewer', $event)"
                                @rename="emit('rename', $event)"
                                @download="emit('download', $event)"
                                @delete-file="emit('delete-file', $event)" />
                        </Transition>
                    </template>
                </FileViewerContent>

                <FileViewerFooter v-if="file">
                    <template #before>
                        <div ref="beforeControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto"></div>
                    </template>

                    <FileViewerPaginator v-model="index" :count="props.files.length" />

                    <template #after>
                        <div ref="afterControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto"></div>
                    </template>
                </FileViewerFooter>
            </FileViewerContainer>
        </DialogContent>
    </Dialog>
</template>

<style></style>
