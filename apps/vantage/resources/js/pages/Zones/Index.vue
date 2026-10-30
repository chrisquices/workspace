<script setup lang="ts">
import { ArrowUpRight, Circle, Copy, Diamond, Eraser, Hand, Lock, LockOpen, MousePointer2, Pencil, Scissors, Slash, Square, StickyNote, Trash2, Triangle, Type } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from 'workspace-packages/ui/context-menu';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { Input } from 'workspace-packages/ui/input';
import { Sidebar, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from 'workspace-packages/ui/sidebar';
import { createCanvas } from 'workspace-packages/ui-engines/canvas';
import type { CanvasEngine, CanvasState, CanvasTool } from 'workspace-packages/ui-engines/canvas';
import type { Component } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { toast } from 'vue-sonner';
import CanvasOverview from '@/components/CanvasOverview.vue';

// region --- Canvas -----------------------------------------------------------------------------------------------------------------------
const canvasElement = ref<HTMLCanvasElement | null>(null);
const canvasEngine = shallowRef<CanvasEngine | null>(null);
const canvasState = shallowRef<CanvasState | null>(null);
const contextShapeId = ref<string | null>(null);
const labelDialogOpen = ref(false);
const labelShapeId = ref<string | null>(null);
const shapeLabel = ref('');
const contextShape = computed(function () {
    return (
        canvasState.value?.shapes.find(function (shape) {
            return shape.id === contextShapeId.value;
        }) ?? null
    );
});

const tools: {
    label: string;
    shortcut?: string;
    icon: Component;
    tool: CanvasTool;
}[] = [
    { label: 'Select', shortcut: 'V', icon: MousePointer2, tool: 'select' },
    { label: 'Hand', shortcut: 'H', icon: Hand, tool: 'hand' },
    { label: 'Draw', shortcut: 'B', icon: Pencil, tool: 'draw' },
    { label: 'Eraser', shortcut: 'E', icon: Eraser, tool: 'eraser' },
    { label: 'Line', shortcut: 'L', icon: Slash, tool: 'line' },
    { label: 'Arrow', shortcut: 'A', icon: ArrowUpRight, tool: 'arrow' },
    { label: 'Split', shortcut: 'S', icon: Scissors, tool: 'split' },
    { label: 'Rectangle', shortcut: 'R', icon: Square, tool: 'rectangle' },
    { label: 'Ellipse', shortcut: 'O', icon: Circle, tool: 'ellipse' },
    { label: 'Diamond', shortcut: 'D', icon: Diamond, tool: 'diamond' },
    { label: 'Triangle', icon: Triangle, tool: 'triangle' },
    { label: 'Text', shortcut: 'T', icon: Type, tool: 'text' },
    { label: 'Note', shortcut: 'N', icon: StickyNote, tool: 'note' },
];

function selectTool(tool: CanvasTool) {
    if (!canvasEngine.value) return;

    if (canvasState.value?.vertexEditingId) {
        canvasEngine.value.applyVertexChanges();
    }

    canvasEngine.value.config.tool = tool;
    canvasElement.value?.focus();
}

function toggleShapeSelection(id: string) {
    if (!canvasEngine.value) return;
    const selected = canvasState.value?.selectedIds ?? [];
    canvasEngine.value.setSelection(selected.includes(id) ? selected.filter((selectedId) => selectedId !== id) : [...selected, id]);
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

function editContextLabel() {
    if (!contextShape.value || contextShape.value.locked) {
        return;
    }

    labelShapeId.value = contextShape.value.id;
    shapeLabel.value = contextShape.value.label;
    labelDialogOpen.value = true;
}

function saveShapeLabel() {
    if (!labelShapeId.value || !canvasEngine.value) return;
    const shape = canvasEngine.value.getShape(labelShapeId.value);
    if (!shape || shape.locked) return;
    const label = shapeLabel.value.trim();

    if (!label) {
        toast.error('Label is required.');

        return;
    }

    if (label === shape.label || canvasEngine.value.setShape(shape.id, { label: label })) {
        labelDialogOpen.value = false;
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
            overlapEnabled: false,
            style: {
                stroke: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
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
                color: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
                handleFill: getComputedStyle(document.documentElement).getPropertyValue('--foreground').trim(),
                marqueeFill: `color-mix(in srgb, ${getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()} 10%, transparent)`,
                snapGuide: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
            },
            backgroundColor: 'transparent',
            minZoom: 0.1,
            maxZoom: 5,
            zoomStep: 1.25,
            wheelMode: 'zoom',
            wheelZoomEnabled: true,
            dragPanEnabled: true,
            pinchZoomEnabled: true,
            keyboardShortcutsEnabled: true,
            gridEnabled: true,
            gridSize: 15,
            gridColor: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
            measurement: {
                system: 'metric',
                baseUnit: 'm',
                unitsPerGridSpace: 0.25,
                display: 'auto',
                labels: true,
                connectorColor: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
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
                toast.error(failure.message);
            },
        },
    });

    canvasState.value = canvasEngine.value.getState();
});

