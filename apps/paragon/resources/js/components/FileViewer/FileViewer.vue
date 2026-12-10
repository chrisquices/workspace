<script setup lang="ts">
import { Info } from "@lucide/vue";
import { computed, nextTick, reactive, useId, useTemplateRef, watch } from "vue";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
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
import FileViewerPaginator from "@/components/FileViewer/FileViewerPaginator.vue";
import FileViewerRenderer from "@/components/FileViewer/FileViewerRenderer.vue";
import { useLocalPreference } from "@/lib/local-preferences";

const props = defineProps<{
    files: readonly FileViewerItem[]
    open: boolean
    modelValue: number
    isTrash?: boolean
}>();

const emit = defineEmits<{
    "closeAutoFocus": [event: Event]
    "update:open": [value: boolean]
    "update:modelValue": [value: number]
    "open-file-viewer": [uid: string]
    "rename": [uid: string]
    "download": [uid: string]
    "delete-file": [uid: string]
}>();

defineSlots<{
    default?: (props: FileViewerItemSlot) => unknown
}>();

// region --- Current file ---------------------------------------------------------------------------------------------
const index = computed({
    get: function () { return props.modelValue; },

    set: function (value) { emit("update:modelValue", value); },
});
const file = computed(function () {
    return props.files[index.value] ?? null;
});
const source = computed(function () {
    return file.value ? show.url(file.value.uid) : "";
});
const currentFile = reactive({
    navigate(direction: -1 | 1): void {
        const nextIndex = index.value + direction;

        if (nextIndex >= 0 && nextIndex < props.files.length) {
            index.value = nextIndex;
        }
    },
});

// endregion

// region --- File details ---------------------------------------------------------------------------------------------
const fileDetails = reactive({
    open: useLocalPreference("file-viewer.sidebar-details.is-open"),
    id: useId(),

    toggle(): void {
        fileDetails.open = !fileDetails.open;
    },
});

const detailsToggleLabel = computed(function () {
    return fileDetails.open ? "Hide File Details" : "Show File Details";
});
// endregion

// region --- Footer controls ------------------------------------------------------------------------------------------
const beforeControlsTarget = useTemplateRef<HTMLElement>("beforeControlsTarget");
const afterControlsTarget = useTemplateRef<HTMLElement>("afterControlsTarget");
// endregion

// region --- Dialog lifecycle and keyboard navigation -----------------------------------------------------------------
const fileViewerContainer = useTemplateRef<InstanceType<typeof FileViewerContainer>>("fileViewerContainer");
const viewerDialog = computed(function () {
    const element: unknown = fileViewerContainer.value?.$el;

    return element instanceof HTMLElement ? element.closest<HTMLElement>("[data-slot=\"dialog-content\"]") : null;
});
const open = computed({
    get: function () { return props.open; },

    set: function (value) { emit("update:open", value); },
});
const viewerLoad = reactive({
    mediaReady: false,
});

watch(
    [open, viewerDialog],
    async function ([isOpen, dialog], _previous, onCleanup) {
        if (!isOpen) return;

        viewerLoad.mediaReady = false;
        if (!dialog) return;

        let cancelled = false;

        onCleanup(function () {
            cancelled = true;
        });
        await nextTick();

        if (cancelled) return;

        const animations = dialog.getAnimations();

        await Promise.allSettled(animations.map(function (animation) {
            return animation.finished;
        }));

        if (!cancelled) viewerLoad.mediaReady = true;
    },
    {
        flush: "sync",
    },
);

useHotkeys({
    config: function () {
        return {
            input: {
                target: open.value && file.value ? viewerDialog.value : null,
            },
        };
    },

    bindings: [
        {
            id: "toggle-file-viewer-details",
            keys: "i",
            allowInControls: true,
            handler: fileDetails.toggle,
        },
    ],
});

