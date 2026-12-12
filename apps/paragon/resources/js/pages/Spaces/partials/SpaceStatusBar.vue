<script setup lang="ts">
import { Files } from "@lucide/vue";
import { computed, reactive, shallowRef } from "vue";
import { router } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Slider } from "workspace-packages/ui/slider";
import ActionToggleSortDirection from "@/components/Actions/ActionToggleSortDirection.vue";
import DropdownMenuFileTypes from "@/pages/Spaces/partials/DropdownMenuFileTypes.vue";
import DropdownMenuSortBy from "@/pages/Spaces/partials/DropdownMenuSortBy.vue";
import type { ListingFilters } from "@/types/space";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    sortBy: ListingFilters["sortBy"]
    sortDirection: ListingFilters["sortDirection"]
    types: string[]
    itemCount: number
    gridSize: number[]
}>();

const emit = defineEmits<{ "update:gridSize": [size: number[]] }>();

const listing = reactive({
    pending: shallowRef<ListingFilters | null>(null),

    apply(changes: Partial<ListingFilters>): void {
        const current = listing.pending ?? props;
        const requested = {
            sortBy: changes.sortBy ?? current.sortBy,
            sortDirection: changes.sortDirection ?? current.sortDirection,
            types: changes.types ?? current.types,
        };

        listing.pending = requested;
        const query = queryParams({
            mergeQuery: requested,
        });

        router.get(window.location.pathname + query, {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onError: toastFirstValidationError,

            onFinish: function () {
                if (listing.pending === requested) {
                    listing.pending = null;
                }
            },
        });
    },
});

const filters = computed(() => listing.pending ?? props);
</script>

<template>
    <footer class="flex h-header-height-sm shrink-0 items-center gap-2 border-t border-border px-4">
        <div class="flex min-w-0 items-center gap-2">
            <span class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-foreground-subtle">
                <Files aria-hidden="true" />
                {{ props.itemCount }} {{ props.itemCount === 1 ? 'item' : 'items' }}
            </span>

            <div class="scrollbar-none flex min-w-0 items-center gap-1 overflow-x-auto py-1">

                <!-- Filter by file type -->
                <DropdownMenuFileTypes
                    ref="dropdownMenuFileTypes"
                    key="dropdown-menu-file-types"
                    :types="filters.types"
                    @update:types="listing.apply({ types: $event })" />

                <!-- Sort by -->
                <DropdownMenuSortBy
                    ref="dropdownMenuSortBy"
                    key="dropdown-menu-sort-by"
                    :sort-by="filters.sortBy"
                    @update:sort-by="listing.apply({ sortBy: $event })" />

                <!-- Toggle sort direction -->
                <ActionToggleSortDirection
                    ref="actionToggleSortDirection"
                    key="action-toggle-sort-direction"
                    type="button"
                    variant="ghost"
                    variant-on-hover="ghost"
                    size="xs"
                    class="rounded-full text-foreground-subtle"
                    title="Toggle sort direction"
                    :tooltip="false"
                    :direction="filters.sortDirection"
                    @trigger="listing.apply({ sortDirection: $event })" />
            </div>
        </div>

        <!-- Grid item size -->
        <Slider
            size="sm"
            class="ms-auto w-28 shrink-0"
            :model-value="props.gridSize"
            :thumb-attrs="{ 'aria-label': 'Grid item size' }"
            :min="8"
            :max="20"
            :step="1"
            @update:model-value="emit('update:gridSize', $event ?? props.gridSize)" />
    </footer>
</template>

<style></style>
