<script setup lang="ts">
import { reactive, watch } from "vue";
import { useFileViewer } from "@/components/FileViewer/utils";
import FileViewer from "@/components/FileViewer/FileViewer.vue";
import type { FileViewerItemSlot } from "@/components/FileViewer/types";

const viewer = reactive({
    state: useFileViewer(),

    restoreFocus(event: Event): void {
        if (viewer.state.currentUid && viewer.state.onCloseFocus?.(viewer.state.currentUid)) {
            event.preventDefault();
        }
    },
});

defineSlots<{
    default?: () => unknown
    media?: (props: FileViewerItemSlot) => unknown
}>();

watch(
    function () {
        return viewer.state.index;
    },
    function (index) {
        if (index < 0) viewer.state.close();
    },
);
</script>

<template>
    <slot />
    <FileViewer
        v-model="viewer.state.index"
        v-model:open="viewer.state.isOpen"
        :files="viewer.state.files"
        @close-auto-focus="viewer.restoreFocus"
        :is-trash="viewer.state.actions?.isTrash ?? false"
        @rename="viewer.state.actions?.rename($event)"
        @download="viewer.state.actions?.download($event)"
        @delete-file="viewer.state.actions?.deleteFile($event)">
        <template v-if="$slots.media" #default="{file, index}">
            <slot name="media" :index="index" :file="file" />
        </template>
    </FileViewer>
</template>

<style></style>
