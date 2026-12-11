<script setup lang="ts">
import { ClipboardPaste } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "workspace-packages/ui/action-control";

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
        <ClipboardPaste aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Paste Here</span>
    </ActionControl>
</template>

<style></style>
