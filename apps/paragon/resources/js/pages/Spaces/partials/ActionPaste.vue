<script setup lang="ts">
import { computed } from "vue";
import { ClipboardPaste } from "@lucide/vue";
import { actionControls } from "@/pages/Spaces/partials/action-controls";

const props = defineProps<{
    type: keyof typeof actionControls
}>();

const emit = defineEmits<{ trigger: [] }>();

const control = computed(() => actionControls[props.type]);
</script>

<template>
    <component
        :is="control.component"
        :type="props.type === 'button' ? 'button' : undefined"
        @[control.event]="emit('trigger')">
        <ClipboardPaste aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Paste here</span>
    </component>
</template>

<style></style>
