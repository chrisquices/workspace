<script setup lang="ts">
import { watch } from "vue";
import { useFileViewer } from "@/components/FileViewer/utils";
import FileViewer from "@/components/FileViewer/FileViewer.vue";
import type { FileViewerItemSlot } from "@/components/FileViewer/types";

const fileViewer = useFileViewer();

defineSlots<{
    default?: () => unknown
    media?: (props: FileViewerItemSlot) => unknown
}>();

function restoreFocus(event: Event): void {
    if (fileViewer.currentUid && fileViewer.onCloseFocus?.(fileViewer.currentUid)) {
        event.preventDefault();
    }
}

watch(
    function () {
        return fileViewer.index;
    },
    function (index) {
        if (index < 0) fileViewer.close();
    },
);
</script>

<template>
    <slot />
    <FileViewer
        v-model="fileViewer.index"
        v-model:open="fileViewer.isOpen"
        :files="fileViewer.files"
        @close-auto-focus="restoreFocus"
        :is-trash="fileViewer.actions?.isTrash ?? false"
        @rename="fileViewer.actions?.rename($event)"
        @download="fileViewer.actions?.download($event)"
        @delete-file="fileViewer.actions?.deleteFile($event)">
        <template v-if="$slots.media" #default="{file, index}">
            <slot name="media" :file="file" :index="index" />
        </template>
    </FileViewer>
</template>

<style></style>
