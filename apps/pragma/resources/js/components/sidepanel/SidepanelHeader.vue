<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <header
      data-slot="sidepanel-header"
      :class="cn(
        'flex flex-wrap items-center gap-x-4 border-b border-topbar-border px-4 h-topbar-height',
        props.class,
      )"
  >
    <slot />
  </header>
</template>
