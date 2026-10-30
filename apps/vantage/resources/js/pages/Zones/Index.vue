<script setup lang="ts">
import {Copy, Hand, MousePointer2, Pentagon, PencilRuler, Redo2, Scissors, Square, Trash2, Undo2, ZoomIn, ZoomOut} from '@lucide/vue';
import {Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem} from 'workspace-packages/ui/sidebar';
import {Tooltip, TooltipContent, TooltipTrigger} from 'workspace-packages/ui/tooltip';
import {createCanvas} from 'workspace-packages/ui-engines/canvas';
import type {CanvasEngine, CanvasState, CanvasTool} from 'workspace-packages/ui-engines/canvas';
import type {Component} from 'vue';
import {onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import CanvasOverview from '@/components/CanvasOverview.vue';

const canvasElement = ref<HTMLCanvasElement | null>(null);
const canvasEngine = shallowRef<CanvasEngine | null>(null);
const canvasState = shallowRef<CanvasState | null>(null);
const canvasErrors = ref<string[]>([]);

const tools: { label: string; icon: Component; tool: CanvasTool }[] = [
  {label: 'Select', icon: MousePointer2, tool: 'select'},
  {label: 'Pan', icon: Hand, tool: 'hand'},
  {label: 'Rectangle', icon: Square, tool: 'rectangle'},
  {label: 'Polygon', icon: Pentagon, tool: 'polygon'},
  {label: 'Split', icon: Scissors, tool: 'split'},
];

function selectTool(tool: CanvasTool) {
  if (!canvasEngine.value) return;
  if (canvasState.value?.vertexEditingId) canvasEngine.value.applyVertexChanges();
  canvasEngine.value.config.tool = tool;
  canvasElement.value?.focus();
}

function editVertices() {
  const selected = canvasState.value?.selectedIds;
  if (selected?.length === 1 && canvasEngine.value?.startVertexEditing(selected[0])) {
    canvasElement.value?.focus();
  }
}

const actions: { label: string; icon: Component; run: () => unknown; active?: () => boolean }[] = [
  {label: 'Edit vertices', icon: PencilRuler, run: editVertices, active: () => Boolean(canvasState.value?.vertexEditingId)},
  {label: 'Duplicate', icon: Copy, run: () => canvasEngine.value?.addSelectionCopies()},
  {label: 'Delete', icon: Trash2, run: () => canvasEngine.value?.removeSelection()},
  {label: 'Undo', icon: Undo2, run: () => canvasEngine.value?.applyUndo()},
  {label: 'Redo', icon: Redo2, run: () => canvasEngine.value?.applyRedo()},
  {label: 'Zoom in', icon: ZoomIn, run: () => canvasEngine.value?.zoomIn()},
  {label: 'Zoom out', icon: ZoomOut, run: () => canvasEngine.value?.zoomOut()},
];

onMounted(function () {
  if (!canvasElement.value) return;

  canvasEngine.value = createCanvas({
    element: canvasElement.value,
    config: {
      document: {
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
        stroke: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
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
      minZoom: 0.25,
      maxZoom: 5,
      zoomStep: 1.25,
      wheelMode: 'zoom',
      wheelZoomEnabled: true,
      dragPanEnabled: true,
      pinchZoomEnabled: true,
      keyboardShortcutsEnabled: true,
      gridEnabled: true,
      gridSize: 20,
      gridColor: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
      measurement: {
        system: 'metric',
        baseUnit: 'm',
        unitsPerGridSpace: 0.25,
        display: 'auto',
        labels: true,
      },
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
    <Sidebar side="left" size="icon" collapsible="none" class="min-h-svh shrink-0 border-r border-sidebar-border">
      <SidebarContent>
        <SidebarMenu class="gap-2">
          <SidebarMenuItem v-for="tool in tools" :key="tool.tool">
            <Tooltip>
              <TooltipTrigger as-child>
                <SidebarMenuButton size="icon" :aria-label="tool.label" :is-active="canvasState?.tool === tool.tool && !canvasState?.vertexEditingId" @click="selectTool(tool.tool)">
                  <component :is="tool.icon"/>
                </SidebarMenuButton>
              </TooltipTrigger>
              <TooltipContent side="right">{{ tool.label }}</TooltipContent>
            </Tooltip>
          </SidebarMenuItem>
          <SidebarMenuItem v-for="action in actions" :key="action.label">
            <Tooltip>
              <TooltipTrigger as-child>
                <SidebarMenuButton size="icon" :aria-label="action.label" :is-active="action.active?.() ?? false" @click="action.run">
                  <component :is="action.icon"/>
                </SidebarMenuButton>
              </TooltipTrigger>
              <TooltipContent side="right">{{ action.label }}</TooltipContent>
            </Tooltip>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>
    <div class="relative min-w-0 flex-1">
      <canvas ref="canvasElement" class="absolute inset-0 block size-full touch-none outline-none">
        Your browser needs Canvas 2D support.
      </canvas>
<!--      <CanvasOverview :engine="canvasEngine" :state="canvasState"/>-->
    </div>
    <Sidebar side="right" collapsible="none" class="min-h-svh border-l border-sidebar-border"/>
  </div>
</template>
