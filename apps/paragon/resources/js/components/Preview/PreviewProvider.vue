<script setup lang="ts">
import { reactive, watch } from "vue";
import { usePreview } from "@/components/Preview/utils";
import Preview from "@/components/Preview/Preview.vue";
import type { PreviewItemSlot } from "@/components/Preview/types";

const preview = reactive({
    state: usePreview(),

    restoreFocus(event: Event): void {
        if (preview.state.currentUid && preview.state.onCloseFocus?.(preview.state.currentUid)) {
            event.preventDefault();
        }
    },
});

defineSlots<{
    default?: () => unknown
    media?: (props: PreviewItemSlot) => unknown
}>();

watch(
    function () {
        return preview.state.index;
    },
    function (index) {
        if (index < 0) preview.state.close();
    },
);
</script>

<template>
    <slot />
    <Preview
        v-model="preview.state.index"
        v-model:open="preview.state.isOpen"
        :files="preview.state.files"
        @close-auto-focus="preview.restoreFocus"
        :is-trash="preview.state.actions?.isTrash ?? false"
        @rename="preview.state.actions?.rename($event)"
        @download="preview.state.actions?.download($event)"
        @delete-file="preview.state.actions?.deleteFile($event)">
        <template v-if="$slots.media" #default="{file, index}">
            <slot name="media" :index="index" :file="file" />
        </template>
    </Preview>
</template>

<style></style>
