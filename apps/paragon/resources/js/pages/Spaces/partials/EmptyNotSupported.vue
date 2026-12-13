<script setup lang="ts">
import { Monitor } from "@lucide/vue";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- Not supported -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Monitor aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>Not supported</EmptyTitle>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
