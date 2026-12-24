<script setup lang="ts">
import type { PaginationPrevProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { ButtonVariants } from "#ui/primitives/button/index.js";
import { ChevronLeftIcon } from "@lucide/vue";
import { reactiveOmit } from "@vueuse/core";
import { PaginationPrev, useForwardProps } from "reka-ui";
import { cn } from "#ui/utils.js";
import { buttonVariants } from "#ui/primitives/button/index.js";

const props = withDefaults(defineProps<PaginationPrevProps & {
    size?: ButtonVariants["size"]
    class?: HTMLAttributes["class"]
}>(), {
    size: "default",
});

const delegatedProps = reactiveOmit(props, "class", "size");
const forwarded = useForwardProps(delegatedProps);
</script>

<template>
    <PaginationPrev
        data-slot="pagination-previous"
        :class="cn(buttonVariants({ variant: 'ghost', size: size }), 'gap-1 px-2.5 sm:pr-2.5', props.class)"
        v-bind="forwarded"
    >
        <slot>
            <ChevronLeftIcon />
            <span class="hidden sm:block">Previous</span>
        </slot>
    </PaginationPrev>
</template>
