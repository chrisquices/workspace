<script setup lang="ts">
import { Search } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";

const emit = defineEmits<{
    clear: []
}>();
</script>

<template>

    <!-- No files found -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia>
                <Search class="size-10" />
            </EmptyMedia>

            <EmptyTitle>No files found</EmptyTitle>
            <EmptyDescription>No files match your search.</EmptyDescription>
        </EmptyHeader>

        <EmptyContent>

            <!-- Clear Search -->
            <Button type="button" variant="secondary" size="default" @click.exact="emit('clear')">
                <span>Clear Search</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
