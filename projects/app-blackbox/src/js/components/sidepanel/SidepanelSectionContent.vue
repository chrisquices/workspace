<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div :class="cn('min-w-0 space-y-2', props.class)" data-slot="sidepanel-section-content">
        <slot />
    </div>
</template>

<style></style>
