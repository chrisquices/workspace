<script setup lang="ts">
import { Info } from "@lucide/vue";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/primitives/empty";
</script>

<template>

    <!-- Nothing Selected -->
    <Empty class="px-0!">
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Info aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>Nothing Selected</EmptyTitle>
            <EmptyDescription>Select a file to view its details.</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
