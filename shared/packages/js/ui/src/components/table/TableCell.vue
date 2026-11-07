<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "workspace-packages/ui/utils"

import {tableSizes} from "#ui/components/table/index"

const props = withDefaults(defineProps<{
  class?: HTMLAttributes["class"]
  size?: keyof typeof tableSizes
  sorted?: boolean
}>(), {
  size: "default",
})
</script>

<template>
  <td
    data-slot="table-cell"
    :class="
      cn(
        'px-6 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 *:[[role=checkbox]]:translate-y-0.5',
        tableSizes[props.size],
        props.class,
        props.sorted && 'font-bold! text-accent!',
      )
    "
  >
    <slot />
  </td>
</template>
