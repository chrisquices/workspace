<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- Trash is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia>
                <Trash2 class="size-10" />
            </EmptyMedia>

            <EmptyTitle>Trash is empty</EmptyTitle>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
