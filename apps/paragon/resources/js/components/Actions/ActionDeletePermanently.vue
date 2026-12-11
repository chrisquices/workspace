<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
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
        <Trash2 aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Delete Permanently</span>
    </ActionControl>
</template>

<style></style>
