<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { ButtonVariants } from "#ui/primitives/button/index.js";
import Button from "#ui/primitives/button/Button.vue";

interface Props extends PrimitiveProps {
    class?: HTMLAttributes["class"]
    variant?: ButtonVariants["variant"]
    size?: ButtonVariants["size"]
}

withDefaults(defineProps<Props>(), {
    variant: "ghost",
    size: "icon-sm",
});
</script>

<template>
    <Button
        data-slot="attachment-action"
        :variant="variant"
        :size="size"
    >
        <slot />
    </Button>
</template>
