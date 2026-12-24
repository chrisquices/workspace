<script lang='ts' setup>
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { BubbleReactionsVariants } from "#ui/primitives/bubble/index.js";
import { Primitive } from "reka-ui";
import { cn } from "#ui/utils.js";
import { bubbleReactionsVariants } from "#ui/primitives/bubble/index.js";

interface Props extends PrimitiveProps {
    variant?: BubbleReactionsVariants["variant"]
    side?: BubbleReactionsVariants["side"]
    align?: BubbleReactionsVariants["align"]
    class?: HTMLAttributes["class"]
}

const props = withDefaults(defineProps<Props>(), {
    variant: "primary",
    side: "bottom",
    align: "end",
    as: "div",
});
</script>

<template>
    <Primitive
        data-slot="bubble-reactions"
        :data-variant="variant"
        :data-side="side"
        :data-align="align"
        :as="as"
        :as-child="asChild"
        :class="cn(bubbleReactionsVariants({ variant: variant, side: side, align: align }), props.class)"
    >
        <slot />
    </Primitive>
</template>
