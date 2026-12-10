<script setup lang="ts">
import { LibraryBig } from "@lucide/vue";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
</script>

<template>

    <!-- The folder is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia>
                <LibraryBig class="size-10" />
            </EmptyMedia>

            <EmptyTitle>The folder is empty</EmptyTitle>
        </EmptyHeader>
    </Empty>
</template>

<style></style>
