<script setup lang="ts">
import { KeyValueList } from "workspace-packages/ui/key-value-list";

const props = defineProps<{
    properties: Record<string, string | number>
}>();
</script>

<template>

    <!-- File properties -->
    <KeyValueList class="[&_dt]:first-letter:uppercase" :entries="props.properties" />
</template>

<style></style>
