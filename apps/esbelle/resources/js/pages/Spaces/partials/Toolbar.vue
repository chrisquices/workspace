<script setup lang="ts">
import { router } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { queryParams } from "@/wayfinder";
import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Grid2X2, List } from "@lucide/vue";
import { reactive } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "workspace-packages/ui/dropdown-menu";
import { Slider } from "workspace-packages/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import UtilityBar from "@/components/UtilityBar.vue";

const props = defineProps<{
    url: string
    itemCount: number
    viewMode: "grid" | "table"
    gridSize: number[]
    tableSize: number[]
    sortBy: "name" | "type" | "size" | "created_at"
    sortDirection: "asc" | "desc"
}>();

const emit = defineEmits<{
    "update:viewMode": [value: "grid" | "table"]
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
                <Badge as-child variant="ghost" size="default">
                    <Button type="button" variant="ghost" size="sm" class="rounded-full">
                        <ArrowUpDown />
                        <span class="sr-only">Sort by</span>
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

        <!-- Sort direction -->
        <Badge as-child variant="ghost" size="default">

            <!-- Sort direction -->
            <Button type="button" variant="ghost" size="sm" class="rounded-full" @click.exact="sorting.apply(props.sortBy)">
                <ArrowDownAZ v-if="props.sortDirection === 'asc'" />
                <ArrowUpAZ v-else />
                <span class="sr-only">Sort direction</span>
                <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
            </Button>
        </Badge>

        <Caption class="ml-auto whitespace-nowrap">{{ props.itemCount }} items</Caption>

        <!-- Toggle view mode -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="xs" class="rounded-full" title="Toggle view mode" aria-label="Toggle view mode" @click.exact="emit('update:viewMode', props.viewMode === 'grid' ? 'table' : 'grid')">
                    <Grid2X2 v-if="props.viewMode === 'grid'" />
                    <List v-else />
                    <span>Toggle view mode</span>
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
    </UtilityBar>
</template>

<style></style>
