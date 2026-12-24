<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { Primitive } from "reka-ui";
import { computed, inject, useAttrs } from "vue";
import { cn } from "#ui/utils.js";
import { gridItemVariants } from "#ui/primitives/grid/index.js";
import { gridVirtualizedKey } from "#ui/primitives/grid/context.js";

defineOptions({
    inheritAttrs: false,
});

interface Props extends PrimitiveProps {
    class?: HTMLAttributes["class"]
    interactive?: boolean
    selected?: boolean
    highlighted?: boolean
    disabled?: boolean
    loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
    interactive: undefined,
    selected: false,
    highlighted: false,
    disabled: false,
    loading: false,
});

const attrs = useAttrs();
const gridVirtualized = inject(gridVirtualizedKey, undefined);

const interactive = computed(() =>
    props.interactive ?? (props.as === "button" || attrs.href != null || attrs.onClick != null || attrs.onDblclick != null),
);

const inert = computed(function () {
    return props.disabled || props.loading;
});

const resolvedAs = computed(function () {
    if (props.as != null) return props.as;
    if (attrs.href != null) return "a";

    return interactive.value ? "button" : "div";
});

const virtualized = computed(function () {
    return gridVirtualized?.value ?? false;
});

function suppressClickWhenInert(event: MouseEvent) {
    if (!inert.value) return;

    event.preventDefault();
    event.stopImmediatePropagation();
}

function suppressKeysWhenInert(event: KeyboardEvent) {
    if (inert.value && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
    }
}
</script>

<template>
    <Primitive
        v-bind="$attrs"
        data-slot="grid-item"
        :as="resolvedAs"
        :href="resolvedAs === 'a' && inert ? undefined : attrs.href"
        :as-child="props.asChild"
        :type="!props.asChild && resolvedAs === 'button' ? 'button' : undefined"
        :disabled="!props.asChild && resolvedAs === 'button' && props.disabled ? true : undefined"
        :tabindex="!props.asChild && resolvedAs === 'a' && inert ? 0 : attrs.tabindex as HTMLAttributes['tabindex']"
        :aria-disabled="((resolvedAs === 'button' && props.loading && !props.disabled) || (resolvedAs !== 'button' && inert)) ? 'true' : undefined"
        :aria-busy="props.loading || undefined"
        :data-interactive="interactive || undefined"
        :data-selected="props.selected || undefined"
        :data-highlighted="props.highlighted || undefined"
        :data-disabled="props.disabled || undefined"
        :data-loading="props.loading || undefined"
        :class="cn(
            gridItemVariants({
                interactive: interactive,
                selected: props.selected,
                highlighted: props.highlighted,
                inert: inert,
                virtualized: virtualized,
            }),
            props.class,
        )"
        @click.capture="suppressClickWhenInert"
        @keydown.capture="suppressKeysWhenInert"
    >
        <slot />
    </Primitive>
</template>