onBeforeUnmount(function () {
    canvasEngine.value?.destroy();
    canvasEngine.value = null;
});

// endregion
</script>

<template>
    <div class="flex min-h-svh w-full justify-end">

        <!-- Tools -->
        <Sidebar side="left" size="icon" collapsible="none" class="min-h-svh shrink-0 border-r border-sidebar-border">

            <!-- Tools -->
            <SidebarContent>
                <SidebarMenu class="gap-2">
                    <SidebarMenuItem v-for="tool in tools" :key="tool.tool">
                        <SidebarMenuButton size="icon" :tooltip="tool.shortcut ? tool.shortcut + ' · ' + tool.label : tool.label" :is-active="canvasState?.tool === tool.tool && !canvasState?.vertexEditingId" @click="selectTool(tool.tool)">
                            <component :is="tool.icon" />
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarContent>
        </Sidebar>
        <div class="relative min-w-0 flex-1" @contextmenu.capture="selectContextShape">

            <!-- Shape actions -->
            <ContextMenu>
                <ContextMenuTrigger as-child>
                    <canvas ref="canvasElement" class="absolute inset-0 block size-full touch-none outline-none"> Your browser needs Canvas 2D support. </canvas>
                </ContextMenuTrigger>

                <ContextMenuContent v-if="contextShape">

                    <!-- Edit label -->
                    <ContextMenuItem :disabled="contextShape.locked" @select="editContextLabel">
                        <Pencil />
                        Edit Label
                    </ContextMenuItem>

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

        </div>

        <!-- Details -->
        <Sidebar side="right" collapsible="none" class="min-h-svh border-l border-sidebar-border">

            <!-- Details -->
            <SidebarContent class="gap-2 p-4">
                <h2 class="text-sm font-semibold">Areas in Zone</h2>

                <Button v-for="shape in canvasState?.shapes ?? []" :key="shape.id" type="button" :variant="canvasState?.selectedIds.includes(shape.id) ? 'primary' : 'outline'" class="w-full justify-start" @click="toggleShapeSelection(shape.id)">
                    {{ shape.label }}
                </Button>
            </SidebarContent>

            <!-- Overview -->
            <SidebarFooter>
                <CanvasOverview :engine="canvasEngine" :state="canvasState" />
            </SidebarFooter>
        </Sidebar>
    </div>

    <!-- Edit Label -->
    <Dialog
        :open="labelDialogOpen"
        :dismissible="true"
        :processing="false"
        @update:open="labelDialogOpen = $event">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Label</DialogTitle>
                <DialogDescription>Enter a name for this shape.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="shape-label-form" @submit.prevent="saveShapeLabel">

                    <!-- Shape Label -->
                    <Input
                        id="shape-label"
                        type="text"
                        v-model="shapeLabel"
                        placeholder="Class A-2"
                        required
                        autofocus />
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" size="default" variant="outline">
                        Cancel
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" size="default" variant="primary" form="shape-label-form">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
