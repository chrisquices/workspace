<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <aside
      data-slot="sidepanel-dock"
      :class="cn('bg-surface text-surface-foreground shrink-0 border-t border-surface backdrop-blur-xl', props.class)"
  >
    <slot />
  </aside>
</template>
