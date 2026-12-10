<script setup lang="ts">
import { Search } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";

const props = defineProps<{
    isFiltered?: boolean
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

            <!-- Clear Filters -->
            <Button v-if="props.isFiltered" type="button" variant="secondary" size="default" @click.exact="emit('clear')">
                <span>Clear Filters</span>
            </Button>

            <!-- Clear Search -->
            <Button v-else type="button" variant="secondary" size="default" @click.exact="emit('clear')">
                <span>Clear Search</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
