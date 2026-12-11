<script setup lang="ts">
import { X } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "workspace-packages/ui/action-control";

const props = defineProps<{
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
        title="Clear Filters"
        @trigger="emit('trigger')">
        <X aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Clear Filters</span>
    </ActionControl>
</template>

<style></style>
