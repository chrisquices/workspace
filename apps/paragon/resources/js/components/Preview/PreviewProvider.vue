<script setup lang="ts">
import { watch } from "vue";
import { usePreview } from "@/components/Preview/utils";
import { Viewer, type ViewerFileSlot } from "@/components/Viewer";

const preview = usePreview();

defineSlots<{
    default?: () => unknown
    media?: (props: ViewerFileSlot) => unknown
}>();

function restoreFocus(event: Event): void {
    if (preview.currentUid && preview.onCloseFocus?.(preview.currentUid)) {
        event.preventDefault();
    }
}

watch(function () {
    return preview.index;
}, function (index) {
    if (index < 0) preview.close();
});
</script>

<template>
    <slot />

    <Viewer
        v-model="preview.index"
        v-model:open="preview.isOpen"
        :files="preview.files"
        :is-trash="preview.actions?.isTrash ?? false"
        @close-auto-focus="restoreFocus"
        @rename="preview.actions?.rename($event)"
        @download="preview.actions?.download($event)"
        @delete-file="preview.actions?.deleteFile($event)">
        <template v-if="$slots.media" #default="{file, index}">
            <slot name="media" :file="file" :index="index" />
        </template>
    </Viewer>
</template>

<style></style>
