<script setup lang="ts">
import { reactive, toRef, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";
import type { SpaceItem } from "@/types/space";

const animatedThumbnail = reactive({
    uid: null as string | null,
    enabled: useMediaQuery("(hover: hover) and (prefers-reduced-motion: no-preference)"),

    play(item: SpaceItem, event: PointerEvent): void {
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
</script>

<template></template>

<style></style>
