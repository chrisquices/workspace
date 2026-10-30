<script setup lang="ts">
import { ArrowUpRight, Copy, Lock, LockOpen, MousePointer2, Slash, Trash2 } from '@lucide/vue';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from 'workspace-packages/ui/context-menu';
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from 'workspace-packages/ui/sidebar';
import { createCanvas } from 'workspace-packages/ui-engines/canvas';
import type { CanvasEngine, CanvasState, CanvasTool } from 'workspace-packages/ui-engines/canvas';
import type { Component } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

// region --- Canvas -----------------------------------------------------------------------------------------------------------------------
const canvasElement = ref<HTMLCanvasElement | null>(null);
const canvasEngine = shallowRef<CanvasEngine | null>(null);
const canvasState = shallowRef<CanvasState | null>(null);
const canvasErrors = ref<string[]>([]);
const contextShapeId = ref<string | null>(null);
const contextShape = computed(function () {
    return (
        canvasState.value?.shapes.find(function (shape) {
            return shape.id === contextShapeId.value;
        }) ?? null
    );
});

const tools: {
    label: string;
    shortcut: string;
    icon: Component;
    tool: CanvasTool;
}[] = [
    { label: 'Select', shortcut: 'V', icon: MousePointer2, tool: 'select' },
    { label: 'Line', shortcut: 'L', icon: Slash, tool: 'line' },
    { label: 'Arrow', shortcut: 'A', icon: ArrowUpRight, tool: 'arrow' },
];

function selectTool(tool: CanvasTool) {
    if (!canvasEngine.value) return;

    if (canvasState.value?.vertexEditingId) {
        canvasEngine.value.applyVertexChanges();
    }

    canvasEngine.value.config.tool = tool;
    canvasElement.value?.focus();
}

function selectContextShape(event: MouseEvent) {
    const engine = canvasEngine.value;

    if (!engine) {
        event.preventDefault();

        return;
    }

    const point = engine.getCanvasPointFromClient(event.clientX, event.clientY);
    const id = engine.getShapeAtPoint(point.x, point.y);

    if (!id) {
        contextShapeId.value = null;
        event.preventDefault();

        return;
    }

    engine.setSelection([id]);

    if (!engine.getState().selectedIds.includes(id)) {
        contextShapeId.value = null;
        event.preventDefault();

        return;
    }

    contextShapeId.value = id;
}

function toggleContextLock() {
    if (contextShape.value) {
        canvasEngine.value?.setShape(contextShape.value.id, {
            locked: !contextShape.value.locked,
        });
    }
}

function duplicateContextShape() {
    if (contextShape.value && !contextShape.value.locked) {
        canvasEngine.value?.addSelectionCopies();
    }
}

function deleteContextShape() {
    if (contextShape.value && !contextShape.value.locked) {
        canvasEngine.value?.removeShapes([contextShape.value.id]);
    }
}

onMounted(function () {
    if (!canvasElement.value) return;

    canvasEngine.value = createCanvas({
        element: canvasElement.value,
        config: {
            document: {
                version: 1,
                background: 'transparent',
                shapes: [],
            },
            camera: {
                x: 0,
                y: 0,
                zoom: 1,
            },
            tool: 'select',
            style: {
                stroke: getComputedStyle(document.documentElement)
                    .getPropertyValue('--accent')
                    .trim(),
                fill: 'transparent',
                strokeWidth: 2,
                dash: 'solid',
                fontFamily: 'sans-serif',
                fontSize: 24,
                fontWeight: 'normal',
                textAlign: 'left',
                lineHeight: 1.25,
            },
            overlays: {
                color: getComputedStyle(document.documentElement)
                    .getPropertyValue('--accent')
                    .trim(),
                handleFill: getComputedStyle(document.documentElement)
                    .getPropertyValue('--foreground')
                    .trim(),
                marqueeFill: `color-mix(in srgb, ${getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()} 10%, transparent)`,
                snapGuide: getComputedStyle(document.documentElement)
                    .getPropertyValue('--accent')
                    .trim(),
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
            gridColor: getComputedStyle(document.documentElement)
                .getPropertyValue('--foreground-subtle')
                .trim(),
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
            pixelRatio: Math.max(
                0.1,
                Math.min(
                    8,
                    canvasElement.value.ownerDocument.defaultView
                        ?.devicePixelRatio || 1,
                ),
            ),
            shapeDefinitions: [],
            onChange(next) {
                canvasState.value = next;
            },
            onError(failure) {
                reportFailure(failure.message);
            },
        },
    });

    canvasState.value = canvasEngine.value.getState();
});

onBeforeUnmount(function () {
    canvasEngine.value?.destroy();
    canvasEngine.value = null;
});

function reportFailure(cause: unknown) {
    canvasErrors.value = [
        ...canvasErrors.value.slice(-4),
        cause instanceof Error ? cause.message : String(cause),
    ];
}

// endregion
</script>

<template>
    <div class="flex min-h-svh w-full justify-end">

        <!-- Tools -->
        <Sidebar
            side="left"
            size="icon"
            collapsible="none"
            class="min-h-svh shrink-0 border-r border-sidebar-border">

            <!-- Tools -->
            <SidebarContent>
                <SidebarMenu class="gap-2">
                    <SidebarMenuItem v-for="tool in tools" :key="tool.tool">
                        <SidebarMenuButton size="icon" :tooltip="tool.shortcut + ' · ' + tool.label" :is-active="canvasState?.tool === tool.tool && !canvasState?.vertexEditingId" @click="selectTool(tool.tool)">
                            <component :is="tool.icon" />
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>
        </Sidebar>
        <div
            class="relative min-w-0 flex-1"
            @contextmenu.capture="selectContextShape">

            <!-- Shape actions -->
            <ContextMenu>
                <ContextMenuTrigger as-child>
                    <canvas
                        ref="canvasElement"
                        class="absolute inset-0 block size-full touch-none outline-none">
                        Your browser needs Canvas 2D support.
                    </canvas>
                </ContextMenuTrigger>

                <ContextMenuContent v-if="contextShape">

                    <!-- Lock -->
                    <ContextMenuItem @select="toggleContextLock">
                        <LockOpen v-if="contextShape.locked" />
                        <Lock v-else />
                        {{ contextShape.locked ? 'Unlock' : 'Lock' }}
                    </ContextMenuItem>

                    <!-- Duplicate -->
                    <ContextMenuItem :disabled="contextShape.locked" @select="duplicateContextShape">
                        <Copy />
                        Duplicate
                    </ContextMenuItem>

                    <!-- Separator -->
                    <ContextMenuSeparator />

                    <!-- Delete -->
                    <ContextMenuItem variant="destructive" :disabled="contextShape.locked" @select="deleteContextShape">
                        <Trash2 />
                        Delete
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>

            <!--      <CanvasOverview :engine="canvasEngine" :state="canvasState"/>-->
        </div>

        <!-- Details -->
        <Sidebar
            side="right"
            collapsible="none"
            class="min-h-svh border-l border-sidebar-border">

            <!-- Details -->
            <SidebarContent><div /></SidebarContent>
        </Sidebar>
    </div>
</template>
