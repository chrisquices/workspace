<script setup lang="ts">
import { computed } from "vue";
import ItemThumbnail from "@/pages/Spaces/partials/ItemThumbnail.vue";
import type { SpaceItem } from "@/types/space";

const props = withDefaults(defineProps<{
    item: SpaceItem
    animated?: boolean
    cover?: boolean
}>(), {
    animated: true,
});

const previewItem = computed(function (): SpaceItem {
    const item = props.item;

    return props.animated && item.thumbnailAnimatedUrl
        ? {...item, thumbnailUrl: item.thumbnailAnimatedUrl}
        : item;
});
</script>

<template>
    <ItemThumbnail
        class="aspect-square w-full"
        :class="props.item.type !== 'folder' && !props.cover ? '[&_img]:object-contain' : undefined"
        icon-class="size-10"
        :item="previewItem" />
</template>

<style></style>
