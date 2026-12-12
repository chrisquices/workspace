<script setup lang="ts">
import { Sidebar } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";

const props = defineProps<{
    side?: "left" | "right"
    size?: "default" | "sm" | "icon"
}>();
</script>

<template>
    <Sidebar :side="props.side" :size="props.size" :class="[transparentSurface, props.side === 'right' ? 'border-l border-border' : 'border-r border-border']" collapsible="none">
        <slot />
    </Sidebar>
</template>
