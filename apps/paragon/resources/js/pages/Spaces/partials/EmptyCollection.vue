<script setup lang="ts">
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- The collection is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyTitle>The collection is empty</EmptyTitle>
            <EmptyDescription>Import files to get started</EmptyDescription>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
