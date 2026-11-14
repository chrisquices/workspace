<script setup lang="ts">
import { CardFan } from "workspace-packages/ui/card-fan";
import { mediaIcons } from "@/lib/media";
import type { LibraryItem } from "@/types/library";

const props = withDefaults(defineProps<{
    items: LibraryItem[];
    showItemCount: boolean;
    visiblePreviews?: number | string;
}>(), {
    visiblePreviews: 5,
});

function itemKey(item: LibraryItem): string {
    return item.uid;
}
</script>

<template>
    <CardFan :items="props.items" :item-key="itemKey" :visible-previews="props.visiblePreviews" :show-item-count="props.showItemCount">
        <template #default="{ item }">
            <img
                v-if="item.thumbnailUrl || (props.items.length === 1 && item.thumbnailAnimatedUrl)"
                :src="props.items.length === 1 ? item.thumbnailAnimatedUrl || item.thumbnailUrl || undefined : item.thumbnailUrl || undefined"
                :alt="item.name"
                class="size-full"
                :class="props.items.length > 1 ? 'object-cover' : 'object-contain'"
                draggable="false" />
            <div v-else class="flex size-full items-center justify-center">
                <component :is="mediaIcons[item.type]" class="size-10 text-foreground-muted" />
            </div>
        </template>
    </CardFan>
</template>
