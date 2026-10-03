<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
      data-slot="sidepanel-dock-content"
      :class="cn('max-h-[42vh] space-y-6 overflow-y-auto px-4 pb-5', props.class)"
  >
    <slot />
  </div>
</template>
