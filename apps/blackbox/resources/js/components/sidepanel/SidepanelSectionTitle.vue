<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {Caption} from "workspace-packages/ui/caption"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <Caption
      as="h2"
      variant="muted"
      data-slot="sidepanel-section-title"
      :class="cn('min-w-0 flex-1', props.class)"
  >
    <slot />
  </Caption>
</template>
