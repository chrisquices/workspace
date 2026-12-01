<script setup lang="ts">
import { Grid2X2, List } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { Slider } from "workspace-packages/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{
    itemCount: number
    viewMode: "grid" | "table"
    gridSize: number[]
    tableSize: number[]
}>();

const emit = defineEmits<{
    "update:viewMode": [value: "grid" | "table"]
    "update:gridSize": [value: number[]]
    "update:tableSize": [value: number[]]
}>();
</script>

<template>
    <footer class="flex h-header-height-xs shrink-0 items-center justify-between gap-3 border-t border-border-faint bg-topbar px-3 solid-surface noise-texture">
        <Caption class="whitespace-nowrap">{{ props.itemCount }} items</Caption>

        <div class="flex shrink-0 items-center gap-2">
            <!-- Toggle view mode -->
            <Tooltip>
                <TooltipTrigger as-child>
                    <Button type="button" variant="ghost" size="icon-xs" class="rounded-full" @click.exact="emit('update:viewMode', props.viewMode === 'grid' ? 'table' : 'grid')">
                        <Grid2X2 v-if="props.viewMode === 'grid'" aria-hidden="true" />
                        <List v-else aria-hidden="true" />
                        <span class="sr-only">Toggle view mode</span>
                    </Button>
                </TooltipTrigger>

                <TooltipContent>Toggle view mode</TooltipContent>
            </Tooltip>

            <!-- Item size -->
            <Tooltip>
                <TooltipTrigger as-child>
                    <Slider v-if="props.viewMode === 'grid'" size="sm" class="w-20" :model-value="props.gridSize" :min="8" :max="20" :step="1" @update:model-value="emit('update:gridSize', $event ?? props.gridSize)" />

                    <Slider v-else size="sm" class="w-20" :model-value="props.tableSize" :min="0" :max="6" :step="1" @update:model-value="emit('update:tableSize', $event ?? props.tableSize)" />
                </TooltipTrigger>

                <TooltipContent>Item size</TooltipContent>
            </Tooltip>
        </div>
    </footer>
</template>

<style></style>
