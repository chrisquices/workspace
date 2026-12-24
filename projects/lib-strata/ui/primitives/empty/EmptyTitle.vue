<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "#ui/utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div
        data-slot="empty-title"
        :class="cn('text-md font-medium', props.class)"
    >
        <slot />
    </div>
</template>
