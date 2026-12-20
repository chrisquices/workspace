<script setup lang="ts">
import { X } from "@lucide/vue";
import { ActionControl, type ActionControlType } from "@/components/primitives/action-control";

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
        title="Clear Search"
        @trigger="emit('trigger')">
        <X aria-hidden="true" />
        <span>Clear Search</span>
    </ActionControl>
</template>

<style></style>
