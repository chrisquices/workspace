<script setup lang="ts">
import type { MenubarTriggerProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { MenubarTrigger, useForwardProps } from "reka-ui";
import { cn } from "../../utils.js";

const props = defineProps<MenubarTriggerProps & { class?: HTMLAttributes["class"] }>();

const delegatedProps = reactiveOmit(props, "class");

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
    <MenubarTrigger
        data-slot="menubar-trigger"
        v-bind="forwardedProps"
        :class="
            cn(
                'border border-transparent h-control-height data-[disabled]:pointer-events-none data-[disabled]:opacity-50 flex items-center rounded-sm px-2 py-1 text-sm font-medium outline-hidden select-none',
                'hover:bg-accent/10 focus:bg-accent/10 data-[highlighted]:bg-accent/10 data-[state=open]:bg-accent/10',
                props.class,
            )
        "
    >
        <slot />
    </MenubarTrigger>
</template>
