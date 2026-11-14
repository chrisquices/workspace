<script setup lang="ts">
import { CardFan } from "workspace-packages/ui/card-fan";
import { Badge } from "workspace-packages/ui/badge";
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
        <Badge v-if="props.items.length > 1" variant="ghost" size="default" class="absolute left-0 top-0 bg-white font-mono font-semibold text-black">
            {{ props.items.length }}
        </Badge>
    </div>
</template>
