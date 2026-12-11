<script setup lang="ts">
import { ClipboardPaste } from "@lucide/vue";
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
        <ClipboardPaste aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Paste Here</span>
    </SpaceActionControl>
</template>

<style></style>
