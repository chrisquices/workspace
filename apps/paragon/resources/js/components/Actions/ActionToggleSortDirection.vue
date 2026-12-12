<script setup lang="ts">
import { ArrowDown, ArrowUp } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "workspace-packages/ui/action-control";
import type { SortDirection } from "workspace-packages/utilities/sort";

const { direction, ...props } = defineProps<{
    direction: SortDirection
    title: string
    tooltip: boolean
    type: ActionControlType
}>();

const emit = defineEmits<{ trigger: [direction: SortDirection] }>();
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
