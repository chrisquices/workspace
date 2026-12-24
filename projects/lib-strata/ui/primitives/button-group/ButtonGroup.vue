<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { ButtonGroupVariants } from "./index.js";
import { cn } from "../../utils.js";
import { buttonGroupVariants } from "./index.js";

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
