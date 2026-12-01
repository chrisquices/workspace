<script setup lang="ts">
import { CardFan } from "workspace-packages/ui/card-fan";
import ItemThumbnail from "@/pages/Spaces/partials/ItemThumbnail.vue";
import type { SpaceItem } from "@/types/space";

const props = withDefaults(defineProps<{
    items: SpaceItem[]
    showItemCount: boolean
    visiblePreviews?: number | string
    cover?: boolean
}>(), {
    visiblePreviews: 5,
});

function itemKey(item: SpaceItem): string {
    return item.uid;
}
</script>

<template>
    <!-- File preview -->
    <CardFan :items="props.items" :item-key="itemKey" :visible-previews="props.visiblePreviews" :show-item-count="props.showItemCount">
        <template #default="{ item }">
            <ItemThumbnail
                class="size-full"
                :class="props.items.length === 1 && item.type !== 'folder' && !props.cover ? '[&_img]:object-contain' : undefined"
                icon-class="size-10"
                :item="props.items.length === 1 && item.thumbnailAnimatedUrl ? {...item, thumbnailUrl: item.thumbnailAnimatedUrl} : item" />
        </template>
    </CardFan>
</template>

<style></style>
