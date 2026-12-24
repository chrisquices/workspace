<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { ScrollArea } from "#ui/primitives/scroll-area/index.js";
import { cn } from "#ui/utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <ScrollArea
        data-slot="sidebar-content"
        data-sidebar="content"
        class="min-h-0 min-w-0 flex-1 overflow-hidden"
    >
        <div :class="cn('flex min-w-0 flex-1 flex-col', props.class)">
            <slot />
        </div>
    </ScrollArea>
</template>

<style scoped>
[data-sidebar="content"] > :deep([data-slot="scroll-area-viewport"]) {
    overscroll-behavior-y: contain;
}

[data-sidebar="content"] > :deep([data-slot="scroll-area-viewport"] > div) {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    min-width: 0 !important;
}

[data-collapsible="icon"] [data-sidebar="content"] > :deep([data-slot="scroll-area-viewport"]) {
    overflow: hidden !important;
}

[data-collapsible="icon"] [data-sidebar="content"] > :deep([data-slot="scroll-area-scrollbar"]) {
    display: none;
}
</style>
