<script setup lang="ts">
import { watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { usePreview } from "@/components/blocks/preview/utils";

const state = usePreview();

// region --- Preview selection
watch(
    function () {
        return state.isOpen ? state.index : -1;
    },
    function (index, previousIndex) {
        if (!state.isOpen || index >= 0) return;

        const count = state.files.length;

        if (count) {
            state.index = Math.min(previousIndex, count - 1);
        } else {
            state.close();
        }
    },
);
// endregion

// region --- Native preview window
watch(
    () => {
        if (!state.isOpen || !state.actions) return null;
        const index = state.index;
        if (index < 0) return null;

        // Only send the current file to WebKit, without its Vue proxy.
        const files = state.files;
        return { session: state.session, file: { ...files[index] }, index, count: files.length, isTrash: state.actions.isTrash };
    },
    (current, previous) => {
        const windowBridge = window.webkit.messageHandlers.showPreview;
        if (current) {
            windowBridge.postMessage({ ...current, open: current.session !== previous?.session });
        } else if (previous) {
            windowBridge.postMessage({ session: previous.session, file: null });
        }
    },
    { flush: "post" },
);

useEventListener(window, "paragon-preview-action", ({ detail }) => {
    if (!state.isOpen || detail.session !== state.session) return;

    if (detail.action === "next" || detail.action === "previous") {
        state.index += detail.action === "next" ? 1 : -1;
        return;
    }

    const file = state.files[state.index];
    if (detail.action !== "close" && file?.uid !== detail.uid) return;

    const { actions, onCloseFocus } = state;
    state.close();
    if (!file) return;
    onCloseFocus?.(file.uid);
    if (detail.action === "rename") actions?.rename(file);
    if (detail.action === "deleteFile") actions?.deleteFile(file);
});
// endregion
</script>

<template>
    <slot />
</template>
