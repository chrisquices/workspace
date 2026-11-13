<script setup lang="ts">
import { Search } from "@lucide/vue";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>
    <Empty>
        <EmptyHeader>
            <EmptyMedia>
                <Search class="size-10" />
            </EmptyMedia>
            <EmptyTitle>No files found</EmptyTitle>
            <EmptyDescription>No files match your search.</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>
