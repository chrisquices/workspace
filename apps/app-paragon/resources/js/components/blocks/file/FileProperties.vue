<script setup lang="ts">
import { KeyValueList } from "@/components/primitives/key-value-list";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    selectedFile: Pick<SpaceItem, "name"> & Partial<Pick<SpaceItem, "metadata">>
}>();
</script>

<template>

    <!-- File properties -->
    <KeyValueList class="[&_dt]:first-letter:uppercase" :entries="props.selectedFile.metadata ?? { Name: props.selectedFile.name }" />
</template>

<style></style>
