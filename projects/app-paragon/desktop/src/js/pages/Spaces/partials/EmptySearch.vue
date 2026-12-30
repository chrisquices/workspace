<script setup lang="ts">
import { Search } from "@lucide/vue";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/primitives/empty";
import ActionClearFilters from "@/components/blocks/actions/ActionClearFilters.vue";
import ActionClearSearch from "@/components/blocks/actions/ActionClearSearch.vue";

const props = defineProps<{
    isFiltered: boolean
}>();

const emit = defineEmits<{
    clear: []
}>();
</script>

<template>

    <!-- No Files Found -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Search aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>No Files Found</EmptyTitle>
            <EmptyDescription>{{ props.isFiltered ? 'No files match the current filters.' : 'No files match your search.' }}</EmptyDescription>
        </EmptyHeader>

        <EmptyContent>

            <!-- Clear Search -->
            <ActionClearSearch
                v-if="!props.isFiltered"
                ref="actionClearSearch"
                key="action-clear-search"
                type="button"
                variant="secondary"
                size="default"
                title="Clear Search"
                :tooltip="false"
                @trigger="emit('clear')" />

            <!-- Clear Filters -->
            <ActionClearFilters
                v-if="props.isFiltered"
                ref="actionClearFilters"
                key="action-clear-filters"
                type="button"
                variant="secondary"
                size="default"
                title="Clear Filters"
                :tooltip="false"
                @trigger="emit('clear')" />
        </EmptyContent>
    </Empty>
</template>

<style></style>
