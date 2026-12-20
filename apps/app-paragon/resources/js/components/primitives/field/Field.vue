<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import type { FieldVariants } from "@/components/primitives/field/index"
import { cn } from "@/lib/ui"
import { fieldVariants } from "@/components/primitives/field/index"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  orientation: NonNullable<FieldVariants["orientation"]>
}>()
</script>

<template>
  <div
    role="group"
    data-slot="field"
    :data-orientation="orientation"
    :class="cn(
      fieldVariants({ orientation }),
      props.class,
    )"
  >
    <slot />
  </div>
</template>
