<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "#ui/utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <p
        data-slot="card-description"
        :class="cn('text-foreground-muted text-sm', props.class)"
    >
        <slot />
    </p>
</template>
