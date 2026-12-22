<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue";
import { cn } from "../../utils.js";

const props = defineProps<{
    icon: Component
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div data-slot="sidebar-header-title" data-sidebar="header-title" :class="cn('flex min-w-0 items-center gap-2', props.class)">
        <component :is="props.icon" class="text-foreground-muted" aria-hidden="true" />
        <h2 class="min-w-0 text-sm"><slot /></h2>
    </div>
</template>
