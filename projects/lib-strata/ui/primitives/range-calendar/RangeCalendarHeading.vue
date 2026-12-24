<script lang="ts" setup>
import type { RangeCalendarHeadingProps } from "reka-ui";
import type { HTMLAttributes, VNode } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { RangeCalendarHeading, useForwardProps } from "reka-ui";
import { cn } from "#ui/utils.js";

type HeadingSlotProps = { headingValue: string };

const props = defineProps<RangeCalendarHeadingProps & { class?: HTMLAttributes["class"] }>();

defineSlots<{
    default: (props: HeadingSlotProps) => VNode[]
}>();

const delegatedProps = reactiveOmit(props, "class");

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
    <RangeCalendarHeading
        v-slot="{ headingValue }"
        data-slot="range-calendar-heading"
        :class="cn('text-sm font-medium', props.class)"
        v-bind="forwardedProps"
    >
        <slot :heading-value>
            {{ headingValue }}
        </slot>
    </RangeCalendarHeading>
</template>
