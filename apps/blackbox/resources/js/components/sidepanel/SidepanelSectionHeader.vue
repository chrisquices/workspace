<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <header
      data-slot="sidepanel-section-header"
      :class="cn('flex min-w-0 items-center justify-between gap-2', props.class)"
  >
    <slot />
  </header>
</template>
