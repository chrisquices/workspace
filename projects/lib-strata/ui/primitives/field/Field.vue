<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { FieldVariants } from "./index.js";
import { cn } from "../../utils.js";
import { fieldVariants } from "./index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
    orientation: NonNullable<FieldVariants["orientation"]>
}>();
</script>

<template>
    <div
        role="group"
        data-slot="field"
        :data-orientation="orientation"
        :class="cn(
            fieldVariants({ orientation: orientation }),
            props.class,
        )"
    >
        <slot />
    </div>
</template>
