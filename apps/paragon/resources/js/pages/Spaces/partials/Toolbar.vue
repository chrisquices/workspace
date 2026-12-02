<script setup lang="ts">
import {router} from "@inertiajs/vue3";
import {toastFirstValidationError} from "workspace-packages/inertia-helper";
import {queryParams} from "@/wayfinder";
import {ArrowDownAZ, ArrowUpAZ, ArrowUpDown, ChevronDown, Files, Grid2X2, List} from "@lucide/vue";
import {reactive} from "vue";
import {Badge} from "workspace-packages/ui/badge";
import {Button} from "workspace-packages/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuRadioGroup, DropdownMenuRadioItem} from "workspace-packages/ui/dropdown-menu";
import {Popover, PopoverContent, PopoverTrigger} from "workspace-packages/ui/popover";
import {Slider} from "workspace-packages/ui/slider";
import {TabsList, TabsTrigger} from "workspace-packages/ui/tabs";
import UtilityBar from "@/components/UtilityBar.vue";

const props = defineProps<{
  url: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
  viewMode: "grid" | "table"
  gridSize: number[]
  tableSize: number[]
}>();

const emit = defineEmits<{
  "update:gridSize": [value: number[]]
  "update:tableSize": [value: number[]]
}>();

const sorting = reactive({
  labels: {
    name: "Name",
    type: "Type",
    size: "Size",
    created_at: "Created",
  },

  apply(sortBy: typeof props.sortBy, sortDirection?: typeof props.sortDirection): void {
    let direction = sortDirection ?? props.sortDirection;

    if (sortDirection === undefined && sortBy === props.sortBy) {
      direction = direction === "asc" ? "desc" : "asc";
    }

    router.get(props.url + queryParams({
      mergeQuery: {
        sortBy: sortBy,
        sortDirection: direction,
      },
    }), {}, {
      only: ["items", "filters"],
      preserveState: true,
      preserveScroll: true,
      replace: true,

      onError: function (errors) {
        toastFirstValidationError(errors);
      },
    });
  },
});

defineExpose({
  apply: sorting.apply,
});
</script>

<template>
  <UtilityBar class="pr-6">

    <!-- Sort by -->
    <DropdownMenu>
      <DropdownMenuTrigger as-child>

        <!-- Sort by -->
        <Button variant="secondary" size="sm">
          <ArrowUpDown/>
          <span>Sort by</span>
          <span>{{ sorting.labels[props.sortBy] }}</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">

        <DropdownMenuRadioGroup :model-value="props.sortBy">
          <DropdownMenuRadioItem value="name" @select="sorting.apply('name', props.sortDirection)">
            <span>Name</span>
          </DropdownMenuRadioItem>

          <DropdownMenuRadioItem value="type" @select="sorting.apply('type', props.sortDirection)">
            <span>Type</span>
          </DropdownMenuRadioItem>

          <DropdownMenuRadioItem value="size" @select="sorting.apply('size', props.sortDirection)">
            <span>Size</span>
          </DropdownMenuRadioItem>

          <DropdownMenuRadioItem value="created_at" @select="sorting.apply('created_at', props.sortDirection)">
            <span>Created</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <!-- Sort direction -->
    <Button type="button" variant="secondary" size="sm" @click.exact="sorting.apply(props.sortBy)">
      <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>
      <ArrowUpAZ v-else/>
      <span class="sr-only">Sort direction</span>
      <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
    </Button>

    <!-- View options -->
    <Popover>
      <PopoverTrigger as-child>
        <Button type="button" variant="secondary" size="sm">
          <Grid2X2 v-if="props.viewMode === 'grid'" aria-hidden="true"/>
          <List v-else aria-hidden="true"/>
          <span>{{ props.viewMode === 'grid' ? 'Grid View' : 'Table View' }}</span>
          <ChevronDown aria-hidden="true"/>
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" class="w-48" aria-label="View options">
        <TabsList class="w-full" aria-label="View mode">
          <TabsTrigger value="grid">
            <Grid2X2 aria-hidden="true"/>
            <span>Grid</span>
          </TabsTrigger>
          <TabsTrigger value="table">
            <List aria-hidden="true"/>
            <span>Table</span>
          </TabsTrigger>
        </TabsList>

        <div class="grid gap-2 px-2 py-1">
          <span class="text-xs text-foreground-muted">Item size</span>
          <Slider
              v-if="props.viewMode === 'grid'"
              size="sm"
              :model-value="props.gridSize"
              :min="8"
              :max="20"
              :step="1"
              :thumb-attrs="{'aria-label': 'Grid item size'}"
              @update:model-value="emit('update:gridSize', $event ?? props.gridSize)" />
          <Slider
              v-else
              size="sm"
              :model-value="props.tableSize"
              :min="0"
              :max="6"
              :step="1"
              :thumb-attrs="{'aria-label': 'Table item size'}"
              @update:model-value="emit('update:tableSize', $event ?? props.tableSize)" />
        </div>
      </PopoverContent>
    </Popover>

    <!-- Show All Files -->
    <Button type="button" variant="secondary" size="sm" @click.exact="sorting.apply(props.sortBy)">
      <Files aria-hidden="true"/>
      <span>Show All Files</span>
    </Button>

  </UtilityBar>
</template>

<style></style>
