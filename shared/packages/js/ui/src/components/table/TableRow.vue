<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <tr
    data-slot="table-row"
    :class="cn('hover:bg-surface-muted/50 hover:solid-surface hover:noise-texture data-[state=selected]:bg-surface-muted data-[state=selected]:solid-surface data-[state=selected]:noise-texture border-b border-border-faint transition-colors duration-0', props.class)"
  >
    <slot />
  </tr>
</template>
