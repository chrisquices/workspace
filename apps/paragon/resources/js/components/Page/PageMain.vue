<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div data-slot="page-main" :class="cn('relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-l border-border', props.class)">
    <slot />
  </div>
</template>
