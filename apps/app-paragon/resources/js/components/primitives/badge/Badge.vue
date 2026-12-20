<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import type { BadgeVariants } from "@/components/primitives/badge/index"
import { reactiveOmit } from "@vueuse/core"
import { Primitive } from "reka-ui"
import { cn } from "@/lib/ui"
import { badgeVariants } from "@/components/primitives/badge/index"

const props = defineProps<PrimitiveProps & {
  variant?: BadgeVariants["variant"]
  variantOnHover?: BadgeVariants["variantOnHover"]
  size?: BadgeVariants["size"]
  class?: HTMLAttributes["class"]
}>()

const delegatedProps = reactiveOmit(props, "class", "variant", "variantOnHover", "size")
</script>

<template>
  <Primitive
    data-slot="badge"
    :data-variant="variant"
    :data-size="size"
    :class="cn(badgeVariants({ variant, variantOnHover, size }), props.class)"
    v-bind="delegatedProps"
  >
    <slot />
  </Primitive>
</template>
