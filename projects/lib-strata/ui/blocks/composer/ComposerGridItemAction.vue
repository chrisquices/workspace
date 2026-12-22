<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { GridItemAction } from "../../primitives/grid/index.js";
import { cn } from "../../utils.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <GridItemAction :class="cn('[&>button]:rounded-full', props.class)">
        <slot />
    </GridItemAction>
</template>
