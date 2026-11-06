<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {onBeforeUnmount, onMounted, ref} from "vue"
import {dots, subscribeDotLoader} from "#ui/components/dot-loader/animation"
import {cn} from "workspace-packages/ui/utils"

const props = withDefaults(defineProps<{
  class?: HTMLAttributes["class"]
  label?: string
}>(), {
  label: "Loading",
})

const element = ref<SVGSVGElement | null>(null)
let unsubscribe: (() => void) | undefined

onMounted(function () {
  if (!element.value) return

  const circles = element.value.querySelectorAll('circle')
  unsubscribe = subscribeDotLoader(element.value, function (opacities) {
    circles.forEach(function (circle, index) {
      circle.setAttribute('opacity', opacities[index])
    })
  })
})

onBeforeUnmount(function () {
  unsubscribe?.()
})
</script>

<template>
  <svg
    ref="element"
    data-slot="dot-loader"
    viewBox="10 10 260 260"
    role="status"
    :aria-label="props.label"
    :class="cn('pointer-events-none block size-full text-foreground', props.class)"
  >
    <circle v-for="(dot, index) in dots" :key="index" :cx="dot.cx" :cy="dot.cy" r="0.5" fill="currentColor" opacity="0" />
  </svg>
</template>
