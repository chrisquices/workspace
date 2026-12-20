<script setup lang="ts">
import { SquareCheck } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "@/components/primitives/action-control";

const props = defineProps<{
    title: string
    tooltip: boolean
    type: ActionControlType
}>();

const emit = defineEmits<{ trigger: [] }>();
</script>

<template>
    <ActionControl
        ref="actionControl"
        key="action-control"
        v-bind="props"
        @trigger="emit('trigger')">
        <SquareCheck aria-hidden="true" />
        <span>Select all</span>
    </ActionControl>
</template>

<style></style>
