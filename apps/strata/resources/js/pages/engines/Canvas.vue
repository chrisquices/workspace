<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { createCanvas } from 'workspace-packages/ui-engines/canvas';
import type { CanvasEngine, CanvasState } from 'workspace-packages/ui-engines/canvas';

const canvasElement = ref<HTMLCanvasElement | null>(null);
const state = shallowRef<CanvasState | null>(null);
const error = ref('');
let engine: CanvasEngine | null = null;

onMounted(function() {
    if (!canvasElement.value) return;

    engine = createCanvas({
        element: canvasElement.value,
        config: {
            document: {
                format: 'ui-interactions/canvas',
                version: 1,
                background: '#ffffff',
                shapes: []
            },
            camera: {
                x: 0,
                y: 0,
                zoom: 1
            },
            tool: 'select',
            style: {
                stroke: '#1e293b',
                fill: 'transparent',
                strokeWidth: 2,
                dash: 'solid',
                fontFamily: 'sans-serif',
                fontSize: 24,
                fontWeight: 'normal',
                textAlign: 'left',
                lineHeight: 1.25
            },
            backgroundColor: '#ffffff',
            minZoom: 0.05,
            maxZoom: 16,
            zoomStep: 1.25,
            wheelMode: 'pan',
            wheelZoomEnabled: true,
            dragPanEnabled: true,
            pinchZoomEnabled: true,
            keyboardShortcutsEnabled: true,
            gridEnabled: true,
            gridSize: 20,
            snappingEnabled: true,
            snapDistance: 6,
            historyLimit: 100,
            maxShapes: 10000,
            maxPointsPerShape: 100000,
            maxTextLength: 100000,
            pixelRatio: Math.max(0.1, Math.min(8, canvasElement.value.ownerDocument.defaultView?.devicePixelRatio || 1)),
            shapeDefinitions: [],
            onError(failure) {
                error.value = failure.message;
            },
            onChange(next) {
                state.value = next;
            }
        }
    });
});

onBeforeUnmount(function() {
    engine?.destroy();
    engine = null;
});
</script>

<template>
    <div class="relative h-[min(65svh,640px)] min-h-96 overflow-hidden border border-border bg-white">
        <canvas
            ref="canvasElement"
            tabindex="0"
            class="absolute inset-0 block size-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset">
            Your browser needs Canvas 2D support to use this demo.
        </canvas>
    </div>
</template>
