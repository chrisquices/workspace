<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select';
import { Switch } from 'workspace-packages/ui/switch';
import { Textarea } from 'workspace-packages/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from 'workspace-packages/ui/toggle-group';
import { createCanvas } from 'workspace-packages/ui-engines/canvas';
import type { CanvasEngine, CanvasExportOptions, CanvasReactiveConfig, CanvasShapeConfig, CanvasShapeUpdate, CanvasState, CanvasStyle, CanvasTool } from 'workspace-packages/ui-engines/canvas';

type ImageType = NonNullable<CanvasExportOptions['type']>;

const canvasElement = ref<HTMLCanvasElement | null>(null);
const engine = shallowRef<CanvasEngine | null>(null);
const state = shallowRef<CanvasState | null>(null);
const errors = ref<string[]>([]);
const importing = ref(false);
const exporting = ref(false);
const exportType = ref<ImageType>('image/png');
const exportScale = ref(1);
const downloadUrls = new Set<string>();
const tools: Array<{ value: CanvasTool; label: string }> = [
    { value: 'select', label: 'Select' }, { value: 'hand', label: 'Pan' },
    { value: 'draw', label: 'Draw' }, { value: 'eraser', label: 'Eraser' },
    { value: 'rectangle', label: 'Rectangle' }, { value: 'ellipse', label: 'Ellipse' },
    { value: 'diamond', label: 'Diamond' }, { value: 'triangle', label: 'Triangle' },
    { value: 'line', label: 'Line' }, { value: 'arrow', label: 'Arrow' },
    { value: 'text', label: 'Text' }, { value: 'note', label: 'Note' }
];
const orders = ['front', 'forward', 'backward', 'back'] as const;
const alignments = ['left', 'center', 'right', 'top', 'middle', 'bottom'] as const;
const styleText = [
    { key: 'stroke', label: 'Stroke color' }, { key: 'fill', label: 'Fill color / transparent' }, { key: 'fontFamily', label: 'Font family' }
] as const;
const styleNumbers = [
    { key: 'strokeWidth', label: 'Stroke width', min: 0, max: 128, step: 0.5 },
    { key: 'fontSize', label: 'Font size', min: 1, max: 512, step: 1 },
    { key: 'lineHeight', label: 'Line height', min: 0.1, max: 10, step: 0.1 }
] as const;
const styleChoices = [
    { key: 'dash', label: 'Stroke pattern', options: ['solid', 'dashed', 'dotted'] },
    { key: 'fontWeight', label: 'Font weight', options: ['normal', 'bold'] },
    { key: 'textAlign', label: 'Text alignment', options: ['left', 'center', 'right'] }
] as const;
const geometryNumbers = [
    { key: 'x', label: 'X', min: -1000000, max: 1000000, step: 1 },
    { key: 'y', label: 'Y', min: -1000000, max: 1000000, step: 1 },
    { key: 'width', label: 'Width', min: 1, max: 10000, step: 1 },
    { key: 'height', label: 'Height', min: 1, max: 10000, step: 1 },
    { key: 'rotation', label: 'Rotation', min: -36000, max: 36000, step: 1 },
    { key: 'opacity', label: 'Opacity', min: 0, max: 1, step: 0.05 }
] as const;
const flags = [
    { key: 'gridEnabled', label: 'Grid' }, { key: 'snappingEnabled', label: 'Snapping' },
    { key: 'keyboardShortcutsEnabled', label: 'Keyboard shortcuts' }, { key: 'wheelZoomEnabled', label: 'Wheel zoom' },
    { key: 'dragPanEnabled', label: 'Drag pan' }, { key: 'pinchZoomEnabled', label: 'Pinch zoom' }
] as const;
const viewNumbers = [
    { key: 'gridSize', label: 'Grid size', min: 1, step: 1 }, { key: 'snapDistance', label: 'Snap distance', min: 0, step: 1 },
    { key: 'minZoom', label: 'Minimum zoom', min: 0.01, step: 0.05 }, { key: 'maxZoom', label: 'Maximum zoom', min: 0.01, step: 0.5 }
] as const;
const sampleShapes: CanvasShapeConfig[] = [
    { id: 'sample-card', type: 'rectangle', x: 60, y: 60, width: 310, height: 160, groupId: 'sample-heading', style: { fill: '#e0e7ff', stroke: '#6366f1' } },
    { id: 'sample-title', type: 'text', x: 85, y: 90, width: 260, height: 90, groupId: 'sample-heading', text: 'Make something.\nMove it around.', style: { stroke: '#312e81', fontSize: 28, fontWeight: 'bold' } },
    { id: 'sample-note', type: 'note', x: 470, y: 60, width: 220, height: 170, text: 'Double-click to edit.\nShift-click to select more.\nTry the drawing tools.', style: { fill: '#fef3c7', stroke: '#92400e', fontSize: 20 } },
    { id: 'sample-arrow', type: 'arrow', x: 380, y: 145, width: 70, height: 25, points: [{ x: 0, y: 0 }, { x: 70, y: 25 }], style: { stroke: '#0f766e', strokeWidth: 3 } },
    { id: 'sample-ellipse', type: 'ellipse', x: 100, y: 300, width: 130, height: 100, style: { fill: '#ccfbf1', stroke: '#0f766e' } },
    { id: 'sample-diamond', type: 'diamond', x: 300, y: 285, width: 120, height: 120, style: { fill: '#fce7f3', stroke: '#be185d' } },
    { id: 'sample-drawing', type: 'draw', x: 490, y: 310, width: 150, height: 60, points: [{ x: 0, y: 40 }, { x: 30, y: 0 }, { x: 70, y: 60 }, { x: 110, y: 10 }, { x: 150, y: 35 }], style: { stroke: '#ea580c', strokeWidth: 5 } }
];
const selectedShapes = computed(() => {
    const snapshot = state.value;
    const ids = new Set(snapshot?.selectedIds);

    return snapshot?.shapes.filter(function (shape) {
        return ids.has(shape.id);
    }) ?? [];
});
const selectedShape = computed(() => selectedShapes.value.length === 1 ? selectedShapes.value[0] : null);
const appearance = computed(() => selectedShapes.value.find(function (shape) {
    return !shape.locked;
})?.style ?? state.value?.style);
const selectionUnits = computed(() => new Set(selectedShapes.value.map(function (shape) {
    return shape.groupId ?? shape.id;
})).size);
const busy = computed(() => importing.value || (state.value?.interaction ?? 'idle') !== 'idle' || Boolean(state.value?.editingId));
const shortcuts = computed(() => engine.value?.listKeyboardShortcuts() ?? []);
const toolbarActions = computed(() => [
    { method: 'applyUndo', label: 'Undo', disabled: !state.value?.canUndo },
    { method: 'applyRedo', label: 'Redo', disabled: !state.value?.canRedo },
    { method: 'selectAll', label: 'Select all', disabled: !state.value?.shapes.length },
    { method: 'addSelectionCopies', label: 'Duplicate', disabled: !state.value?.selectedIds.length },
    { method: 'removeSelection', label: 'Delete', disabled: !state.value?.selectedIds.length },
    { method: 'clear', label: 'Clear', disabled: !state.value?.shapes.length }
] as const);
const viewActions = computed(() => [
    { method: 'zoomOut', label: 'Zoom out', disabled: false }, { method: 'reset', label: '100%', disabled: false },
    { method: 'zoomIn', label: 'Zoom in', disabled: false }, { method: 'zoomToFit', label: 'Fit all', disabled: !state.value?.shapes.length },
    { method: 'zoomToSelection', label: 'Fit selection', disabled: !state.value?.selectedIds.length }
] as const);

