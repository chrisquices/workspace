<script setup lang="ts">
import { computed } from "vue";
import { FolderUp } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { ContextMenuItem } from "workspace-packages/ui/context-menu";
import { DropdownMenuItem } from "workspace-packages/ui/dropdown-menu";

const controls = {
    button: {
        component: Button,
        event: "click",
    },
    dropdownMenuItem: {
        component: DropdownMenuItem,
        event: "select",
    },
    contextMenuItem: {
        component: ContextMenuItem,
        event: "select",
    },
} as const;

const props = defineProps<{
    type: keyof typeof controls
}>();

const emit = defineEmits<{ trigger: [] }>();

const control = computed(() => controls[props.type]);
</script>

<template>
    <component
        :is="control.component"
        :type="props.type === 'button' ? 'button' : undefined"
        @[control.event]="emit('trigger')">
        <FolderUp aria-hidden="true" />
        <span class="[[data-slot=button][data-size^=icon]_&]:sr-only">Upload Folder</span>
    </component>
</template>

<style></style>
