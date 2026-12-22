<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { EmptyMediaVariants } from "./index.js";
import { cn } from "../../utils.js";
import { emptyMediaVariants } from "./index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
    variant?: EmptyMediaVariants["variant"]
}>();
</script>

<template>
    <div
        data-slot="empty-icon"
        :data-variant="variant"
        :class="cn(emptyMediaVariants({ variant: variant }), props.class)"
    >
        <slot />
    </div>
</template>
