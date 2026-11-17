<script setup lang="ts">
import { RotateCcw, Trash2 } from "@lucide/vue";
import { Badge } from "workspace-packages/ui/badge";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import ItemThumbnail from "@/pages/Generations/partials/ItemThumbnail.vue";
import { formatGenerationCost } from "@/lib/generations";
import type { Generation } from "@/types/generation";

const props = defineProps<{
    generations: Generation[]
    selectedUuid: string | null
    processingDelete: boolean
    processingRetry: boolean
}>();

const emit = defineEmits<{
    select: [uuid: string]
    retry: [generation: Generation]
    delete: [generation: Pick<Generation, "uuid" | "prompt" | "status">]
}>();
</script>

<template>
    <Grid
        as="ul"
        item-size="16rem"
        class="m-4 content-start">
        <li v-for="generation in props.generations" :key="generation.uuid" class="min-w-0">
            <ContextMenu>
                <ContextMenuTrigger as-child>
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
                </ContextMenuTrigger>

                <ContextMenuContent>
                    <ContextMenuLabelContainer>
                        <ContextMenuLabel>Generation</ContextMenuLabel>
                    </ContextMenuLabelContainer>

                    <ContextMenuItem :disabled="props.processingRetry" @select="emit('retry', generation)">
                        <RotateCcw aria-hidden="true" />
                        <span>Retry</span>
                    </ContextMenuItem>

                    <!-- Delete generation -->
                    <ContextMenuItem variant="destructive" :disabled="props.processingDelete" @select="emit('delete', { uuid: generation.uuid, prompt: generation.prompt, status: generation.status })">
                        <Trash2 aria-hidden="true" />
                        <span>Delete generation</span>
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        </li>
    </Grid>
</template>

<style></style>