onMounted(function () {
    if (!canvasElement.value) return;

    engine.value = createCanvas({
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
            onChange(next) {
                state.value = next;
            },
            onError(failure) {
                reportFailure(failure.message);
            }
        }
    });
    state.value = engine.value.getState();
    loadSample();
});

onBeforeUnmount(function () {
    engine.value?.destroy();
    engine.value = null;

    for (const url of downloadUrls) URL.revokeObjectURL(url);

    downloadUrls.clear();
});

function reportFailure(cause: unknown) {
    errors.value = [...errors.value.slice(-4), cause instanceof Error ? cause.message : String(cause)];
}

function applyConfig<K extends keyof CanvasReactiveConfig>(key: K, value: CanvasReactiveConfig[K]) {
    if (!engine.value) return;

    try {
        engine.value.config[key] = value;
    } catch (cause) {
        reportFailure(cause);
    }
}

function applyStyle(changes: Partial<CanvasStyle>) {
    const current = engine.value;
    if (!current) return;

    try {
        current.config.style = changes;
        current.setShapes(selectedShapes.value.map(function (shape) {
            return { id: shape.id, changes: { style: changes } };
        }));
    } catch (cause) {
        reportFailure(cause);
    }
}

function applySelection(changes: CanvasShapeUpdate) {
    if (!engine.value) return;

    try {
        engine.value.setShapes(selectedShapes.value.map(function (shape) {
            return { id: shape.id, changes: changes };
        }));
    } catch (cause) {
        reportFailure(cause);
    }
}

