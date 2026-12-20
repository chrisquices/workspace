<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import type {ButtonGroupVariants} from "@/components/primitives/button-group/index"
import {cn} from "@/lib/ui"
import {buttonGroupVariants} from "@/components/primitives/button-group/index"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  orientation?: ButtonGroupVariants["orientation"]
}>()
</script>

<template>
  <div
      role="group"
      data-slot="button-group"
      :data-orientation="props.orientation"
      :class="cn(buttonGroupVariants({ orientation: props.orientation }), props.class)"
  >
    <slot/>
  </div>
</template>
