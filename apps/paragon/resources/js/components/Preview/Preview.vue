<script setup lang="ts">
import { Info } from "@lucide/vue";
import { computed, nextTick, reactive, useId, useTemplateRef, watch } from "vue";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { show } from "@/actions/App/Http/Controllers/FileController";
import type { PreviewItem, PreviewItemSlot } from "@/components/Preview/types";
import PreviewCloseButton from "@/components/Preview/PreviewCloseButton.vue";
import PreviewContainer from "@/components/Preview/PreviewContainer.vue";
import PreviewContent from "@/components/Preview/PreviewContent.vue";
import PreviewSidebarDetails from "@/components/Preview/PreviewSidebarDetails.vue";
import PreviewFooter from "@/components/Preview/PreviewFooter.vue";
import PreviewHeader from "@/components/Preview/PreviewHeader.vue";
import PreviewHeaderActions from "@/components/Preview/PreviewHeaderActions.vue";
import PreviewHeaderTitle from "@/components/Preview/PreviewHeaderTitle.vue";
import PreviewPaginator from "@/components/Preview/PreviewPaginator.vue";
import PreviewRenderer from "@/components/Preview/PreviewRenderer.vue";
import { useLocalPreference } from "@/lib/local-preferences";

const props = defineProps<{
    files: readonly PreviewItem[]
    open: boolean
    modelValue: number
    isTrash?: boolean
}>();

const emit = defineEmits<{
    "closeAutoFocus": [event: Event]
    "update:open": [value: boolean]
    "update:modelValue": [value: number]
    "open-preview": [uid: string]
    "rename": [uid: string]
    "download": [uid: string]
    "delete-file": [uid: string]
}>();

defineSlots<{
    default?: (props: PreviewItemSlot) => unknown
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
    open: useLocalPreference("preview.sidebar-details.is-open"),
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
const previewContainer = useTemplateRef<InstanceType<typeof PreviewContainer>>("previewContainer");
const previewDialog = computed(function () {
    const element: unknown = previewContainer.value?.$el;

    return element instanceof HTMLElement ? element.closest<HTMLElement>("[data-slot=\"dialog-content\"]") : null;
});
const open = computed({
    get: function () { return props.open; },

    set: function (value) { emit("update:open", value); },
});
const previewLoad = reactive({
    mediaReady: false,
});

watch(
    [open, previewDialog],
    async function ([isOpen, dialog], _previous, onCleanup) {
        if (!isOpen) return;

        previewLoad.mediaReady = false;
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

        if (!cancelled) previewLoad.mediaReady = true;
    },
    {
        flush: "sync",
    },
);

useHotkeys({
    config: function () {
        return {
            input: {
                target: open.value && file.value ? previewDialog.value : null,
            },
        };
    },

    bindings: [
        {
            id: "toggle-preview-details",
            keys: "i",
            allowInControls: true,
            handler: fileDetails.toggle,
        },
    ],
});

const previewActions = reactive({
    closePreview(): void {
        emit("update:open", false);
    },

    focusPreview(event: Event): void {
        if (event.target instanceof HTMLElement) {
            event.preventDefault();
            event.target.focus();
        }
    },

    handleKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }

        if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [data-preview-keyboard], audio, video")) {
            return;
        }

        if (event.key === " ") {
            if (event.target instanceof Element && event.target.closest("button, a[href], [role=button]")) {
                return;
            }

            event.preventDefault();
            previewActions.closePreview();
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            currentFile.navigate(event.key === "ArrowLeft" ? -1 : 1);
        }
    },
});
// endregion

</script>

<template>

    <!-- Preview Dialog -->
    <Dialog
        v-model:open="open">
        <DialogContent
            class="flex h-dvh max-h-none w-full max-w-none flex-col gap-0 overflow-hidden bg-background rounded-none border-0 p-0 focus:outline-none sm:max-w-none motion-reduce:animate-none"
            overlay-class="motion-reduce:animate-none"
            :show-close-button="false"
            @open-auto-focus="previewActions.focusPreview"
            @close-auto-focus="emit('closeAutoFocus', $event)"
            @keydown="previewActions.handleKeydown">
            <DialogHeader class="sr-only">
                <DialogTitle>{{ file?.name ?? 'Preview' }}</DialogTitle>
            </DialogHeader>

            <div class="contents">
                <PreviewContainer ref="previewContainer">
                    <PreviewHeader>
                        <PreviewHeaderTitle :file-name="file?.name" aria-hidden="true" />
                        <PreviewHeaderActions>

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

                            <PreviewCloseButton @close="previewActions.closePreview" />
                        </PreviewHeaderActions>
                    </PreviewHeader>

                    <PreviewContent v-if="file">
                        <slot v-if="previewLoad.mediaReady" :index="index" :file="file">
                            <PreviewRenderer
                                :source="source"
                                :player-id="`preview-${file.uid}`"
                                autoplay
                                :file="file"
                                :before-controls-target="beforeControlsTarget"
                                :after-controls-target="afterControlsTarget"
                                interactive />
                        </slot>

                        <template #metadata>
                            <Transition
                                enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
                                enter-from-class="w-0! opacity-0"
                                leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
                                leave-to-class="w-0! opacity-0">
                                <PreviewSidebarDetails
                                    v-show="fileDetails.open"
                                    ref="previewSidebarDetails"
                                    key="preview-sidebar-details"
                                    :id="fileDetails.id"
                                    :selected-file="file"
                                    @close="fileDetails.open = false"
                                    @open-preview="emit('open-preview', $event)"
                                    :is-trash="props.isTrash ?? false"
                                    @rename="emit('rename', $event)"
                                    @download="emit('download', $event)"
                                    @delete-file="emit('delete-file', $event)" />
                            </Transition>
                        </template>
                    </PreviewContent>

                    <PreviewFooter v-if="file">
                        <template #before>
                            <div ref="beforeControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto" />
                        </template>

                        <PreviewPaginator v-model="index" :count="props.files.length" />
                        <template #after>
                            <div ref="afterControlsTarget" class="min-w-0 max-w-full empty:hidden max-sm:overflow-x-auto" />
                        </template>
                    </PreviewFooter>
                </PreviewContainer>
            </div>
        </DialogContent>
    </Dialog>
</template>

<style></style>
