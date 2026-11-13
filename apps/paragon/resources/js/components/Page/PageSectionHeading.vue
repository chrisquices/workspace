<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <header
    data-slot="page-section-heading"
    :class="cn('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:h-header-height relative shrink-0 px-4 py-4 pb-4 sm:flex-wrap h-auto!', props.class)"
  >
    <slot />
  </header>
</template>
