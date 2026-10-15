<script setup lang="ts">
import type {ComboboxItemEmits, ComboboxItemProps} from "reka-ui"
import type {HTMLAttributes} from "vue"
import {reactiveOmit} from "@vueuse/core"
import {ComboboxItem, useForwardPropsEmits} from "reka-ui"
import {cn} from "workspace-packages/ui/utils"

const props = defineProps<ComboboxItemProps & { class?: HTMLAttributes["class"] }>()
const emits = defineEmits<ComboboxItemEmits>()

const delegatedProps = reactiveOmit(props, "class")

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <ComboboxItem
    data-slot="combobox-item"
    v-bind="forwarded"
    :class="cn('data-[highlighted]:bg-foreground/5 data-[state=checked]:bg-foreground/10 text-foreground-muted data-[highlighted]:text-foreground data-[state=checked]:text-foreground data-[state=checked]:font-semibold [&_svg:not([class*=\'text-\'])]:text-foreground-muted relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4', props.class)"
  >
    <slot />
  </ComboboxItem>
</template>
