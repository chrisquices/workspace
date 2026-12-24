<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { AlertVariants } from "#ui/primitives/alert/index.js";
import { cn } from "#ui/utils.js";
import { alertVariants } from "#ui/primitives/alert/index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
    variant?: AlertVariants["variant"]
}>();
</script>

<template>
    <div
        data-slot="alert"
        :class="cn(alertVariants({ variant: variant }), props.class)"
        role="alert"
    >
        <slot />
    </div>
</template>
