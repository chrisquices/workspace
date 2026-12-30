<script setup lang="ts">
import { watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { usePreview } from "@/components/blocks/preview/utils";

const state = usePreview();

// region --- Preview selection ----------------------------------------------------------------------------------------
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

// region --- Native preview window ------------------------------------------------------------------------------------
function fileAnchor(uid: string) {
    const tile = document.querySelector(`[data-item-uid="${CSS.escape(uid)}"] [data-slot="file-preview"]`);

    if (!tile) return null;

    const { x, y, width, height } = tile.getBoundingClientRect();

    if (width <= 0 || height <= 0 || x + width <= 0 || y + height <= 0 || x >= innerWidth || y >= innerHeight) {
        return null;
    }

    return {
        x: x,
        y: y,
        width: width,
        height: height,
    };
}

watch(
    function () {
        if (!state.isOpen || !state.actions) return null;

        const index = state.index;

        if (index < 0) return null;

        // Only send the current file to WebKit, without its Vue proxy.
        const files = state.files;

        return {
            session: state.session,
            file: {
                ...files[index],
            },
            index: index,
            count: files.length,
            isTrash: state.actions.isTrash,
        };
    },
    function (current, previous) {
        const windowBridge = window.webkit.messageHandlers.showPreview;

        if (current) {
            const open = current.session !== previous?.session;

            windowBridge.postMessage({
                ...current,
                open: open,
                anchor: open ? fileAnchor(current.file.uid) : null,
            });
        } else if (previous) {

            // Re-measure after focus has scrolled the current file into view.
            windowBridge.postMessage({
                session: previous.session,
                file: null,
                anchor: fileAnchor(previous.file.uid),
            });
        }
    },
    {
        flush: "post",
    },
);

useEventListener(
    window,
    "paragon-preview-action",
    function ({ detail }) {
        if (!state.isOpen || detail.session !== state.session) {
            return;
        }

        if (detail.action === "next" || detail.action === "previous") {
            state.index += detail.action === "next" ? 1 : -1;

            if (state.currentUid) {
                state.onCloseFocus?.(state.currentUid);
            }

            return;
        }

        const file = state.files[state.index];

        if (detail.action !== "close" && file?.uid !== detail.uid) {
            return;
        }

        const { actions, onCloseFocus } = state;

        state.close();

        if (!file) return;

        onCloseFocus?.(file.uid);

        if (detail.action === "rename") actions?.rename(file);

        if (detail.action === "deleteFile") {
            actions?.deleteFile(file);
        }
    },
);
// endregion

</script>

<template>
    <slot />
</template>

<style></style>
