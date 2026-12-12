<script setup lang="ts">
import { computed, reactive, shallowRef } from "vue";
import { router } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import ActionToggleSortDirection from "@/components/Actions/ActionToggleSortDirection.vue";
import DropdownMenuFileTypes from "@/pages/Spaces/partials/DropdownMenuFileTypes.vue";
import DropdownMenuSortBy from "@/pages/Spaces/partials/DropdownMenuSortBy.vue";
import type { ListingFilters } from "@/types/space";
import { queryParams } from "@/wayfinder";

const props = defineProps<ListingFilters>();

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
</template>

<style></style>
