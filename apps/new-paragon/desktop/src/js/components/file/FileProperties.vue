<script setup lang="ts">
import { KeyValueList } from "@/components/primitives/key-value-list";
import type { SpaceItem } from "@/pages/Spaces/space-browser";

const props = defineProps<{
    selectedFile: SpaceItem
}>();
</script>

<template>

    <!-- File properties -->
    <KeyValueList class="[&_dt]:first-letter:uppercase" :entries="{
            Name: props.selectedFile.name,
            Type: props.selectedFile.extension.toUpperCase() || props.selectedFile.type,
            Size: props.selectedFile.sizeFormatted ?? '—',
            Created: props.selectedFile.createdAtFormatted ?? '—',
        }" />
</template>

<style></style>
