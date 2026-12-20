<script setup lang="ts">
import { shallowRef } from "vue";
import { useEventListener } from "@vueuse/core";
import Preview from "@/components/blocks/preview/Preview.vue";
import type { PreviewActions } from "@/components/blocks/preview/types";
import type { PreviewAction, PreviewState } from "./bridge";

const current = shallowRef<PreviewState>();
useEventListener(window, "paragon-preview", ({ detail }) => {
    current.value = detail;
});

function send(action: PreviewAction["action"]) {
    const state = current.value;
    if (!state) return;
    window.webkit.messageHandlers.previewAction?.postMessage({ action, session: state.session, uid: state.file.uid });
}

const actions: PreviewActions = {
    get isTrash() { return !!current.value?.isTrash; },
    rename() { send("rename"); },
    deleteFile() { send("deleteFile"); },
};
</script>

<template>
    <Preview
        v-if="current"
        :open="true"
        :file="current.file"
        :count="current.count"
        :model-value="current.index"
        :actions="actions"
        @update:model-value="send($event > current.index ? 'next' : 'previous')"
        @update:open="!$event && send('close')" />
</template>
