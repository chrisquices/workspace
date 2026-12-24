<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { captionVariants } from "#ui/primitives/caption/index.js";
import { cn } from "#ui/utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <legend
        data-slot="field-legend"
        :class="cn(captionVariants(), 'mb-3', props.class)"
    >
        <slot />
    </legend>
</template>
