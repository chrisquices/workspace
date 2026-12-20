<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { captionVariants } from "@/components/primitives/caption"
import { cn } from "@/lib/ui"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <legend
    data-slot="field-legend"
    :class="cn(captionVariants(), 'mb-3', props.class)"
  >
    <slot />
  </legend>
</template>
