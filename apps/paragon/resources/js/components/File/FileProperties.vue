<script setup lang="ts">
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import ItemSectionHeading from "@/components/ItemSectionHeading.vue";

const props = defineProps<{
    entries: Record<string, string | number>
}>();
</script>

<template>
    <div class="flex flex-col gap-4">
        <ItemSectionHeading label="Properties" />
        <KeyValueList :entries="props.entries" />
    </div>
</template>
