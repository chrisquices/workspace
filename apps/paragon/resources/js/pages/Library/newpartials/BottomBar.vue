<script setup lang="ts">
import {Link} from "@inertiajs/vue3";
import {Grid2X2, List} from "@lucide/vue";
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from "workspace-packages/ui/breadcrumb";
import {Button} from "workspace-packages/ui/button";
import {Caption} from "workspace-packages/ui/caption";
import {Slider} from "workspace-packages/ui/slider";
import {Spacer} from "workspace-packages/ui/spacer";
import {Tooltip, TooltipContent, TooltipTrigger} from "workspace-packages/ui/tooltip";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";

const props = defineProps<{
  breadcrumbs: BreadcrumbItemData[]
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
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
  <div class="relative z-10 flex h-topbar-height-xs shrink-0 items-center justify-end gap-2 px-4">
    <Breadcrumb>
      <BreadcrumbList class="text-xs">
        <template v-for="breadcrumb in props.breadcrumbs.slice(0, -1)" :key="String(breadcrumb.href)">
          <BreadcrumbItem>
            <BreadcrumbLink as-child>
              <Link :href="breadcrumb.href" view-transition prefetch cache-tags="library" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}">{{ breadcrumb.title }}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>

          <BreadcrumbSeparator/>
        </template>

        <BreadcrumbItem>
          <BreadcrumbPage>{{ props.breadcrumbs.at(-1)?.title }}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>

    <!-- Spacer -->
    <Spacer side="left"/>

    <!-- Items -->
    <Tooltip>
      <TooltipTrigger as-child>
        <Caption class="text-foreground">{{ props.itemCount }} items</Caption>
      </TooltipTrigger>

      <TooltipContent>Items</TooltipContent>
    </Tooltip>

    <!-- Toggle view mode -->
    <Tooltip>
      <TooltipTrigger as-child>
        <Button type="button" variant="ghost" size="xs" class="rounded-full" title="Toggle view mode" aria-label="Toggle view mode" @click.exact="emit('update:viewMode', props.viewMode === 'grid' ? 'table' : 'grid')">
          <Grid2X2 v-if="props.viewMode === 'grid'"/>
          <List v-else/>
          <span>Toggle view mode</span>
        </Button>
      </TooltipTrigger>

      <TooltipContent>Toggle view mode</TooltipContent>
    </Tooltip>

    <!-- Item size -->
    <Tooltip>
      <TooltipTrigger as-child>
        <Slider v-if="props.viewMode === 'grid'" size="sm" class="w-20" :model-value="props.gridSize" :min="8" :max="20" :step="1" @update:model-value="emit('update:gridSize', $event ?? props.gridSize)"/>
        <Slider v-else size="sm" class="w-20" :model-value="props.tableSize" :min="0" :max="6" :step="1" @update:model-value="emit('update:tableSize', $event ?? props.tableSize)"/>
      </TooltipTrigger>

      <TooltipContent>Item size</TooltipContent>
    </Tooltip>
  </div>
</template>

<style></style>
