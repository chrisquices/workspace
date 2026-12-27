<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { Primitive } from "reka-ui";
import { cn } from "lib-strata/ui/utils";

const props = defineProps<{
    as?: PrimitiveProps["as"]
    asChild?: PrimitiveProps["asChild"]
    class?: HTMLAttributes["class"]
}>();
</script>

<template>
    <Primitive
        :as="props.as === undefined ? 'h2' : props.as"
        :as-child="props.asChild"
        :class="cn('min-w-0 flex-1 truncate text-sm font-semibold', props.class)"
        data-slot="sidepanel-dock-title">
        <slot />
    </Primitive>
</template>

<style></style>
