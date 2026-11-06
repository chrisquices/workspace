<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref} from 'vue';
import {Card, CardContent, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {createDraggable} from 'workspace-packages/ui-engines/draggable';
import type {DraggableEngine, DraggableState} from 'workspace-packages/ui-engines/draggable';
import type {PartigenError} from 'workspace-packages/ui-engines/partigen';

const props = defineProps<{title: string; slotIndex: number; active?: boolean; reportError: (error: PartigenError) => void}>();
const emit = defineEmits<{activate: []}>();
const panel = ref<HTMLElement | null>(null);
const transform = ref('translate(0px, 0px)');
let draggable: DraggableEngine | null = null;
let resizeObserver: ResizeObserver | null = null;

function syncDrag(state: DraggableState): void {
    transform.value = state.transform;
}

function keepPanelInBounds(): void {
    if (draggable) draggable.config.bounds = 'parent';
}

function movePanel(event: KeyboardEvent): void {
    if (!draggable || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        return;
    }

    event.preventDefault();
    const position = draggable.getState();
    draggable.config.position = {
        x: position.x + (event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0),
        y: position.y + (event.key === 'ArrowUp' ? -16 : event.key === 'ArrowDown' ? 16 : 0),
    };
}

onMounted(function () {
    if (!panel.value) return;
    const columns = Math.max(1, Math.floor((window.innerWidth - 32) / 336));
    draggable = createDraggable({
        element: panel.value,
        config: {
            handle: '[data-drag-handle]', bounds: 'parent',
            position: {x: props.slotIndex % columns * 336, y: Math.floor(props.slotIndex / columns) * 48},
            onChange: syncDrag, onError: props.reportError,
        },
    });
    window.addEventListener('resize', keepPanelInBounds);
    resizeObserver = new ResizeObserver(keepPanelInBounds);
    resizeObserver.observe(panel.value);
});

onBeforeUnmount(function () {
    resizeObserver?.disconnect();
    window.removeEventListener('resize', keepPanelInBounds);
    draggable?.destroy();
});
</script>

<template>
    <div ref="panel" class="pointer-events-auto absolute top-4 left-4 w-80 max-w-[calc(100vw-2rem)]" :class="props.active ? 'z-20' : 'z-10'" :style="{transform: transform}" @pointerdown.capture="emit('activate')" @focusin="emit('activate')">

        <!-- Draggable panel -->
        <Card class="max-h-[calc(100dvh-2rem)] gap-2 py-3" :class="props.active ? 'ring-1 ring-ring' : ''">
            <CardHeader data-drag-handle tabindex="0" role="group" :aria-label="`Move ${props.title} controls. Drag or use arrow keys.`" class="shrink-0 cursor-grab touch-none px-3 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing" @keydown="movePanel">
                <CardTitle class="text-sm">{{ props.title }}</CardTitle>
            </CardHeader>

            <CardContent class="min-h-0 gap-4 overflow-y-auto px-3">
                <slot />
            </CardContent>
        </Card>
    </div>
</template>
