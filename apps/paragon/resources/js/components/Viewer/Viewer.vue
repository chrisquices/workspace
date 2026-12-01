<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { computed, useId, useTemplateRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "workspace-packages/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { show } from "@/actions/App/Http/Controllers/FileController";
import type { ViewerFile, ViewerFileSlot } from "@/components/Viewer/types";
import ViewerCloseButton from "@/components/Viewer/ViewerCloseButton.vue";
import ViewerContainer from "@/components/Viewer/ViewerContainer.vue";
import ViewerContent from "@/components/Viewer/ViewerContent.vue";
import ViewerFileDetails from "@/components/Viewer/ViewerFileDetails.vue";
import ViewerFooter from "@/components/Viewer/ViewerFooter.vue";
import ViewerHeader from "@/components/Viewer/ViewerHeader.vue";
import ViewerHeaderActions from "@/components/Viewer/ViewerHeaderActions.vue";
import ViewerHeaderTitle from "@/components/Viewer/ViewerHeaderTitle.vue";
import ViewerHeaderTitleIcon from "@/components/Viewer/ViewerHeaderTitleIcon.vue";
import ViewerPaginator from "@/components/Viewer/ViewerPaginator.vue";
import ViewerRenderer from "@/components/Viewer/ViewerRenderer.vue";
import { useLocalPreference } from "@/lib/local-preferences";
import { mediaIcons } from "@/lib/media";

const props = defineProps<{
    files: readonly ViewerFile[]
    isTrash?: boolean
}>();
const open = defineModel<boolean>("open", { required: true });
const index = defineModel<number>({ required: true });
const emit = defineEmits<{
    closeAutoFocus: [event: Event]
    preview: [uid: string]
    rename: [uid: string]
    download: [uid: string]
    "delete-file": [uid: string]
}>();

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

// region --- File details ------------------------------------------------------------------------------------------
const detailsOpen = useLocalPreference("preview.sidebar-details.is-open");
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

</script>

<template>
    <!-- Viewer Dialog -->
    <Dialog v-model:open="open">
        <DialogContent
            :show-close-button="false"
            class="flex h-dvh max-h-none w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 focus:outline-none sm:max-w-none motion-reduce:animate-none"
            overlay-class="motion-reduce:animate-none"
            @open-auto-focus="focusViewer"
            @close-auto-focus="emit('closeAutoFocus', $event)"
            @keydown="handleKeydown">
            <ViewerContainer>
                <ViewerHeader>
                    <ViewerHeaderTitleIcon>
                        <component :is="mediaIcons[file?.type ?? 'file']" />
                    </ViewerHeaderTitleIcon>

                    <DialogTitle as-child class="text-xs">
                        <ViewerHeaderTitle :file="file" />
                    </DialogTitle>

                    <DialogDescription class="sr-only">Use the arrow keys to browse files. Press Escape to close the viewer.</DialogDescription>

                    <ViewerHeaderActions>
                        <!-- File details -->
                        <Tooltip v-if="file">
                            <TooltipTrigger as-child>
                                <Button type="button" variant="secondary" size="icon-sm" :aria-label="detailsToggleLabel" :aria-controls="detailsId" :aria-expanded="detailsOpen" @click.exact="toggleDetails()">
                                  <Info />
                                </Button>
                            </TooltipTrigger>

                            <TooltipContent side="left">{{ detailsToggleLabel }}</TooltipContent>
                        </Tooltip>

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
                        <Transition
                            enter-active-class="transition-opacity duration-150 ease-out motion-reduce:transition-none"
                            enter-from-class="opacity-0"
                            leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
                            leave-to-class="opacity-0">
                            <ViewerFileDetails
                                v-show="detailsOpen"
                                :id="detailsId"
                                :file="file"
                                :is-trash="props.isTrash ?? false"
                                @preview="emit('preview', $event)"
                                @rename="emit('rename', $event)"
                                @download="emit('download', $event)"
                                @delete-file="emit('delete-file', $event)" />
                        </Transition>
                    </template>
                </ViewerContent>

                <ViewerFooter v-if="file">
                    <template #before>
                        <div ref="beforeControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto"></div>
                    </template>

                    <ViewerPaginator v-model="index" :count="props.files.length" />

                    <template #after>
                        <div ref="afterControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto"></div>
                    </template>
                </ViewerFooter>
            </ViewerContainer>
        </DialogContent>
    </Dialog>
</template>

<style></style>
