<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <h1
      data-slot="sidepanel-title"
      :class="cn('min-w-0 flex-1 truncate text-lg font-semibold', props.class)"
  >
    <slot />
  </h1>
</template>
