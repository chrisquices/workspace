<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <p :class="cn('order-last w-full min-w-0 truncate text-sm text-foreground-muted', props.class)" data-slot="sidepanel-description">
        <slot />
    </p>
</template>

<style></style>
