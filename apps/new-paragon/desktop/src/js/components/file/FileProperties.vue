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
            Type: props.selectedFile.type,
            ...(props.selectedFile.extension && { Format: props.selectedFile.extension.toUpperCase() }),
            Size: props.selectedFile.sizeFormatted ?? '—',
            ...(props.selectedFile.dimensions && { Dimensions: props.selectedFile.dimensions }),
            ...(props.selectedFile.durationFormatted && { Duration: props.selectedFile.durationFormatted }),
            Created: props.selectedFile.createdAtFormatted ?? '—',
        }" />
</template>

<style></style>
