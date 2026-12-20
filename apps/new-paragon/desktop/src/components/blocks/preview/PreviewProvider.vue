<script setup lang="ts">
import { reactive, watch } from "vue";
import { usePreview } from "@/components/blocks/preview/utils";
import Preview from "@/components/blocks/preview/Preview.vue";
import type { PreviewItemSlot } from "@/components/blocks/preview/types";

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
    function (index, previousIndex) {
        if (!preview.state.isOpen || index >= 0) return;

        const count = preview.state.files.length;

        if (count) {
            preview.state.index = Math.min(previousIndex, count - 1);
        } else {
            preview.state.close();
        }
    },
);
</script>

<template>
    <slot />
    <Preview
        v-if="preview.state.actions"
        v-model="preview.state.index"
        v-model:open="preview.state.isOpen"
        :files="preview.state.files"
        :actions="preview.state.actions"
        @close-auto-focus="preview.restoreFocus">
        <template v-if="$slots.media" #default="{file, index}">
            <slot name="media" :index="index" :file="file" />
        </template>
    </Preview>
</template>

<style></style>
