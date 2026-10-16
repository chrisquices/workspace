<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = withDefaults(defineProps<{
  variant?: "framed" | "bare"
  class?: HTMLAttributes["class"]
}>(), {
  variant: "framed",
})
</script>

<template>
  <div
    :data-variant="variant"
    :class="cn(
      'mt-3 min-w-0 space-y-4',
      variant === 'framed' && 'rounded-xl border border-border-faint bg-surface p-5 shadow-raised sm:p-6',
      props.class,
    )"
  >
    <slot />
  </div>
</template>
