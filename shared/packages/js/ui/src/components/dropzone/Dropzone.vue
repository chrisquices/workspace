<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { CloudUpload } from "@lucide/vue"
import { Caption } from "workspace-packages/ui/caption"
import { DotLoader } from "workspace-packages/ui/dot-loader"
import { cn } from "workspace-packages/ui/utils"

const props = withDefaults(defineProps<{
  type: "fullscreen"
  visible?: boolean
  class?: HTMLAttributes["class"]
}>(), {
  visible: true,
})
</script>

<template>
  <Transition
    appear
    enter-active-class="motion-safe:transition-opacity motion-safe:duration-150"
    leave-active-class="motion-safe:transition-opacity motion-safe:duration-150"
    enter-from-class="motion-safe:opacity-0"
    leave-to-class="motion-safe:opacity-0"
  >
    <div
      v-if="props.type === 'fullscreen' && props.visible"
      data-slot="dropzone"
      :class="cn('@container absolute inset-0 z-90 flex size-full flex-col items-center justify-center gap-4 bg-overlay', props.class)"
    >
      <DotLoader animation="ripple" aria-hidden="true" />
      <CloudUpload class="relative z-10 size-8 @min-[9rem]:size-10" aria-hidden="true" />
      <Caption variant="foreground" class="relative z-10 hidden whitespace-nowrap text-sm @min-[9rem]:block">Drop files here</Caption>
    </div>
  </Transition>
</template>
