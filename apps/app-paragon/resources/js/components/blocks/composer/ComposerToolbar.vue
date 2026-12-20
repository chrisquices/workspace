<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { InputGroupAddon } from "@/components/primitives/input-group"
import { cn } from "@/lib/ui"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <InputGroupAddon
    data-slot="composer-toolbar"
    align="block-end"
    :class="cn('min-w-0 flex-wrap justify-between gap-2 px-3 pb-3', props.class)"
  >
    <slot />
  </InputGroupAddon>
</template>
