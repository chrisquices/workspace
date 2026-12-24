<script setup lang="ts">
import type { MenubarItemEmits, MenubarItemProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { MenubarItem, useForwardPropsEmits } from "reka-ui";
import { cn } from "../../utils.js";

const props = defineProps<MenubarItemProps & {
    class?: HTMLAttributes["class"]
    inset?: boolean
    variant?: "default" | "destructive"
}>();

const emits = defineEmits<MenubarItemEmits>();

const delegatedProps = reactiveOmit(props, "class", "inset", "variant");
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <MenubarItem
        data-slot="menubar-item"
        :data-inset="inset ? '' : undefined"
        :data-variant="variant"
        v-bind="forwarded"
        :class="cn(
            'border border-transparent h-control-height relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4',
            props.variant === 'destructive'
                ? 'text-destructive-foreground hover:bg-destructive/10 focus:bg-destructive/10 data-[highlighted]:bg-destructive/10'
                : 'hover:bg-accent/10 focus:bg-accent/10 data-[highlighted]:bg-accent/10',
            props.class,
        )"
    >
        <slot />
    </MenubarItem>
</template>
