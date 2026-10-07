<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue"
import { GridItemContent } from "workspace-packages/ui/grid"
import { cn } from "workspace-packages/ui/utils"

const props = withDefaults(defineProps<{
  class?: HTMLAttributes["class"]
  videoSrc?: string | null
  poster?: string | null
  imageSrc?: string | null
  alt?: string
  fallbackIcon?: Component
}>(), {
  alt: "",
})
</script>

<template>
  <GridItemContent
    as="button"
    type="button"
    aspect="square"
    :class="cn('flex cursor-pointer items-center justify-center rounded-none p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset', props.class)"
  >
    <video v-if="props.videoSrc" :src="props.videoSrc" :poster="props.poster ?? undefined" class="size-full object-cover" autoplay muted loop playsinline />
    <img v-else-if="props.imageSrc" :src="props.imageSrc" :alt="props.alt" class="size-full object-cover" />
    <component :is="props.fallbackIcon" v-else-if="props.fallbackIcon" class="size-6 text-foreground-muted" />
  </GridItemContent>
</template>