function loadSample() {
    const current = engine.value;
    if (!current) return;

    try {
        current.config.document = { format: 'ui-interactions/canvas', version: 1, background: '#ffffff', shapes: [] };
        current.addShapes(sampleShapes);
        current.zoomToFit();
        current.clearHistory();
    } catch (cause) {
        reportFailure(cause);
    }
}

function downloadBlob(blob: Blob, filename: string) {
    const document = canvasElement.value?.ownerDocument;
    if (!document) return;

    const url = URL.createObjectURL(blob);
    downloadUrls.add(url);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
        URL.revokeObjectURL(url);
        downloadUrls.delete(url);
    }, 0);
}

function saveDocument() {
    if (!engine.value) return;

    try {
        const json = JSON.stringify(engine.value.getSerializedDocument(), null, 2);
        downloadBlob(new Blob([json], { type: 'application/json' }), 'canvas-playground.json');
    } catch (cause) {
        reportFailure(cause);
    }
}

async function importDocument(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const current = engine.value;
    if (!file || !current) return;

    importing.value = true;

    try {
        const json = await file.text();
        if (engine.value !== current) return;

        current.config.document = json;
        current.zoomToFit();
    } catch (cause) {
        reportFailure(cause);
    } finally {
        input.value = '';
        importing.value = false;
    }
}

async function exportImage() {
    const current = engine.value;
    if (!current || exporting.value) return;

    exporting.value = true;

    try {
        const blob = await current.createImageExport({ type: exportType.value, scale: exportScale.value });
        if (!blob || engine.value !== current) return;

        const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
        downloadBlob(blob, `canvas-playground.${extension}`);
    } catch (cause) {
        reportFailure(cause);
    } finally {
        exporting.value = false;
    }
}
</script>

