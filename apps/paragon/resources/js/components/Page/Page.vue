<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
    data-slot="page"
    :class="cn('relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden', props.class)"
  >
    <div class="flex min-h-0 min-w-0 flex-1">
      <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <slot />
      </div>

      <slot name="sidebar" />
    </div>

    <slot name="bottom" />
  </div>
</template>
