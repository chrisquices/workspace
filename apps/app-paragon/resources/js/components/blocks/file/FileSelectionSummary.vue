<script setup lang="ts">
import { KeyValueList } from "@/components/primitives/key-value-list";

const props = defineProps<{
    summary: Record<string, string | number>
}>();
</script>

<template>

    <!-- File selection summary -->
    <KeyValueList class="[&_dt]:first-letter:uppercase" :entries="props.summary" />
</template>

<style></style>
