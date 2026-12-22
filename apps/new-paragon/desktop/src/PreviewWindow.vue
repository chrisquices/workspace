<script setup lang="ts">
import { nextTick, shallowRef } from "vue";
import { Toast } from "@/components/primitives/toast";
import Preview from "@/components/blocks/preview/Preview.vue";
import type { PreviewActions } from "@/components/blocks/preview/types";
import type { PreviewAction, PreviewState } from "./bridge";

const current = shallowRef<PreviewState | null>(null);

window.showPreview = async state => {
    const opening = state && state.session !== current.value?.session;
    current.value = state;
    await nextTick();

    // Give a local image a chance to appear in the opening frame. Large files
    // continue loading in the live preview without blocking the transition.
    if (!opening || state.file.type !== "image") return;
    const image = document.querySelector<HTMLImageElement>('[data-slot="preview-renderer-image"] [tabindex] img:last-of-type');
    if (image?.src && !document.hidden) {
        await Promise.race([
            image.decode().catch(() => undefined),
            new Promise(resolve => setTimeout(resolve, 40)),
        ]);
    }
};

// Route the key to the existing player so it owns the seek interval and feedback.
window.seekPreview = key => {
    const media = document.querySelector("[data-preview-keyboard] :is(video, audio)");
    media?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
};

function send(action: PreviewAction["action"]) {
    const state = current.value;
    if (!state) return;
    window.webkit.messageHandlers.previewAction?.postMessage({ action, session: state.session, uid: state.file.uid });
}

const actions: PreviewActions = {
    get isTrash() { return !!current.value?.isTrash; },
    rename() { send("rename"); },
    download() { send("download"); },
    deleteFile() { send("deleteFile"); },
};
</script>

<template>
    <Toast position="top-center" />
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
