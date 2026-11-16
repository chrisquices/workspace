<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
    data-slot="page-section-heading-actions"
    :class="cn('contents items-center gap-2', props.class)"
  >
    <slot />
  </div>
</template>
