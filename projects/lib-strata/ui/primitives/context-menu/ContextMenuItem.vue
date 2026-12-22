<script setup lang="ts">
import type { ContextMenuItemEmits, ContextMenuItemProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { ContextMenuItem, useForwardPropsEmits } from "reka-ui";
import { cn } from "../../utils.js";

const props = withDefaults(defineProps<ContextMenuItemProps & {
    class?: HTMLAttributes["class"]
    inset?: boolean
    variant?: "default" | "destructive"
}>(), {
    variant: "default",
});
const emits = defineEmits<ContextMenuItemEmits>();

const delegatedProps = reactiveOmit(props, "class");

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <ContextMenuItem
        data-slot="context-menu-item"
        :data-inset="inset ? '' : undefined"
        :data-variant="variant"
        v-bind="forwarded"
        :class="cn(
            'border border-transparent data-[disabled]:pointer-events-none data-[disabled]:opacity-50 h-control-height flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4',
            'hover:bg-accent/10 focus:bg-accent/10 data-[highlighted]:bg-accent/10 data-[state=open]:bg-accent/10',
            '[&>span]:truncate',
            props.class,
        )"
    >
        <slot />
    </ContextMenuItem>
</template>
