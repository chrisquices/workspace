<script setup lang="ts">
import { ArrowUp } from "@lucide/vue";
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
        <ArrowUp aria-hidden="true" />
        <span>Move Up</span>
    </ActionControl>
</template>

<style></style>
