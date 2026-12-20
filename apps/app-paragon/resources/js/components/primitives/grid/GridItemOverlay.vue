<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import type { GridItemOverlayVariants } from "@/components/primitives/grid/index"
import { cn } from "@/lib/ui"
import { gridItemOverlayVariants } from "@/components/primitives/grid/index"

interface Props {
  class?: HTMLAttributes["class"]
  variant?: GridItemOverlayVariants["variant"]
  visibility?: GridItemOverlayVariants["visibility"]
}

const props = withDefaults(defineProps<Props>(), {
  variant: "transparent",
  visibility: "always",
})
</script>

<template>
  <div
      data-slot="grid-item-overlay"
      :data-variant="props.variant"
      :data-visibility="props.visibility"
      :class="cn(gridItemOverlayVariants({ variant: props.variant, visibility: props.visibility }), props.class)"
  >
    <slot />
  </div>
</template>
