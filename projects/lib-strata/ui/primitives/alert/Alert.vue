<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { AlertVariants } from "./index.js";
import { cn } from "../../utils.js";
import { alertVariants } from "./index.js";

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
