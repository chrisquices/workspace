<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <header
        :class="cn(
            'flex flex-wrap items-center gap-x-4 border-b border-topbar-border px-4 h-topbar-height',
            props.class,
        )"
        data-slot="sidepanel-header">
        <slot />
    </header>
</template>

<style></style>
