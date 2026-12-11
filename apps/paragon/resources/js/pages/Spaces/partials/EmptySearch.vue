<script setup lang="ts">
import { Search } from "@lucide/vue";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import ActionClearFilters from "@/components/Actions/ActionClearFilters.vue";
import ActionClearSearch from "@/components/Actions/ActionClearSearch.vue";

const props = defineProps<{
    isFiltered: boolean
}>();

const emit = defineEmits<{
    clear: []
}>();
</script>

<template>

    <!-- No files found -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Search aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>No files found</EmptyTitle>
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