const viewerActions = reactive({
    closeFileViewer(): void {
        emit("update:open", false);
    },

    focusFileViewer(event: Event): void {
        if (event.target instanceof HTMLElement) {
            event.preventDefault();
            event.target.focus();
        }
    },

    handleKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }

        if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [data-file-viewer-keyboard], audio, video")) {
            return;
        }

        if (event.key === " ") {
            if (event.target instanceof Element && event.target.closest("button, a[href], [role=button]")) {
                return;
            }

            event.preventDefault();
            viewerActions.closeFileViewer();
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            currentFile.navigate(event.key === "ArrowLeft" ? -1 : 1);
        }
    },
});
// endregion

</script>

<template>

    <!-- File Viewer Dialog -->
    <Dialog
        v-model:open="open">
        <DialogContent
            class="flex h-dvh max-h-none w-full max-w-none flex-col gap-0 overflow-hidden bg-background rounded-none border-0 p-0 focus:outline-none sm:max-w-none motion-reduce:animate-none"
            overlay-class="motion-reduce:animate-none"
            :show-close-button="false"
            @open-auto-focus="viewerActions.focusFileViewer"
            @close-auto-focus="emit('closeAutoFocus', $event)"
            @keydown="viewerActions.handleKeydown">
            <DialogHeader class="sr-only">
                <DialogTitle>{{ file?.name ?? 'File Viewer' }}</DialogTitle>
            </DialogHeader>

            <div class="contents">
                <FileViewerContainer ref="fileViewerContainer">
                    <FileViewerHeader>
                        <FileViewerHeaderTitle :file-name="file?.name" aria-hidden="true" />
                        <FileViewerHeaderActions>

                            <!-- File details -->
                            <Tooltip v-if="file">
                                <TooltipTrigger as-child>
                                    <Button type="button" variant="ghost" size="icon" :aria-label="detailsToggleLabel" :aria-controls="fileDetails.id" :aria-expanded="fileDetails.open" aria-keyshortcuts="I" @click.exact="fileDetails.toggle()">
                                        <Info />
                                        <span class="sr-only">Toggle File Details</span>
                                    </Button>
                                </TooltipTrigger>

                                <TooltipContent>{{ detailsToggleLabel }}</TooltipContent>
                            </Tooltip>

                            <FileViewerCloseButton @close="viewerActions.closeFileViewer" />
                        </FileViewerHeaderActions>
                    </FileViewerHeader>

                    <FileViewerContent v-if="file">
                        <slot v-if="viewerLoad.mediaReady" :index="index" :file="file">
                            <FileViewerRenderer
                                :source="source"
                                :player-id="`file-viewer-${file.uid}`"
                                autoplay
                                :file="file"
                                :before-controls-target="beforeControlsTarget"
                                :after-controls-target="afterControlsTarget"
                                interactive />
                        </slot>

                        <template #metadata>
                            <Transition
                                enter-active-class="transition-opacity duration-150 ease-out motion-reduce:transition-none"
                                enter-from-class="opacity-0"
                                leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
                                leave-to-class="opacity-0">
                                <FileViewerDetails
                                    v-show="fileDetails.open"
                                    :id="fileDetails.id"
                                    :file="file"
                                    @open-file-viewer="emit('open-file-viewer', $event)"
                                    :is-trash="props.isTrash ?? false"
                                    @rename="emit('rename', $event)"
                                    @download="emit('download', $event)"
                                    @delete-file="emit('delete-file', $event)" />
                            </Transition>
                        </template>
                    </FileViewerContent>

                    <FileViewerFooter v-if="file">
                        <template #before>
                            <div ref="beforeControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto" />
                        </template>

                        <FileViewerPaginator v-model="index" :count="props.files.length" />
                        <template #after>
                            <div ref="afterControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto" />
                        </template>
                    </FileViewerFooter>
                </FileViewerContainer>
            </div>
        </DialogContent>
    </Dialog>
</template>

<style></style>
