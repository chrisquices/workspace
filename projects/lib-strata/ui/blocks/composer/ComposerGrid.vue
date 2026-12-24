<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { GridVariants } from "#ui/primitives/grid/index.js";
import { Grid } from "#ui/primitives/grid/index.js";
import { cn } from "#ui/utils.js";

const props = withDefaults(defineProps<{
    class?: HTMLAttributes["class"]
    gap?: GridVariants["gap"]
}>(), {
    gap: "sm",
});
</script>

<template>
    <Grid
        data-slot="composer-grid"
        :gap="props.gap"
        :class="cn('order-first flex w-full overflow-x-auto px-3 pt-3 pb-2.5 text-sm font-medium text-foreground-muted', props.class)"
    >
        <slot />
    </Grid>
</template>
