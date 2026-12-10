<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- Trash is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Trash2 aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>Trash is empty</EmptyTitle>
            <EmptyDescription>Files and folders deleted from this space appear here.</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
