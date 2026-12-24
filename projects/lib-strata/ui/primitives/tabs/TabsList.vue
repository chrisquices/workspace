<script setup lang="ts">
import type { TabsListProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { TabsList } from "reka-ui";
import { inputHeights } from "#ui/primitives/input/index.js";
import { cn } from "#ui/utils.js";

const props = defineProps<TabsListProps & {
    class?: HTMLAttributes["class"]
    size?: keyof typeof inputHeights
}>();

const delegatedProps = reactiveOmit(props, "class", "size");
</script>

<template>
    <TabsList
        data-slot="tabs-list"
        :data-size="props.size"
        v-bind="delegatedProps"
        :class="cn(
            'bg-surface solid-surface noise-texture border-border border text-foreground-muted inline-flex w-fit items-center justify-center rounded-md p-0.5',
            props.size && inputHeights[props.size],
            props.class,
        )"
    >
        <slot />
    </TabsList>
</template>
