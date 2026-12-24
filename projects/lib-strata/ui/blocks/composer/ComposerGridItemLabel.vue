<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { GridItemLabelVariants } from "#ui/primitives/grid/index.js";
import { GridItemLabel } from "#ui/primitives/grid/index.js";
import { cn } from "#ui/utils.js";

const props = withDefaults(defineProps<{
    class?: HTMLAttributes["class"]
    name?: string
    variant?: GridItemLabelVariants["variant"]
}>(), {
    variant: "overlay",
});
</script>

<template>
    <GridItemLabel
        :name="props.name"
        :variant="props.variant"
        :class="cn('text-xs font-medium', props.class)"
    >
        <slot />
    </GridItemLabel>
</template>
