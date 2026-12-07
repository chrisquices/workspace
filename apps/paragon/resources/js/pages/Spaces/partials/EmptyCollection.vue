<script setup lang="ts">
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- The collection is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyTitle>The collection is empty</EmptyTitle>
            <EmptyDescription>Create or import a folder to get started. Files are stored inside folders.</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
