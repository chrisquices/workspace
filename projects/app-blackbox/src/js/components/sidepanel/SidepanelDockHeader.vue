<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <header :class="cn('flex h-topbar-height min-w-0 items-center gap-2 px-4', props.class)" data-slot="sidepanel-dock-header">
        <slot />
    </header>
</template>

<style></style>
