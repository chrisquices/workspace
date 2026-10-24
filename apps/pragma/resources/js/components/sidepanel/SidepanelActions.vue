<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
      data-slot="sidepanel-actions"
      :class="cn(
        'flex shrink-0 items-center justify-end gap-2',
        props.class,
      )"
  >
    <slot />
  </div>
</template>
