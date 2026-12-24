<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { GridItemLabelVariants } from "#ui/primitives/grid/index.js";
import { cn } from "#ui/utils.js";
import { gridItemLabelVariants } from "#ui/primitives/grid/index.js";
import { TruncateMiddle } from "#ui/primitives/truncate-middle/index.js";

interface Props {
    class?: HTMLAttributes["class"]
    name?: string
    variant?: GridItemLabelVariants["variant"]
}

const props = withDefaults(defineProps<Props>(), {
    name: "",
    variant: "overlay",
});
</script>

<template>
    <div
        data-slot="grid-item-label"
        :data-variant="props.variant"
        :class="cn(gridItemLabelVariants({ variant: props.variant }), props.class)"
    >
        <slot>
            <TruncateMiddle class="w-full" optimize>{{ props.name }}</TruncateMiddle>
        </slot>
    </div>
</template>
