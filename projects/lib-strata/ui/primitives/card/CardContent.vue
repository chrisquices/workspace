<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "#ui/utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <div
        data-slot="card-content"
        :class="cn('px-4 gap-4 grid grid-cols-1', props.class)"
    >
        <slot />
    </div>
</template>
