<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "../../utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div
        data-slot="sidebar-actions"
        data-sidebar="actions"
        :class="cn('flex shrink-0 items-center justify-between gap-2 px-4 py-4', props.class)"
    >
        <slot />
    </div>
</template>
