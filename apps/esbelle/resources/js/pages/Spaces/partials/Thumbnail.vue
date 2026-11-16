<script setup lang="ts">
import { usePoll } from "@inertiajs/vue3";
import { reactive, toRef, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items?: SpaceItem[]
}>();

const animatedThumbnail = reactive({
    uid: null as string | null,
    loadedUrl: null as string | null,
    enabled: useMediaQuery("(hover: hover) and (prefers-reduced-motion: no-preference)"),

    play(item: SpaceItem, event: PointerEvent): void {
        if (!animatedThumbnail.enabled || event.pointerType === "touch" || !item.thumbnailAnimatedUrl) {
            return;
        }

        animatedThumbnail.uid = item.uid;
        animatedThumbnail.loadedUrl = null;
    },

    loaded(item: SpaceItem): void {
        if (animatedThumbnail.uid === item.uid) {
            animatedThumbnail.loadedUrl = item.thumbnailAnimatedUrl;
        }
    },

    stop(): void {
        animatedThumbnail.uid = null;
        animatedThumbnail.loadedUrl = null;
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
    loaded: animatedThumbnail.loaded,
    uid: toRef(animatedThumbnail, "uid"),
    loadedUrl: toRef(animatedThumbnail, "loadedUrl"),
    enabled: toRef(animatedThumbnail, "enabled"),
});

usePoll(2000, {
    only: ["items"],

    onBefore: function () {
        return props.items?.some(function (item) {
            return item.thumbnailPending;
        }) ?? false;
    },
});
</script>

<template></template>

<style></style>
