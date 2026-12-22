<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { captionVariants } from "../caption/index.js";
import { cn } from "../../utils.js";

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
