<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <nav
      data-slot="sidepanel-menu"
      :class="cn(
        'flex min-w-0 shrink-0 items-center border-b border-topbar-border px-4 h-topbar-height',
        props.class,
      )"
  >
    <slot/>
  </nav>
</template>
