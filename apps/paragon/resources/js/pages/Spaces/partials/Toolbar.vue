<script setup lang="ts">
import {router} from "@inertiajs/vue3";
import {toastFirstValidationError} from "workspace-packages/inertia-helper";
import {queryParams} from "@/wayfinder";
import {ArrowDownAZ, ArrowUpAZ, ArrowUpDown} from "@lucide/vue";
import {reactive, useTemplateRef} from "vue";
import Search from "@/pages/Spaces/partials/Search.vue";
import {Badge} from "workspace-packages/ui/badge";
import {Button} from "workspace-packages/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuRadioGroup, DropdownMenuRadioItem} from "workspace-packages/ui/dropdown-menu";
import UtilityBar from "@/components/UtilityBar.vue";

const props = defineProps<{
  url: string;
  search: string;
  sortBy: "name" | "type" | "size" | "created_at";
  sortDirection: "asc" | "desc";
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

// region --- Search ---------------------------------------------------------------------------------------------------
const search = useTemplateRef<InstanceType<typeof Search>>("search");
// endregion

defineExpose({
  apply: sorting.apply,
  search: search,
});
</script>

<template>
  <UtilityBar>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Badge as-child variant="ghost" size="default">
          <Button type="button" variant="ghost" size="sm" class="rounded-full">
            <ArrowUpDown/>
            <span>Sort by</span>
            <span>{{ sorting.labels[props.sortBy] }}</span>
          </Button>
        </Badge>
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

    <Badge as-child variant="ghost" size="default">
      <Button type="button" variant="ghost" size="sm" class="rounded-full" @click="sorting.apply(props.sortBy)">
        <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>
        <ArrowUpAZ v-else/>
        <span class="sr-only">Sort direction</span>
        <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
      </Button>
    </Badge>
    <Search ref="search" :url="props.url" :search="props.search"/>
  </UtilityBar>
</template>
