<script setup lang="ts">
import {Grid2X2, List} from "@lucide/vue";
import {Button} from "workspace-packages/ui/button";
import {Caption} from "workspace-packages/ui/caption";
import {Slider} from "workspace-packages/ui/slider";
import {Tooltip, TooltipContent, TooltipTrigger} from "workspace-packages/ui/tooltip";
import UtilityBar from "@/components/UtilityBar.vue";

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
  <UtilityBar>
    <Tooltip>
      <TooltipTrigger as-child>
        <Caption>{{ props.itemCount }} items</Caption>
      </TooltipTrigger>

      <TooltipContent>Items</TooltipContent>
    </Tooltip>

    <Tooltip>
      <TooltipTrigger as-child>
        <Button type="button" variant="ghost" size="xs" class="rounded-full" title="Toggle view mode" aria-label="Toggle view mode" @click.exact="emit('update:viewMode', props.viewMode === 'grid' ? 'table' : 'grid')">
          <Grid2X2 v-if="props.viewMode === 'grid'"/>
          <List v-else/>
          <span class="sr-only">Toggle view mode</span>
        </Button>
      </TooltipTrigger>

      <TooltipContent>Toggle view mode</TooltipContent>
    </Tooltip>

    <Tooltip>
      <TooltipTrigger as-child>
        <Slider v-if="props.viewMode === 'grid'" size="sm" class="w-20" :model-value="props.gridSize" :min="8" :max="20" :step="1" @update:model-value="emit('update:gridSize', $event ?? props.gridSize)"/>
        <Slider v-else size="sm" class="w-20" :model-value="props.tableSize" :min="0" :max="6" :step="1" @update:model-value="emit('update:tableSize', $event ?? props.tableSize)"/>
      </TooltipTrigger>

      <TooltipContent>Item size</TooltipContent>
    </Tooltip>
  </UtilityBar>
</template>

<style></style>
