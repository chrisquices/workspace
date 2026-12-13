<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- Trash Is Empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Trash2 aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>Trash Is Empty</EmptyTitle>
            <EmptyDescription>Files and folders deleted from this space appear here.</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
