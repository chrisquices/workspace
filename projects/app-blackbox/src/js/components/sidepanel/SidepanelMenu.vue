<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <nav
        :class="cn(
            'flex min-w-0 shrink-0 items-center border-b border-topbar-border px-4 h-topbar-height',
            props.class,
        )"
        data-slot="sidepanel-menu">
        <slot />
    </nav>
</template>

<style></style>
