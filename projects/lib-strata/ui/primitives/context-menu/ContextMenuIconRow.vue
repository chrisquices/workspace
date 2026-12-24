<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "../../utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div
        data-slot="context-menu-icon-row"
        role="group"
        aria-label="Common actions"
        :class="cn('flex items-center gap-1 [&>[role=menuitem]]:justify-center [&>[role=menuitem]>span]:sr-only [&>[data-slot=context-menu-sub-trigger]>svg:last-child]:hidden', props.class)"
    >
        <slot />
    </div>
</template>
