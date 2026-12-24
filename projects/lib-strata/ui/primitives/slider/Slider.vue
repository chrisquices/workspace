<script setup lang="ts">
import type { SliderRootEmits, SliderRootProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, useForwardPropsEmits } from "reka-ui";
import { cn } from "#ui/utils.js";

const props = withDefaults(defineProps<SliderRootProps & {
    class?: HTMLAttributes["class"]
    size?: "default" | "sm"
    variant?: "default" | "accent"
    thumbAttrs?: Pick<HTMLAttributes, "id" | "aria-label" | "aria-labelledby" | "aria-describedby" | "aria-valuetext">
}>(), {
    size: "default",
    variant: "default",
});
const emits = defineEmits<SliderRootEmits>();

const delegatedProps = reactiveOmit(props, "class", "size", "variant", "thumbAttrs");

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <SliderRoot
        v-slot="{ modelValue }"
        data-slot="slider"
        :class="cn(
            'relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col',
            props.class,
        )"
        v-bind="forwarded"
    >
        <SliderTrack
            data-slot="slider-track"
            :class="cn(
                'bg-foreground/7 relative grow overflow-hidden rounded-full',
                props.size === 'sm'
                    ? 'data-[orientation=horizontal]:h-1 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1'
                    : 'data-[orientation=horizontal]:h-1.5 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5',
            )"
        >
            <SliderRange
                data-slot="slider-range"
                class="absolute data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
                :class="props.variant === 'accent' ? 'bg-accent' : 'bg-foreground'"
            />
        </SliderTrack>

        <SliderThumb
            v-for="(_, key) in modelValue"
            :key="key"
            v-bind="props.thumbAttrs"
            data-slot="slider-thumb"
            :class="cn(
                'ring-ring/50 block shrink-0 rounded-full border shadow-sm transition-[color,box-shadow] hover:ring-4 focus-visible:ring-4 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50',
                props.variant === 'accent' ? 'border-accent bg-accent' : 'border-primary bg-white',
                { 'size-3': props.size === 'sm', 'size-4': props.size !== 'sm' },
            )"
        />
    </SliderRoot>
</template>
