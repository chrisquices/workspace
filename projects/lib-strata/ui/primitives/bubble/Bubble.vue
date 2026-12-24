<script lang='ts' setup>
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { BubbleVariants } from "#ui/primitives/bubble/index.js";
import { Primitive } from "reka-ui";
import { cn } from "#ui/utils.js";
import { bubbleVariants } from "#ui/primitives/bubble/index.js";

interface Props extends PrimitiveProps {
    variant?: BubbleVariants["variant"]
    align?: "start" | "end"
    class?: HTMLAttributes["class"]
}

const props = withDefaults(defineProps<Props>(), {
    variant: "primary",
    align: "start",
    as: "div",
});
</script>

<template>
    <Primitive
        data-slot="bubble"
        :data-variant="variant"
        :data-align="align"
        :as="as"
        :as-child="asChild"
        :class="cn(bubbleVariants({ variant: variant }), props.class)"
    >
        <slot />
    </Primitive>
</template>
