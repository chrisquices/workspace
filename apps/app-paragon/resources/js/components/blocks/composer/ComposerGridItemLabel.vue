<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import type { GridItemLabelVariants } from "@/components/primitives/grid"
import { GridItemLabel } from "@/components/primitives/grid"
import { cn } from "@/lib/ui"

const props = withDefaults(defineProps<{
  class?: HTMLAttributes["class"]
  name?: string
  variant?: GridItemLabelVariants["variant"]
}>(), {
  variant: "overlay",
})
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
