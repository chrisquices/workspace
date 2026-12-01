<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "workspace-packages/ui/dialog";
import { show } from "@/actions/App/Http/Controllers/FileController";
import type { ViewerFile, ViewerFileSlot } from "@/components/Viewer/types";
import ViewerCloseButton from "@/components/Viewer/ViewerCloseButton.vue";
import ViewerContainer from "@/components/Viewer/ViewerContainer.vue";
import ViewerContent from "@/components/Viewer/ViewerContent.vue";
import ViewerFileInformation from "@/components/Viewer/ViewerFileInformation.vue";
import ViewerFooter from "@/components/Viewer/ViewerFooter.vue";
import ViewerHeader from "@/components/Viewer/ViewerHeader.vue";
import ViewerHeaderActions from "@/components/Viewer/ViewerHeaderActions.vue";
import ViewerHeaderTitle from "@/components/Viewer/ViewerHeaderTitle.vue";
import ViewerHeaderTitleIcon from "@/components/Viewer/ViewerHeaderTitleIcon.vue";
import ViewerPaginator from "@/components/Viewer/ViewerPaginator.vue";
import ViewerRenderer from "@/components/Viewer/ViewerRenderer.vue";
import { mediaIcons } from "@/lib/media";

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
                        <ViewerFileInformation :file="file" :source="source" />
                    </template>
                </ViewerContent>

                <ViewerFooter v-if="file">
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
