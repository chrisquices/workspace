<script setup lang="ts">
import { Bot } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "@/components/primitives/action-control";

const props = defineProps<{
    title: string
    tooltip: boolean
    type: ActionControlType
}>();
</script>

<template>
    <ActionControl
        ref="actionControl"
        key="action-control"
        v-bind="props"
        disabled>
        <Bot aria-hidden="true" />
        <span>Open in Paragon Agent</span>
    </ActionControl>
</template>

<style></style>
