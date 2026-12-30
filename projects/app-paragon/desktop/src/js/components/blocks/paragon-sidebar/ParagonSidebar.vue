<script setup lang="ts">
import { Sidebar } from "@/components/primitives/sidebar";
import { transparentSurface } from "@/lib/ui";

const props = defineProps<{
    side?: "left" | "right"
    size?: "default" | "sm" | "icon"
}>();
</script>

<template>
    <Sidebar :size="props.size" :side="props.side" :class="[transparentSurface, props.side === 'right' ? 'border-l border-border' : 'border-r border-border']" collapsible="none">
        <slot />
    </Sidebar>
</template>

<style></style>
