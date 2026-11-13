<script setup lang="ts">
import { usePoll } from "@inertiajs/vue3";
import { reactive, toRef, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    items?: LibraryItem[];
}>();

// region --- Animated Thumbnails --------------------------------------------------------------------------------------
const animatedThumbnail = reactive({
    uid: null as string | null,
    enabled: useMediaQuery("(hover: hover) and (prefers-reduced-motion: no-preference)"),

    play(item: LibraryItem, event: PointerEvent): void {
        if (!animatedThumbnail.enabled || event.pointerType === "touch" || !item.thumbnailAnimatedUrl) {
            return;
        }

        animatedThumbnail.uid = item.uid;
    },

    stop(): void {
        animatedThumbnail.uid = null;
    },
});

watch(
    function () {
        return animatedThumbnail.enabled;
    },
    function (enabled) {
        if (!enabled) animatedThumbnail.stop();
    },
);

defineExpose({
    play: animatedThumbnail.play,
    stop: animatedThumbnail.stop,
    uid: toRef(animatedThumbnail, "uid"),
    enabled: toRef(animatedThumbnail, "enabled"),
});
// endregion

// region --- Refresh Item Thumbnail -----------------------------------------------------------------------------------
usePoll(2000, {
    only: ["items"],

    onBefore: function () {
        return props.items?.some(function (item) {
            return item.thumbnailPending;
        }) ?? false;
    },
});

// endregion
</script>

<template></template>
