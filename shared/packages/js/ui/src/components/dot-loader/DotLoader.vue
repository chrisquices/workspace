<script setup lang="ts">
import type {HTMLAttributes} from "vue"
import {ref, shallowRef, watch} from "vue"
import {useResizeObserver} from "@vueuse/core"
import {createDotGrid, dotOpacity, subscribeDotLoader} from "#ui/components/dot-loader/animation"
import {cn} from "workspace-packages/ui/utils"

const props = withDefaults(defineProps<{
  animation?: "wave" | "breathe" | "ripple"
  class?: HTMLAttributes["class"]
  label?: string
}>(), {
  animation: "wave",
  label: "Loading",
})

const element = ref<SVGSVGElement | null>(null)
const dots = shallowRef<ReturnType<typeof createDotGrid>>([])
let circles: NodeListOf<SVGCircleElement> | undefined
let lastPosition: number | undefined

useResizeObserver(element, ([entry]) => {
  const {width, height} = entry.contentRect
  dots.value = createDotGrid(width, height)
})

function paint(position: number) {
  lastPosition = position
  const grid = dots.value
  circles?.forEach((circle, index) => {
    circle.setAttribute("opacity", dotOpacity(grid[index], position))
  })
}

watch([element, dots], () => {
  // Refresh the node list after Vue renders the resized grid.
  circles = element.value?.querySelectorAll("circle")
  if (props.animation === "wave" && lastPosition !== undefined) paint(lastPosition)
}, {flush: "post"})

watch([element, () => props.animation], ([svg, animation], _, onCleanup) => {
  if (svg && animation === "wave") onCleanup(subscribeDotLoader(svg, paint))
}, {flush: "post"})
</script>

<template>
  <svg
    ref="element"
    data-slot="dot-loader"
    role="status"
    :aria-label="props.label"
    :class="cn('pointer-events-none absolute inset-0 block size-full text-foreground', props.class)"
  >
    <g :class="`dot-loader-${props.animation}`">
      <circle v-for="(dot, index) in dots" :key="index" :cx="dot.cx" :cy="dot.cy" :r="props.animation === 'ripple' ? 0.85 : 0.5" fill="currentColor" :opacity="props.animation === 'wave' ? 0 : dot.strength" />
    </g>
  </svg>
</template>

<style scoped>
@property --dot-loader-ripple-radius {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 0%;
}

.dot-loader-breathe {
  opacity: 0.5;
}

@media (prefers-reduced-motion: no-preference) {
  .dot-loader-breathe {
    animation: dot-loader-breathe 4s ease-in-out infinite;
  }

  .dot-loader-ripple {
    mask-image: repeating-radial-gradient(circle farthest-corner at center,
      rgb(0 0 0 / 14%) calc(var(--dot-loader-ripple-radius) - 16%),
      black var(--dot-loader-ripple-radius),
      rgb(0 0 0 / 14%) calc(var(--dot-loader-ripple-radius) + 16%) calc(var(--dot-loader-ripple-radius) + 72%));
    animation: dot-loader-ripple 2s linear infinite;
  }
}

@keyframes dot-loader-ripple {
  from { --dot-loader-ripple-radius: -16%; }
  to { --dot-loader-ripple-radius: 72%; }
}

@keyframes dot-loader-breathe {
  0%, 100% { opacity: 0.25; }
  50% { opacity: 0.75; }
}
</style>
