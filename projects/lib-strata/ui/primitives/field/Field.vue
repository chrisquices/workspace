<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { FieldVariants } from "#ui/primitives/field/index.js";
import { cn } from "#ui/utils.js";
import { fieldVariants } from "#ui/primitives/field/index.js";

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
