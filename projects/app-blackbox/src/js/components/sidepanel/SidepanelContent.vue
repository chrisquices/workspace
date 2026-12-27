<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <section :class="cn('min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5', props.class)" data-slot="sidepanel-content">
        <slot />
    </section>
</template>

<style></style>
