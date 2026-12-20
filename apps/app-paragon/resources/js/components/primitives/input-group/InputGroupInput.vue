<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { inject } from "vue"
import { cn } from "@/lib/ui"
import { Input, type InputVariants } from '@/components/primitives/input'
import { inputGroupSizeKey } from "@/components/primitives/input-group/context"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  size?: InputVariants["size"]
}>()

const groupSize = inject(inputGroupSizeKey, undefined)
</script>

<template>
  <Input
    data-slot="input-group-control"
    :size="props.size ?? groupSize"
    :class="cn(
      'h-full flex-1 border-0 bg-none shadow-none focus-visible:ring-0',
      props.class,
    )"
  />
</template>
