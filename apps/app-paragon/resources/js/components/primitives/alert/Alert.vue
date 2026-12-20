<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import type { AlertVariants } from "@/components/primitives/alert/index"
import { cn } from "@/lib/ui"
import { alertVariants } from "@/components/primitives/alert/index"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  variant?: AlertVariants["variant"]
}>()
</script>

<template>
  <div
    data-slot="alert"
    :class="cn(alertVariants({ variant }), props.class)"
    role="alert"
  >
    <slot />
  </div>
</template>
