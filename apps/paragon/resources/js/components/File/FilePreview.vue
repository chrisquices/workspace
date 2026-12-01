<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ItemThumbnail from "@/pages/Spaces/partials/ItemThumbnail.vue";
import ThumbnailImage from "@/pages/Spaces/partials/ThumbnailImage.vue";
import type { SpaceItem } from "@/types/space";

const props = withDefaults(defineProps<{
    item: SpaceItem
    animated?: boolean
    cover?: boolean
}>(), {
    animated: true,
});

const fit = computed(function () {
    return props.cover ? "cover" : "contain";
});

const animatedSrc = computed(function () {
    return props.animated && !props.item.thumbnailPending ? props.item.thumbnailAnimatedUrl : null;
});

const animationState = ref<"loading" | "loaded" | "failed">("loading");

watch(animatedSrc, function () {
    animationState.value = "loading";
});
</script>

<template>
    <div class="relative aspect-square w-full">
        <ItemThumbnail class="size-full" icon-class="size-10" :item="props.item" :fit="fit" />

        <div
            v-if="animatedSrc && animationState !== 'failed'"
            :key="animatedSrc"
            class="pointer-events-none absolute inset-0"
            :class="{'opacity-0': animationState !== 'loaded'}">
            <ThumbnailImage
                :src="animatedSrc"
                :backdrop-src="null"
                :fit="fit"
                @load="animationState = 'loaded'"
                @error="animationState = 'failed'" />
        </div>
    </div>
</template>

<style></style>
