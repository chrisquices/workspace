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
      :class="cn('bg-transparent text-foreground flex h-screen w-full flex-col overflow-hidden border-r border-4 border-surface', props.class)"
  >
    <slot />
  </main>
</template>
