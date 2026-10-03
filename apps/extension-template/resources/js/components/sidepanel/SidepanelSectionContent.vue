<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
      data-slot="sidepanel-section-content"
      :class="cn('min-w-0 space-y-2', props.class)"
  >
    <slot />
  </div>
</template>
