<script setup lang="ts">
import {router} from "@inertiajs/vue3";
import {toastFirstValidationError} from "workspace-packages/inertia-helper";
import {queryParams} from "@/wayfinder";
import {ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Files} from "@lucide/vue";
import {reactive} from "vue";
import {Badge} from "workspace-packages/ui/badge";
import {Button} from "workspace-packages/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuRadioGroup, DropdownMenuRadioItem} from "workspace-packages/ui/dropdown-menu";
import UtilityBar from "@/components/UtilityBar.vue";

const props = defineProps<{
  url: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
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
        <Button variant="secondary" size="xs" class="rounded-full">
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
    <Button type="button" variant="secondary" size="xs" class="rounded-full" @click.exact="sorting.apply(props.sortBy)">
      <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>
      <ArrowUpAZ v-else/>
      <span class="sr-only">Sort direction</span>
      <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
    </Button>

    <!-- Show All Files -->
    <Button type="button" variant="secondary" size="xs" class="rounded-full" @click.exact="sorting.apply(props.sortBy)">
      <Files aria-hidden="true"/>
      <span>Show All Files</span>
    </Button>

  </UtilityBar>
</template>

<style></style>
