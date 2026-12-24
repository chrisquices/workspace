<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { BadgeVariants } from "#ui/primitives/badge/index.js";
import { reactiveOmit } from "@vueuse/core";
import { Primitive } from "reka-ui";
import { cn } from "#ui/utils.js";
import { badgeVariants } from "#ui/primitives/badge/index.js";

const props = defineProps<PrimitiveProps & {
    variant?: BadgeVariants["variant"]
    variantOnHover?: BadgeVariants["variantOnHover"]
    size?: BadgeVariants["size"]
    class?: HTMLAttributes["class"]
}>();

const delegatedProps = reactiveOmit(props, "class", "variant", "variantOnHover", "size");
</script>

<template>
    <Primitive
        data-slot="badge"
        :data-variant="variant"
        :data-size="size"
        :class="cn(badgeVariants({ variant: variant, variantOnHover: variantOnHover, size: size }), props.class)"
        v-bind="delegatedProps"
    >
        <slot />
    </Primitive>
</template>
