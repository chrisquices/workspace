<script setup lang="ts">
import { Grid2X2, List } from "@lucide/vue";
import { Slider } from "workspace-packages/ui/slider";
import { TabsList, TabsTrigger } from "workspace-packages/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{
    itemCount: number
    viewMode: "grid" | "table"
    gridSize: number[]
    tableSize: number[]
}>();

const emit = defineEmits<{
    "update:gridSize": [value: number[]]
    "update:tableSize": [value: number[]]
}>();
</script>

<template>
    <footer class="flex h-header-height-sm shrink-0 items-center justify-between gap-3 border-t border-border px-4">
        <span class="whitespace-nowrap text-xs text-foreground-muted">{{ props.itemCount }} items</span>

        <div class="flex shrink-0 items-center gap-2">
            <!-- View mode -->
            <TabsList aria-label="View mode">
                <!-- Grid view -->
                <TabsTrigger value="grid" title="Grid View"><Grid2X2 aria-hidden="true" /><span class="sr-only">Grid View</span></TabsTrigger>
                <!-- Table view -->
                <TabsTrigger value="table" title="Table View"><List aria-hidden="true" /><span class="sr-only">Table View</span></TabsTrigger>
            </TabsList>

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
