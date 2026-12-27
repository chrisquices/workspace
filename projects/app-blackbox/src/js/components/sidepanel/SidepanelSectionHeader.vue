<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <header :class="cn('flex min-w-0 items-center justify-between gap-2', props.class)" data-slot="sidepanel-section-header">
        <slot />
    </header>
</template>

<style></style>
