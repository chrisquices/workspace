<script setup lang="ts">
import { Badge } from "workspace-packages/ui/badge";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import ItemThumbnail from "@/pages/Generations/partials/ItemThumbnail.vue";
import { formatGenerationCost } from "@/lib/generations";
import type { Generation } from "@/types/generation";

const props = defineProps<{
    generations: Generation[]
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
        <li v-for="generation in props.generations" :key="generation.uuid" class="min-w-0">
            <GridItem class="w-full text-left" interactive :selected="props.selectedUuid === generation.uuid" :aria-label="generation.prompt" :aria-pressed="props.selectedUuid === generation.uuid" @click="emit('select', generation.uuid)">
                <GridItemContent>
                    <ItemThumbnail :generation="generation" />
                </GridItemContent>

                <GridItemLabel variant="below" class="flex flex-col items-start gap-2">
                    <span class="line-clamp-2 break-words">{{ generation.prompt }}</span>
                    <Badge :variant="generation.status === 'failed' ? 'destructive' : 'secondary'" class="capitalize">
                        {{ generation.status }}
                    </Badge>

                    <span class="text-xs text-foreground-muted">Estimate: {{ formatGenerationCost(generation.estimatedCost) }}</span>
                    <span class="text-xs text-foreground-muted">Actual: {{ formatGenerationCost(generation.actualCost) }}</span>
                </GridItemLabel>
            </GridItem>
        </li>
    </Grid>
</template>

<style></style>
