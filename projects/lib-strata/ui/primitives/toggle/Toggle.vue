<script setup lang="ts">
import type { ToggleEmits, ToggleProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { ToggleVariants } from "#ui/primitives/toggle/index.js";
import { reactiveOmit } from "@vueuse/core";
import { Toggle, useForwardPropsEmits } from "reka-ui";
import { cn } from "#ui/utils.js";
import { toggleVariants } from "#ui/primitives/toggle/index.js";

const props = withDefaults(defineProps<ToggleProps & {
    class?: HTMLAttributes["class"]
    variant?: ToggleVariants["variant"]
    size?: ToggleVariants["size"]
}>(), {
    variant: "primary",
    size: "default",
    disabled: false,
});

const emits = defineEmits<ToggleEmits>();

const delegatedProps = reactiveOmit(props, "class", "size", "variant");
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <Toggle
        v-slot="slotProps"
        data-slot="toggle"
        v-bind="forwarded"
        :class="cn(toggleVariants({ variant: variant, size: size }), props.class)"
    >
        <slot v-bind="slotProps" />
    </Toggle>
</template>