<template>
    <div class="space-y-4">
        <header class="space-y-2">
            <h1 class="text-2xl font-semibold tracking-tight">Canvas playground</h1>
            <p class="text-sm text-foreground-muted">Draw, edit, and arrange shapes. Changes stay in this playground until you save or export them.</p>
        </header>

        <div v-if="engine && state" class="space-y-3 rounded-lg border border-border bg-card p-3">

            <!-- Drawing tools -->
            <ToggleGroup type="single" :model-value="state.tool" variant="outline" size="sm" class="w-full flex-wrap justify-start gap-1" @update:model-value="engine && $event && (engine.config.tool = $event as CanvasTool)">

                <!-- Tool -->
                <ToggleGroupItem v-for="tool in tools" :key="tool.value" :value="tool.value" :disabled="importing || state.tool === tool.value" class="rounded-md! disabled:opacity-100">
                    {{ tool.label }}
                </ToggleGroupItem>
            </ToggleGroup>

            <div class="flex flex-wrap items-center gap-2 border-t border-border pt-3">

                <!-- Canvas action -->
                <Button v-for="action in toolbarActions" :key="action.method" type="button" :variant="action.method === 'removeSelection' ? 'destructive' : 'outline'" size="sm" :disabled="busy || action.disabled" @click="engine?.[action.method]()">
                    {{ action.label }}
                </Button>

                <!-- Load sample -->
                <Button type="button" variant="outline" size="sm" :disabled="busy" @click="loadSample">
                    Load sample
                </Button>
            </div>
        </div>

        <div v-if="errors.length" class="space-y-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm">
            <p v-for="(message, index) in errors" :key="index">{{ message }}</p>

            <!-- Dismiss -->
            <Button type="button" variant="outline" size="sm" @click="errors.splice(0)">
                Dismiss
            </Button>
        </div>

        <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
            <div class="min-w-0 space-y-3">
                <div class="relative h-[min(70svh,720px)] min-h-96 overflow-hidden rounded-lg border border-border bg-white">
                    <canvas ref="canvasElement" :tabindex="importing ? -1 : 0" :class="[
                        'absolute inset-0 block size-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                        importing && 'pointer-events-none',
                    ]">
                        Your browser needs Canvas 2D support to use this playground.
                    </canvas>
                </div>

                <div v-if="engine && state" class="flex flex-wrap items-center gap-2">

                    <!-- View action -->
                    <Button v-for="action in viewActions" :key="action.method" type="button" variant="outline" size="sm" :disabled="importing || action.disabled" @click="engine?.[action.method]()">
                        {{ action.label }}
                    </Button>

                    <p class="text-xs text-foreground-muted">{{ Math.round(state.camera.zoom * 100) }}% · {{ state.shapes.length }} shapes · {{ state.selectedIds.length }} selected · {{ state.interaction }}</p>
                </div>

                <div v-if="engine && state?.editingId" class="flex flex-wrap items-center gap-2">

                    <!-- Apply text -->
                    <Button type="button" variant="primary" size="sm" @pointerdown.prevent @click="engine?.applyTextChanges()">
                        Apply text
                    </Button>

                    <!-- Cancel text -->
                    <Button type="button" variant="outline" size="sm" @pointerdown.prevent @click="engine?.resetTextEditing()">
                        Cancel text
                    </Button>
                </div>

                <details class="rounded-lg border border-border p-3">
                    <summary class="cursor-pointer text-sm font-medium">Keyboard shortcuts</summary>
                    <dl class="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div v-for="shortcut in shortcuts" :key="shortcut.key" class="flex justify-between gap-4">
                            <dt class="font-mono">{{ shortcut.key }}</dt>
                            <dd class="text-right text-foreground-muted">{{ shortcut.description }}</dd>
                        </div>
                    </dl>
                </details>
            </div>

            <aside v-if="engine && state && appearance" class="space-y-4 xl:max-h-[max(24rem,min(70svh,720px))] xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
                <section class="space-y-3 rounded-lg border border-border bg-card p-4" @focusin="engine?.startTransaction()" @focusout="engine?.applyTransaction()">
                    <h2 class="text-sm font-semibold">Appearance</h2>
                    <p class="text-xs text-foreground-muted">Sets the drawing style and updates selected, unlocked shapes.</p>
                    <div v-for="field in styleText" :key="field.key" class="space-y-1.5">
                        <Label :for="`canvas-style-${field.key}`">{{ field.label }}</Label>

                        <!-- Style text -->
                        <Input
                            :id="`canvas-style-${field.key}`"
                            type="text"
                            :model-value="appearance[field.key]"
                            :disabled="busy"
                            @change="applyStyle({ [field.key]: ($event.target as HTMLInputElement).value })" />
                    </div>
                    <div v-for="field in styleNumbers" :key="field.key" class="space-y-1.5">
                        <Label :for="`canvas-style-${field.key}`">{{ field.label }}</Label>

                        <!-- Numeric style -->
                        <Input
                            :id="`canvas-style-${field.key}`"
                            type="number"
                            :model-value="appearance[field.key]"
                            :min="field.min"
                            :max="field.max"
                            :step="field.step"
                            :disabled="busy"
                            @change="applyStyle({ [field.key]: Number(($event.target as HTMLInputElement).value) })" />
                    </div>
                    <div v-for="field in styleChoices" :key="field.key" class="space-y-1.5">
                        <Label :for="`canvas-style-${field.key}`">{{ field.label }}</Label>

                        <!-- Style choice -->
                        <NativeSelect :id="`canvas-style-${field.key}`" :model-value="appearance[field.key]" :disabled="busy" class="w-full" @update:model-value="applyStyle({ [field.key]: String($event) })">
                            <NativeSelectOption v-for="option in field.options" :key="option" :value="option" class="capitalize">{{ option }}</NativeSelectOption>
                        </NativeSelect>
                    </div>
                    <div class="space-y-1.5">
                        <Label for="canvas-background">Background</Label>

                        <!-- Canvas background -->
                        <Input
                            id="canvas-background"
                            type="text"
                            :model-value="state.background"
                            :disabled="busy"
                            @change="applyConfig('backgroundColor', ($event.target as HTMLInputElement).value)" />
                    </div>
                </section>

                <section class="space-y-3 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Selection</h2>
                    <p v-if="!state.selectedIds.length" class="text-xs text-foreground-muted">Select a shape to edit it. Shift-click or drag a marquee to select several.</p>
                    <div class="flex flex-wrap gap-2">

                        <!-- Group -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy || selectedShapes.length < 2" @click="engine?.setSelectionGroup()">
                            Group
                        </Button>

                        <!-- Ungroup -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy || !state.selectedIds.length" @click="engine?.clearSelectionGroup()">
                            Ungroup
                        </Button>

                        <!-- Deselect -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy || !state.selectedIds.length" @click="engine?.clearSelection()">
                            Deselect
                        </Button>
                    </div>
                    <div v-if="selectedShape" class="grid grid-cols-2 gap-2" @focusin="engine?.startTransaction()" @focusout="engine?.applyTransaction()">
                        <div v-for="field in geometryNumbers" :key="field.key" class="space-y-1.5">
                            <Label :for="`canvas-shape-${field.key}`">{{ field.label }}</Label>

                            <!-- Shape geometry -->
                            <Input
                                :id="`canvas-shape-${field.key}`"
                                type="number"
                                :model-value="selectedShape[field.key]"
                                :min="field.min"
                                :max="field.max"
                                :step="field.step"
                                :disabled="busy || selectedShape.locked"
                                @change="applySelection({ [field.key]: Number(($event.target as HTMLInputElement).value) })" />
                        </div>
                    </div>
                    <div v-if="selectedShape && ['text', 'note'].includes(selectedShape.type)" class="space-y-1.5" @focusin="engine?.startTransaction()" @focusout="engine?.applyTransaction()">
                        <Label for="canvas-shape-text">Text</Label>

                        <!-- Shape text -->
                        <Textarea id="canvas-shape-text" :model-value="selectedShape.text" :disabled="busy || selectedShape.locked" @change="applySelection({ text: ($event.target as HTMLTextAreaElement).value })" />
                    </div>
                    <div class="flex flex-wrap gap-2">

                        <!-- Selection layer order -->
                        <Button v-for="order in orders" :key="order" type="button" variant="outline" size="sm" :disabled="busy || !state.selectedIds.length" class="capitalize" @click="engine?.setSelectionOrder(order)">
                            {{ order }}
                        </Button>
                    </div>
                    <div class="flex flex-wrap gap-2">

                        <!-- Selection alignment -->
                        <Button v-for="alignment in alignments" :key="alignment" type="button" variant="outline" size="sm" :disabled="busy || selectionUnits < 2" @click="engine?.setSelectionAlignment(alignment)">
                            Align {{ alignment }}
                        </Button>
                    </div>
                    <div class="flex flex-wrap gap-2">

                        <!-- Space horizontally -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy || selectionUnits < 3" @click="engine?.setSelectionDistribution('x')">
                            Space horizontally
                        </Button>

                        <!-- Space vertically -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy || selectionUnits < 3" @click="engine?.setSelectionDistribution('y')">
                            Space vertically
                        </Button>
                    </div>
                </section>

                <section class="space-y-3 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">View settings</h2>
                    <div v-for="flag in flags" :key="flag.key" class="flex items-center justify-between gap-3">
                        <Label :for="`canvas-${flag.key}`">{{ flag.label }}</Label>

                        <!-- View feature -->
                        <Switch :id="`canvas-${flag.key}`" :model-value="engine.config[flag.key]" :disabled="importing" @update:model-value="engine && (engine.config[flag.key] = $event)" />
                    </div>
                    <div class="space-y-1.5">
                        <Label for="canvas-wheel-mode">Wheel behavior</Label>

                        <!-- Wheel behavior -->
                        <NativeSelect id="canvas-wheel-mode" :model-value="engine.config.wheelMode" :disabled="importing" class="w-full" @update:model-value="engine && typeof $event === 'string' && (engine.config.wheelMode = $event as 'pan' | 'zoom')">
                            <NativeSelectOption value="pan">Pan</NativeSelectOption>
                            <NativeSelectOption value="zoom">Zoom</NativeSelectOption>
                        </NativeSelect>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div v-for="field in viewNumbers" :key="field.key" class="space-y-1.5">
                            <Label :for="`canvas-${field.key}`">{{ field.label }}</Label>

                            <!-- View setting -->
                            <Input
                                :id="`canvas-${field.key}`"
                                type="number"
                                :model-value="engine.config[field.key]"
                                :min="field.min"
                                :step="field.step"
                                :disabled="importing"
                                @change="applyConfig(field.key, Number(($event.target as HTMLInputElement).value))" />
                        </div>
                    </div>
                </section>

                <section class="space-y-3 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Document</h2>
                    <div class="flex flex-wrap gap-2">

                        <!-- Save JSON -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy" @click="saveDocument">
                            Save JSON
                        </Button>

                        <!-- Clear history -->
                        <Button type="button" variant="outline" size="sm" :disabled="busy || (!state.undoCount && !state.redoCount)" @click="engine?.clearHistory()">
                            Clear history
                        </Button>
                    </div>
                    <p class="text-xs text-foreground-muted">{{ state.undoCount }} undo steps · {{ state.redoCount }} redo steps</p>
                    <div class="space-y-1.5">
                        <Label for="canvas-import">Import JSON</Label>

                        <!-- Document file -->
                        <Input
                            id="canvas-import"
                            type="file"
                            accept=".json,application/json"
                            :disabled="busy"
                            @change="importDocument" />
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div class="space-y-1.5">
                            <Label for="canvas-export-type">Image format</Label>

                            <!-- Export format -->
                            <NativeSelect id="canvas-export-type" :model-value="exportType" :disabled="exporting" class="w-full" @update:model-value="typeof $event === 'string' && (exportType = $event as ImageType)">
                                <NativeSelectOption value="image/png">PNG</NativeSelectOption>
                                <NativeSelectOption value="image/jpeg">JPEG</NativeSelectOption>
                                <NativeSelectOption value="image/webp">WebP</NativeSelectOption>
                            </NativeSelect>
                        </div>
                        <div class="space-y-1.5">
                            <Label for="canvas-export-scale">Export scale</Label>

                            <!-- Export scale -->
                            <Input
                                id="canvas-export-scale"
                                type="number"
                                :model-value="exportScale"
                                :min="0.1"
                                :max="16"
                                :step="0.1"
                                :disabled="exporting"
                                @update:model-value="exportScale = Number($event)" />
                        </div>
                    </div>

                    <!-- Export image -->
                    <Button type="button" variant="primary" size="sm" :disabled="busy || exporting || !state.shapes.length" :loading="exporting" class="w-full" @click="exportImage">
                        Export image
                    </Button>
                </section>

                <section class="space-y-3 rounded-lg border border-border bg-card p-4">
                    <h2 class="text-sm font-semibold">Layers</h2>
                    <p v-if="!state.shapes.length" class="text-xs text-foreground-muted">Draw a shape or load the sample to get started.</p>
                    <div class="max-h-80 space-y-2 overflow-y-auto">
                        <div v-for="shape in [...state.shapes].reverse()" :key="shape.id" class="space-y-2 rounded-md border border-border p-2">

                            <!-- Select layer -->
                            <Button type="button" :variant="state.selectedIds.includes(shape.id) ? 'secondary' : 'ghost'" size="sm" :disabled="busy || !shape.visible" class="w-full justify-start truncate" @click="engine?.setSelection([shape.id])">
                                {{ shape.text || shape.type }}
                            </Button>

                            <div class="flex items-center justify-between gap-2">
                                <Label :for="`canvas-visible-${shape.id}`">Visible</Label>

                                <!-- Layer visibility -->
                                <Switch :id="`canvas-visible-${shape.id}`" :model-value="shape.visible" :disabled="busy || shape.locked" @update:model-value="engine?.setShape(shape.id, { visible: $event })" />
                                <Label :for="`canvas-locked-${shape.id}`">Locked</Label>

                                <!-- Layer lock -->
                                <Switch :id="`canvas-locked-${shape.id}`" :model-value="shape.locked" :disabled="busy" @update:model-value="engine?.setShape(shape.id, { locked: $event })" />
                            </div>
                        </div>
                    </div>
                </section>
            </aside>
        </div>
    </div>
</template>
