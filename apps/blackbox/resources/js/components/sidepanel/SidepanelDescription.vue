<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <p
      data-slot="sidepanel-description"
      :class="cn('order-last w-full min-w-0 truncate text-sm text-foreground-muted', props.class)"
  >
    <slot />
  </p>
</template>
