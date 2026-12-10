<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import SpaceActionControl from "@/pages/Spaces/partials/SpaceActionControl.vue";
import type { actionControls } from "@/pages/Spaces/partials/action-controls";

const props = defineProps<{
    title: string
    tooltip: boolean
    type: keyof typeof actionControls
}>();

const emit = defineEmits<{ trigger: [] }>();
</script>

<template>
    <SpaceActionControl
        ref="spaceActionControl"
        key="space-action-control"
        v-bind="props"
        @trigger="emit('trigger')">
        <Trash2 aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Delete permanently</span>
    </SpaceActionControl>
</template>

<style></style>
