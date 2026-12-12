<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "workspace-packages/ui/utils";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <footer :class="cn('flex h-header-height-sm shrink-0 items-center gap-2 border-t border-border px-4', props.class)" data-slot="bottom-bar">
        <slot />
    </footer>
</template>

<style></style>
