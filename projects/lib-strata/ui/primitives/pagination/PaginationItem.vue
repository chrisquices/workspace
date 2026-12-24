<script setup lang="ts">
import type { PaginationListItemProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import type { ButtonVariants } from "#ui/primitives/button/index.js";
import { reactiveOmit } from "@vueuse/core";
import { PaginationListItem } from "reka-ui";
import { cn } from "#ui/utils.js";
import { buttonVariants } from "#ui/primitives/button/index.js";

const props = withDefaults(defineProps<PaginationListItemProps & {
    size?: ButtonVariants["size"]
    class?: HTMLAttributes["class"]
    isActive?: boolean
}>(), {
    size: "icon",
});

const delegatedProps = reactiveOmit(props, "class", "size", "isActive");
</script>

<template>
    <PaginationListItem
        data-slot="pagination-item"
        v-bind="delegatedProps"
        :class="cn(
            buttonVariants({
                variant: isActive ? 'outline' : 'ghost',
                size: size,
            }),
            props.class)"
    >
        <slot />
    </PaginationListItem>
</template>
