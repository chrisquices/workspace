<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <main :class="cn('bg-transparent text-foreground flex h-screen w-full flex-col overflow-hidden border-r border-4 border-surface', props.class)" data-slot="sidepanel">
        <slot />
    </main>
</template>

<style></style>
