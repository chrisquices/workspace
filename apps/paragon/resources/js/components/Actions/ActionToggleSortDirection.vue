<script setup lang="ts">
import { ArrowDown, ArrowUp } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "workspace-packages/ui/action-control";
import type { ListingFilters } from "@/types/space";

const { direction, ...props } = defineProps<{
    direction: ListingFilters["sortDirection"]
    title: string
    tooltip: boolean
    type: ActionControlType
}>();

const emit = defineEmits<{ trigger: [direction: ListingFilters["sortDirection"]] }>();
</script>

<template>
    <ActionControl
        ref="actionControl"
        key="action-control"
        v-bind="props"
        @trigger="emit('trigger', direction === 'asc' ? 'desc' : 'asc')">
        <ArrowUp v-if="direction === 'asc'" aria-hidden="true" />
        <ArrowDown v-else aria-hidden="true" />
        <span>{{ direction === 'asc' ? 'Ascending' : 'Descending' }}</span>
    </ActionControl>
</template>

<style></style>
