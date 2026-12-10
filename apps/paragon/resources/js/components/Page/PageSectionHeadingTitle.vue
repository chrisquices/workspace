<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import { reactive, type HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { Primitive } from "reka-ui";
import { cn } from "workspace-packages/ui/utils";

const props = defineProps<{
    as?: PrimitiveProps["as"]
    asChild?: boolean
    class?: HTMLAttributes["class"]
}>();

const heading = reactive({
    delegatedProps: reactiveOmit(props, "as", "class"),
});
</script>

<template>
    <Primitive
        :as="props.as ?? 'h1'"
        :class="cn('flex min-w-0 items-center gap-2', props.class)"
        v-bind="heading.delegatedProps"
        data-slot="page-section-heading-title">
        <slot />
    </Primitive>
</template>

<style></style>
