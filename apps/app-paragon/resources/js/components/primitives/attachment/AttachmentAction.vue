<script setup lang="ts">
import type {PrimitiveProps} from "reka-ui"
import type {HTMLAttributes} from "vue"
import type {ButtonVariants} from "@/components/primitives/button/index"
import Button from "@/components/primitives/button/Button.vue"

interface Props extends PrimitiveProps {
  class?: HTMLAttributes["class"]
  variant?: ButtonVariants["variant"]
  size?: ButtonVariants["size"]
}

const props = withDefaults(defineProps<Props>(), {
  variant: "ghost",
  size: "icon-sm",
})
</script>

<template>
  <Button
      data-slot="attachment-action"
      :variant="variant"
      :size="size"
  >
    <slot/>
  </Button>
</template>
