<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <section :class="cn('min-w-0 space-y-2', props.class)" data-slot="sidepanel-section">
        <slot />
    </section>
</template>

<style></style>
