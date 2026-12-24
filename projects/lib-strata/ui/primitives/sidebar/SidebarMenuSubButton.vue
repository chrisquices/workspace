<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { Primitive } from "reka-ui";
import { cn } from "#ui/utils.js";
import type { SidebarMenuButtonVariants } from "#ui/primitives/sidebar/index.js";
import { sidebarMenuButtonVariants } from "#ui/primitives/sidebar/index.js";

const props = withDefaults(defineProps<PrimitiveProps & {
    variant?: SidebarMenuButtonVariants["variant"]
    size?: SidebarMenuButtonVariants["size"] | "md"
    isActive?: boolean
    class?: HTMLAttributes["class"]
}>(), {
    as: "a",
    size: "md",
});
</script>

<template>
    <Primitive
        data-slot="sidebar-menu-sub-button"
        data-sidebar="menu-sub-button"
        :as="as"
        :as-child="asChild"
        :data-size="size"
        :data-active="isActive"
        :class="cn(
            sidebarMenuButtonVariants({ variant: variant, size: size === 'md' ? 'default' : size, isActive: isActive }),
            'min-w-0 pl-10 group-data-[collapsible=icon]:hidden',
            props.class,
        )"
    >
        <slot />
    </Primitive>
</template>
