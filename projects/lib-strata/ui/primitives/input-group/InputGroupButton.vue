<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { InputGroupButtonVariants } from "./index.js";
import type { ButtonVariants } from "../button/index.js";
import { cn } from "../../utils.js";
import { Button } from "../button/index.js";
import { inputGroupButtonVariants } from "./index.js";

interface InputGroupButtonProps {
    variant?: ButtonVariants["variant"]
    size?: InputGroupButtonVariants["size"]
    class?: HTMLAttributes["class"]
}

const props = withDefaults(defineProps<InputGroupButtonProps>(), {
    size: "xs",
    variant: "ghost",
});
</script>

<template>
    <Button
        :data-size="props.size"
        :variant="props.variant"
        :class="cn(inputGroupButtonVariants({ size: props.size }), props.class)"
    >
        <slot />
    </Button>
</template>
