<script setup lang="ts">
import { CardFan } from "workspace-packages/ui/card-fan";
import FilePreview from "@/components/File/FilePreview.vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
    showItemCount: boolean
    visiblePreviews?: number | string
    cover?: boolean
}>();

function itemKey(item: SpaceItem): string {
    return item.uid;
}
</script>

<template>

    <!-- File selection preview -->
    <CardFan
        v-slot="{ item }"
        :items="props.items"
        :item-key="itemKey"
        :visible-previews="props.visiblePreviews"
        :show-item-count="props.showItemCount">
        <FilePreview
            :cover="props.cover || props.items.length > 1"
            :animated="props.items.length === 1"
            :item="item" />
    </CardFan>
</template>

<style></style>
