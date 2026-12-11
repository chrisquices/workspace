<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  icon: Component
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div data-slot="sidebar-header-title" data-sidebar="header-title" :class="cn('flex items-center gap-2', props.class)">
    <component :is="props.icon" class="text-foreground-muted" aria-hidden="true" />
    <h2 class="text-sm"><slot /></h2>
  </div>
</template>
