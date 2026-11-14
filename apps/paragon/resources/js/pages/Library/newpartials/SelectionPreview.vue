<script setup lang="ts">
import { CardFan } from "workspace-packages/ui/card-fan";
import { mediaIcons } from "@/lib/media";
import type { LibraryItem } from "@/types/library";

const props = withDefaults(defineProps<{
    items: LibraryItem[];
    visiblePreviews?: number | string;
}>(), {
    visiblePreviews: 5,
});

function itemKey(item: LibraryItem): string {
    return item.uid;
}
</script>

<template>
    <div class="relative">
        <CardFan :items="props.items" :item-key="itemKey" :visible-previews="props.visiblePreviews">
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
        <div v-if="props.items.length > 1" class="absolute inset-x-0 bottom-4 text-center text-sm text-foreground-muted">
            {{ props.items.length }} items selected
        </div>
    </div>
</template>
