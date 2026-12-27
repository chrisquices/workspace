<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <aside :class="cn('bg-surface text-surface-foreground shrink-0 border-t border-surface backdrop-blur-xl', props.class)" data-slot="sidepanel-dock">
        <slot />
    </aside>
</template>

<style></style>
