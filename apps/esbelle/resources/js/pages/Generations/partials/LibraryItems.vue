<script setup lang="ts">
import { Badge } from "workspace-packages/ui/badge";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import ItemThumbnail from "@/pages/Generations/partials/ItemThumbnail.vue";
import { formatGenerationCost } from "@/lib/generations";
import type { Generation } from "@/types/generation";

const props = defineProps<{
    items: Generation[]
    selectedUuid: string | null
}>();

const emit = defineEmits<{
    select: [uuid: string]
}>();
</script>

<template>
    <Grid
        as="ul"
        item-size="16rem"
        class="m-4 content-start">
        <li v-for="item in props.items" :key="item.uuid" class="min-w-0">
            <GridItem class="w-full text-left" interactive :selected="props.selectedUuid === item.uuid" :aria-label="item.prompt" :aria-pressed="props.selectedUuid === item.uuid" @click="emit('select', item.uuid)">
                <GridItemContent>
                    <ItemThumbnail :item="item" />
                </GridItemContent>

                <GridItemLabel variant="below" class="flex flex-col items-start gap-2">
                    <span class="line-clamp-2 break-words">{{ item.prompt }}</span>
                    <Badge :variant="item.status === 'failed' ? 'destructive' : 'secondary'" class="capitalize">
                        {{ item.status }}
                    </Badge>

                    <span class="text-xs text-foreground-muted">Estimate: {{ formatGenerationCost(item.estimatedCost) }}</span>
                    <span class="text-xs text-foreground-muted">Actual: {{ formatGenerationCost(item.actualCost) }}</span>
                </GridItemLabel>
            </GridItem>
        </li>
    </Grid>
</template>

<style></style>
