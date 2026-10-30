<script setup lang="ts">
import {Sidebar} from 'workspace-packages/ui/sidebar';
import {createCanvas} from 'workspace-packages/ui-engines/canvas';
import type {CanvasEngine, CanvasState} from 'workspace-packages/ui-engines/canvas';
import {onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';

const canvasElement = ref<HTMLCanvasElement | null>(null);
const canvasEngine = shallowRef<CanvasEngine | null>(null);
const canvasState = shallowRef<CanvasState | null>(null);
const canvasErrors = ref<string[]>([]);

onMounted(function () {
  if (!canvasElement.value) return;

  canvasEngine.value = createCanvas({
    element: canvasElement.value,
    config: {
      document: {
        format: 'ui-interactions/canvas',
        version: 1,
        background: 'transparent',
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
      backgroundColor: 'transparent',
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
      onChange(next) {
        canvasState.value = next;
      },
      onError(failure) {
        reportFailure(failure.message);
      }
    }
  });

  canvasState.value = canvasEngine.value.getState();
});

onBeforeUnmount(function () {
  canvasEngine.value?.destroy();
  canvasEngine.value = null;
});

function reportFailure(cause: unknown) {
  canvasErrors.value = [...canvasErrors.value.slice(-4), cause instanceof Error ? cause.message : String(cause)];
}
</script>

<template>
  <div class="flex min-h-svh w-full justify-end">
    <div class="relative min-w-0 flex-1">
      <canvas ref="canvasElement" class="absolute inset-0 block size-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        Your browser needs Canvas 2D support.
      </canvas>
    </div>
    <Sidebar side="right" collapsible="none" class="min-h-svh border-l border-sidebar-border"/>
  </div>
</template>
