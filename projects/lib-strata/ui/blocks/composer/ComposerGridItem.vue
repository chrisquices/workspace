<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { GridItem } from "../../primitives/grid/index.js";
import { cn } from "../../utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <GridItem :class="cn('w-24 shrink-0', props.class)">
        <slot />
    </GridItem>
</template>
