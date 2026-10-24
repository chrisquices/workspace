<script setup lang="ts">
import type {PrimitiveProps} from "reka-ui"
import type {HTMLAttributes} from "vue"
import {Primitive} from "reka-ui"
import {cn} from "workspace-packages/ui/utils"

const props = withDefaults(defineProps<PrimitiveProps & {
  class?: HTMLAttributes["class"]
}>(), {
  as: "h2",
})
</script>

<template>
  <Primitive
      data-slot="sidepanel-dock-title"
      :as="props.as"
      :as-child="props.asChild"
      :class="cn('min-w-0 flex-1 truncate text-sm font-semibold', props.class)"
  >
    <slot />
  </Primitive>
</template>
