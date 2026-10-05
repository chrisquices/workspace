<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <header
      data-slot="sidepanel-dock-header"
      :class="cn('flex h-topbar-height min-w-0 items-center gap-2 px-4', props.class)"
  >
    <slot />
  </header>
</template>
