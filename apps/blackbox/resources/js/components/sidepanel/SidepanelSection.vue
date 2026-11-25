<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <section
      data-slot="sidepanel-section"
      :class="cn('min-w-0 space-y-2', props.class)"
  >
    <slot />
  </section>
</template>
