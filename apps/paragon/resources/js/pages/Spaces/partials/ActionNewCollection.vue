<script setup lang="ts">
import { Layers } from "@lucide/vue";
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
        <Layers aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">New Collection</span>
    </SpaceActionControl>
</template>

<style></style>
