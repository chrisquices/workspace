<script setup lang="ts">
import { ClipboardPaste } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "@/components/primitives/action-control";
import { Kbd } from "@/components/primitives/kbd";

const { shortcut, ...props } = defineProps<{
    title: string
    shortcut?: string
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
        <ClipboardPaste aria-hidden="true" />
        <span>Paste Here</span>
        <Kbd v-if="shortcut">{{ shortcut }}</Kbd>
    </ActionControl>
</template>

<style></style>
