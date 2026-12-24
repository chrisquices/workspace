<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { ButtonGroupVariants } from "#ui/primitives/button-group/index.js";
import { cn } from "#ui/utils.js";
import { buttonGroupVariants } from "#ui/primitives/button-group/index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
    orientation?: ButtonGroupVariants["orientation"]
}>();
</script>

<template>
    <div
        role="group"
        data-slot="button-group"
        :data-orientation="props.orientation"
        :class="cn(buttonGroupVariants({ orientation: props.orientation }), props.class)"
    >
        <slot />
    </div>
</template>
