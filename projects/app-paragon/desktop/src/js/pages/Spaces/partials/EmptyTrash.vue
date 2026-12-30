<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/primitives/empty";
</script>

<template>

    <!-- Trash is Empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Trash2 aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>Trash is Empty</EmptyTitle>
            <EmptyDescription>Files and folders deleted from this space appear here.</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
