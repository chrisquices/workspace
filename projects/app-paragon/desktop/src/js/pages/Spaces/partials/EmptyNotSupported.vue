<script setup lang="ts">
import { Monitor } from "@lucide/vue";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/primitives/empty";
</script>

<template>

    <!-- Not Supported -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Monitor aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>Not Supported</EmptyTitle>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
