<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui"
import { Primitive } from "reka-ui"
import type { HTMLAttributes } from "vue"
import type { GridItemContentVariants } from "."
import { cn } from "workspace-packages/ui/utils"
import { gridItemContentVariants } from "."

interface Props extends PrimitiveProps {
  class?: HTMLAttributes["class"]
  aspect?: GridItemContentVariants["aspect"]
}

const props = withDefaults(defineProps<Props>(), {
  as: "div",
  aspect: "square",
})
</script>

<template>
  <Primitive
      data-slot="grid-item-content"
      :as="props.as"
      :as-child="props.asChild"
      :type="!props.asChild && props.as === 'button' ? 'button' : undefined"
      :class="cn(gridItemContentVariants({ aspect: props.aspect }), props.class)"
  >
    <slot />
  </Primitive>
</template>
