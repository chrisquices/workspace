<script setup lang="ts">
import { computed } from "vue";
import { Tooltip, TooltipContent, TooltipTrigger } from "#ui/primitives/tooltip/index.js";
import { actionControls } from "#ui/primitives/action-control/action-controls.js";

const props = defineProps<{
    type: keyof typeof actionControls
    title: string
    ariaLabel?: string
    tooltip: boolean
}>();

defineOptions({
    inheritAttrs: false,
});

const emit = defineEmits<{ trigger: [] }>();

const control = computed(() => actionControls[props.type]);
</script>

<template>

    <!-- Action tooltip -->
    <Tooltip v-if="props.tooltip">
        <TooltipTrigger as-child>
            <component :is="control.component" :type="props.type === 'button' ? 'button' : undefined" v-bind="$attrs" class="[&[data-size^=icon]>span]:sr-only" :aria-label="props.ariaLabel ?? props.title" @[control.event]="emit('trigger')">
                <slot />
            </component>
        </TooltipTrigger>

        <TooltipContent>{{ props.title }}</TooltipContent>
    </Tooltip>

    <component v-else :is="control.component" :type="props.type === 'button' ? 'button' : undefined" v-bind="$attrs" class="[&[data-size^=icon]>span]:sr-only" :aria-label="props.ariaLabel ?? props.title" @[control.event]="emit('trigger')">
        <slot />
    </component>
</template>

<style></style>
