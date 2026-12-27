<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <h1 :class="cn('min-w-0 flex-1 truncate text-lg font-semibold', props.class)" data-slot="sidepanel-title">
        <slot />
    </h1>
</template>

<style></style>
