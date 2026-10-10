<script setup lang="ts">
import { onBeforeUnmount, useAttrs } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip';
import Graphic from './Graphic.vue';
const props = defineProps<{
    label: string;
    icon?: string;
    text?: string;
    active?: boolean;
    disabled?: boolean;
}>();
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const emit = defineEmits<{
    click: [
        event: MouseEvent
    ];
    hold: [
    ];
}>();
let timer: ReturnType<typeof setTimeout> | undefined;
let held = false;
function start() {
    held = false;
    timer = setTimeout(function() {
        held = true;
        emit('hold');
    }, 450);
}
function stop() {
    clearTimeout(timer);
}
function click(event: MouseEvent) {
    stop();

    if (!held) {
        emit('click', event);
    }
}
onBeforeUnmount(stop);
</script>
<template>

    <!-- Action tooltip -->
    <Tooltip>
        <TooltipTrigger as-child>
            <Button v-bind="attrs" type="button" variant="ghost" size="sm" :disabled="props.disabled" :data-active="props.active" class="editor-action" @click="click" @pointerdown="start" @pointerup="stop" @pointerleave="stop">
                <Graphic v-if="props.icon" :name="props.icon" />
                <span v-if="props.text">{{ props.text }}</span>
                <span v-else class="sr-only">{{ props.label }}</span>
                <slot />
            </Button>
        </TooltipTrigger>

        <TooltipContent>{{ props.label }}</TooltipContent>
    </Tooltip>
</template>
