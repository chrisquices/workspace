<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <main
      data-slot="sidepanel"
      :class="cn('bg-transparent text-foreground flex h-full min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden border-4 border-surface', props.class)"
  >
    <slot />
  </main>
</template>
