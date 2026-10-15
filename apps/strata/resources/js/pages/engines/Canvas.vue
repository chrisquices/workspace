<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import {
    ArrowDownToLine,
    ArrowUpRight,
    BringToFront,
    Circle,
    Copy,
    Diamond,
    Eraser,
    FileImage,
    FolderOpen,
    Group,
    Hand,
    Minus,
    MousePointer2,
    Pencil,
    Plus,
    Redo2,
    Scan,
    SendToBack,
    Slash,
    Square,
    StickyNote,
    Trash2,
    Triangle,
    Type,
    Undo2,
    Ungroup,
} from '@lucide/vue';
import {
    computed,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    watch,
} from 'vue';
import type { Component } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import {
    NativeSelect,
    NativeSelectOption,
} from 'workspace-packages/ui/native-select';
import { Switch } from 'workspace-packages/ui/switch';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from 'workspace-packages/ui/tooltip';
import { createCanvas } from 'workspace-packages/ui-interactions/canvas';
import type {
    CanvasEngine,
    CanvasShapeConfig,
    CanvasState,
    CanvasStyle,
    CanvasTool,
} from 'workspace-packages/ui-interactions/canvas';
import ComponentHeader from '@/components/app/catalog/ComponentHeader.vue';
import ComponentHeaderDescription from '@/components/app/catalog/ComponentHeaderDescription.vue';
import ComponentHeaderTitle from '@/components/app/catalog/ComponentHeaderTitle.vue';

const surface = ref<HTMLCanvasElement | null>(null);
const fileInput = shallowRef<InstanceType<typeof Input> | null>(null);
const state = shallowRef<CanvasState | null>(null);
const error = ref('');
const status = ref(
    'Changes stay in this tab. Save a JSON file to keep your board.',
);
const importing = ref(false);
const exporting = ref(false);
const fontSize = ref<string | number>(24);
const shortcuts = ref<Array<{ key: string; description: string }>>([]);
const downloads = new Map<string, number>();
let engine: CanvasEngine | null = null;

const tools: Array<{
    id: CanvasTool;
    label: string;
    icon: Component;
    key?: string;
}> = [
    { id: 'select', label: 'Select', icon: MousePointer2, key: 'V' },
    { id: 'hand', label: 'Pan', icon: Hand, key: 'H' },
    { id: 'draw', label: 'Draw', icon: Pencil, key: 'B' },
    { id: 'eraser', label: 'Erase', icon: Eraser, key: 'E' },
    { id: 'rectangle', label: 'Rectangle', icon: Square, key: 'R' },
    { id: 'ellipse', label: 'Ellipse', icon: Circle, key: 'O' },
    { id: 'diamond', label: 'Diamond', icon: Diamond, key: 'D' },
    { id: 'triangle', label: 'Triangle', icon: Triangle },
    { id: 'line', label: 'Line', icon: Slash, key: 'L' },
    { id: 'arrow', label: 'Arrow', icon: ArrowUpRight, key: 'A' },
    { id: 'text', label: 'Text', icon: Type, key: 'T' },
    { id: 'note', label: 'Sticky note', icon: StickyNote, key: 'N' },
];

const fills = [
    { value: 'transparent', label: 'None' },
    { value: '#ffffff', label: 'White' },
    { value: '#fef08a', label: 'Yellow' },
    { value: '#dbeafe', label: 'Blue' },
    { value: '#dcfce7', label: 'Green' },
    { value: '#fce7f3', label: 'Pink' },
    { value: '#ede9fe', label: 'Violet' },
];

const selectedShapes = computed(() => {
    const ids = new Set(state.value?.selectedIds);

    return state.value?.shapes.filter((shape) => ids.has(shape.id)) ?? [];
});
const style = computed(
    () => selectedShapes.value[0]?.style ?? state.value?.style,
);
const customFill = computed(
    () =>
        style.value && !fills.some((fill) => fill.value === style.value?.fill),
);
const strokeColor = computed(() =>
    /^#[\da-f]{6}$/i.test(style.value?.stroke ?? '')
        ? style.value?.stroke
        : '#1e293b',
);
const hasSelection = computed(() => selectedShapes.value.length > 0);
const hasGroup = computed(() =>
    selectedShapes.value.some((shape) => shape.groupId !== null),
);
const zoom = computed(() => Math.round((state.value?.camera.zoom ?? 1) * 100));
const activeTool = computed(
    () =>
        tools.find((tool) => tool.id === state.value?.tool)?.label ?? 'Select',
);

watch(
    () => style.value?.fontSize,
    (value) => {
        fontSize.value = value ?? 24;
    },
    { immediate: true },
);

function run(action: (canvas: CanvasEngine) => unknown): void {
    if (!engine) {
        return;
    }

    error.value = '';
    action(engine);
    surface.value?.focus({ preventScroll: true });
}

function updateStyle(changes: Partial<CanvasStyle>): void {
    if (!engine) {
        return;
    }

    error.value = '';
    const ids = state.value?.selectedIds ?? [];
    engine.setStyle(changes);

    if (ids.length) {
        engine.setShapes(
            ids.map((id) => ({ id, changes: { style: changes } })),
        );
    }
}

function inputValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
}

function updateFontSize(event: Event): void {
    const value = Number(inputValue(event));

    if (Number.isFinite(value) && value >= 8 && value <= 144) {
        updateStyle({ fontSize: value });
    } else {
        fontSize.value = style.value?.fontSize ?? 24;
        error.value =
            'Text size must be between 8 and 144. The previous size has been kept.';
    }
}

function addExample(canvas: CanvasEngine): void {
    const shapes: CanvasShapeConfig[] = [
        {
            type: 'text',
            x: 24,
            y: 16,
            width: 580,
            text: 'A little space for a big idea.',
            style: { stroke: '#0f172a', fontSize: 32, fontWeight: 'bold' },
        },
        {
            type: 'text',
            x: 24,
            y: 64,
            width: 620,
            text: 'Draw something. Move it around. Make it yours.',
            style: { stroke: '#64748b', fontSize: 18 },
        },
        {
            type: 'note',
            x: 28,
            y: 128,
            width: 210,
            height: 180,
            rotation: -4,
            text: '01 / Start here\n\nDouble-click to edit this note.',
            style: {
                stroke: '#713f12',
                fill: '#fef08a',
                strokeWidth: 0,
                fontSize: 21,
            },
        },
        {
            type: 'note',
            x: 282,
            y: 142,
            width: 210,
            height: 180,
            rotation: 3,
            text: '02 / Try a tool\n\nSketch, add shapes, or connect ideas.',
            style: {
                stroke: '#1e3a8a',
                fill: '#dbeafe',
                strokeWidth: 0,
                fontSize: 21,
            },
        },
        {
            type: 'ellipse',
            x: 556,
            y: 156,
            width: 116,
            height: 116,
            style: { stroke: '#7c3aed', fill: '#ede9fe', strokeWidth: 3 },
        },
        {
            type: 'arrow',
            x: 508,
            y: 196,
            width: 36,
            height: 12,
            points: [
                { x: 0, y: 12 },
                { x: 36, y: 0 },
            ],
            style: { stroke: '#7c3aed', strokeWidth: 3 },
        },
        {
            type: 'draw',
            x: 550,
            y: 292,
            width: 128,
            height: 32,
            points: [
                { x: 0, y: 22 },
                { x: 20, y: 6 },
                { x: 40, y: 28 },
                { x: 64, y: 4 },
                { x: 88, y: 28 },
                { x: 108, y: 6 },
                { x: 128, y: 20 },
            ],
            style: { stroke: '#7c3aed', strokeWidth: 4 },
        },
        {
            type: 'text',
            x: 28,
            y: 368,
            width: 640,
            text: 'Space + drag to explore  ·  Ctrl/Cmd + wheel to zoom',
            style: { stroke: '#64748b', fontSize: 16 },
        },
    ];
    canvas.addShapes(shapes);
    canvas.zoomToFit(36);
}

function download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    downloads.set(
        url,
        window.setTimeout(() => {
            URL.revokeObjectURL(url);
            downloads.delete(url);
        }, 1000),
    );
}

function saveDocument(): void {
    if (!engine) {
        return;
    }

    engine.applyTextChanges();
    const json = JSON.stringify(engine.getSerializedDocument(), null, 2);
    download(
        new Blob([json], { type: 'application/json' }),
        'strata-canvas.json',
    );
    status.value = 'JSON downloaded. Open it here to keep editing.';
}

async function openDocument(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const current = engine;
    input.value = '';

    if (!file || !current) {
        return;
    }

    importing.value = true;
    error.value = '';

    try {
        const document: unknown = JSON.parse(await file.text());

        if (engine !== current) {
            return;
        }

        if (current.load(document)) {
            current.zoomToFit(36);
            status.value = `Opened ${file.name}.`;
            surface.value?.focus({ preventScroll: true });
        } else if (!error.value) {
            error.value = 'This file could not be opened as a canvas document.';
        }
    } catch {
        if (engine === current) {
            error.value =
                'Could not read this JSON file. Your board has not been replaced.';
        }
    } finally {
        if (engine === current) {
            importing.value = false;
        }
    }
}

async function exportImage(): Promise<void> {
    const current = engine;

    if (!current || exporting.value) {
        return;
    }

    exporting.value = true;
    error.value = '';
    current.applyTextChanges();

    try {
        const blob = await current.createImageExport({ scale: 2, padding: 32 });

        if (engine !== current) {
            return;
        }

        if (blob) {
            download(blob, 'strata-canvas.png');
            status.value = 'PNG downloaded.';
        } else if (!error.value) {
            error.value =
                'The image could not be exported. Try a smaller board.';
        }
    } catch {
        if (engine === current) {
            error.value =
                'The image could not be exported. Try a smaller board.';
        }
    } finally {
        if (engine === current) {
            exporting.value = false;
        }
    }
}

onMounted(() => {
    if (!surface.value) {
        return;
    }

    try {
        engine = createCanvas(surface.value, {
            background: '#ffffff',
            grid: true,
            snapping: true,
            style: {
                stroke: '#1e293b',
                fill: 'transparent',
                strokeWidth: 2,
                fontSize: 24,
            },
            onChange: (next) => {
                state.value = next;
            },
            onError: (failure) => {
                error.value = failure.message;
            },
        });
        addExample(engine);
        engine.clearHistory();
        state.value = engine.getState();
        shortcuts.value = engine.listKeyboardShortcuts();
    } catch {
        engine?.destroy();
        engine = null;
        state.value = null;
        error.value =
            'The canvas could not start. Reload this page in a browser with Canvas 2D support.';
    }
});

onBeforeUnmount(() => {
    engine?.destroy();
    engine = null;

    for (const [url, timer] of downloads) {
        window.clearTimeout(timer);
        URL.revokeObjectURL(url);
    }

    downloads.clear();
});
</script>

<template>
    <div class="min-w-0">
        <Head title="Canvas" />

        <ComponentHeader>
            <ComponentHeaderTitle>Canvas</ComponentHeaderTitle>
            <ComponentHeaderDescription>
                An infinite space to draw, connect ideas, and move things
                around. Try the tools below, or start with a blank board.
            </ComponentHeaderDescription>
        </ComponentHeader>

        <TooltipProvider :delay-duration="250">
            <section
                class="mt-6 overflow-hidden rounded-xl border border-border bg-surface shadow-xs"
                aria-label="Interactive canvas demo"
            >
                <div
                    class="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3"
                >
                    <div>
                        <h2 class="text-sm font-semibold">Your canvas</h2>
                        <p class="mt-0.5 text-xs text-foreground-muted">
                            Draw freely. Every edit can be undone.
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <!-- Open a saved canvas document -->
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            :disabled="!state || importing"
                            @click="fileInput?.$el.click()"
                        >
                            <FolderOpen aria-hidden="true" />
                            {{ importing ? 'Opening…' : 'Open JSON' }}
                        </Button>
                        <!-- Save the editable document -->
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            :disabled="!state"
                            @click="saveDocument"
                        >
                            <ArrowDownToLine aria-hidden="true" />
                            Save JSON
                        </Button>
                        <!-- Export an image of the board -->
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            :disabled="!state?.shapes.length"
                            :loading="exporting"
                            @click="exportImage"
                        >
                            <FileImage aria-hidden="true" />
                            PNG
                        </Button>
                    </div>
                    <!-- Hidden document picker, opened by the Open JSON button -->
                    <Input
                        id="canvas-document"
                        ref="fileInput"
                        type="file"
                        accept="application/json,.json"
                        :disabled="importing"
                        class="hidden"
                        aria-label="Open a canvas JSON document"
                        @change="openDocument"
                    />
                </div>

                <div
                    class="flex flex-wrap items-center justify-between gap-3 p-3"
                >
                    <div
                        class="flex flex-wrap gap-1"
                        role="group"
                        aria-label="Drawing tools"
                    >
                        <!-- Choose a canvas tool -->
                        <Tooltip v-for="tool in tools" :key="tool.id">
                            <TooltipTrigger as-child>
                                <Button
                                    type="button"
                                    :variant="
                                        state?.tool === tool.id
                                            ? 'secondary'
                                            : 'ghost'
                                    "
                                    size="icon-sm"
                                    :disabled="!state"
                                    :aria-label="tool.label"
                                    :aria-pressed="state?.tool === tool.id"
                                    @click="
                                        run((canvas) => canvas.setTool(tool.id))
                                    "
                                >
                                    <component
                                        :is="tool.icon"
                                        class="size-4"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </TooltipTrigger>

                            <TooltipContent
                                >{{ tool.label
                                }}{{
                                    tool.key ? ` (${tool.key})` : ''
                                }}</TooltipContent
                            >
                        </Tooltip>
                    </div>
                    <div
                        class="flex items-center gap-1"
                        role="group"
                        aria-label="History"
                    >
                        <!-- Undo the previous edit -->
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            :disabled="!state?.canUndo"
                            aria-label="Undo"
                            title="Undo (Ctrl/Cmd + Z)"
                            @click="run((canvas) => canvas.applyUndo())"
                        >
                            <Undo2 class="size-4" aria-hidden="true" />
                        </Button>
                        <!-- Redo the next edit -->
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            :disabled="!state?.canRedo"
                            aria-label="Redo"
                            title="Redo (Ctrl/Cmd + Shift + Z)"
                            @click="run((canvas) => canvas.applyRedo())"
                        >
                            <Redo2 class="size-4" aria-hidden="true" />
                        </Button>
                    </div>
                </div>

                <fieldset
                    class="flex flex-wrap items-end gap-3 border-t border-border px-3 py-3"
                    :disabled="!state"
                >
                    <legend class="sr-only">Drawing and selection style</legend>
                    <div class="space-y-2">
                        <Label for="canvas-stroke">Stroke</Label>
                        <!-- Stroke color applies to new and selected shapes -->
                        <Input
                            id="canvas-stroke"
                            type="color"
                            :model-value="strokeColor"
                            class="w-12 cursor-pointer p-1"
                            @change="
                                updateStyle({ stroke: inputValue($event) })
                            "
                        />
                    </div>
                    <div class="space-y-2">
                        <Label for="canvas-fill">Fill</Label>
                        <!-- Shape fill -->
                        <NativeSelect
                            id="canvas-fill"
                            :model-value="style?.fill"
                            @change="updateStyle({ fill: inputValue($event) })"
                        >
                            <NativeSelectOption
                                v-if="customFill"
                                :value="style?.fill"
                                >Custom</NativeSelectOption
                            >
                            <NativeSelectOption
                                v-for="fill in fills"
                                :key="fill.value"
                                :value="fill.value"
                                >{{ fill.label }}</NativeSelectOption
                            >
                        </NativeSelect>
                    </div>
                    <div class="space-y-2">
                        <Label for="canvas-width">Width</Label>
                        <!-- Stroke width -->
                        <NativeSelect
                            id="canvas-width"
                            :model-value="style?.strokeWidth"
                            @change="
                                updateStyle({
                                    strokeWidth: Number(inputValue($event)),
                                })
                            "
                        >
                            <NativeSelectOption
                                v-if="
                                    style &&
                                    ![0, 1, 2, 4, 8].includes(style.strokeWidth)
                                "
                                :value="style.strokeWidth"
                                >{{ style.strokeWidth }} px</NativeSelectOption
                            >
                            <NativeSelectOption
                                v-for="width in [0, 1, 2, 4, 8]"
                                :key="width"
                                :value="width"
                                >{{ width }} px</NativeSelectOption
                            >
                        </NativeSelect>
                    </div>
                    <div class="space-y-2">
                        <Label for="canvas-dash">Line</Label>
                        <!-- Stroke pattern -->
                        <NativeSelect
                            id="canvas-dash"
                            :model-value="style?.dash"
                            @change="
                                updateStyle({
                                    dash: inputValue(
                                        $event,
                                    ) as CanvasStyle['dash'],
                                })
                            "
                        >
                            <NativeSelectOption value="solid"
                                >Solid</NativeSelectOption
                            >
                            <NativeSelectOption value="dashed"
                                >Dashed</NativeSelectOption
                            >
                            <NativeSelectOption value="dotted"
                                >Dotted</NativeSelectOption
                            >
                        </NativeSelect>
                    </div>
                    <div class="space-y-2">
                        <Label for="canvas-font-size">Text size</Label>
                        <!-- Text size -->
                        <Input
                            id="canvas-font-size"
                            v-model="fontSize"
                            type="number"
                            min="8"
                            max="144"
                            step="1"
                            class="w-20"
                            @change="updateFontSize"
                        />
                    </div>
                    <!-- Toggle bold text -->
                    <Button
                        type="button"
                        variant="outline"
                        size="default"
                        :aria-pressed="style?.fontWeight === 'bold'"
                        class="font-bold"
                        @click="
                            updateStyle({
                                fontWeight:
                                    style?.fontWeight === 'bold'
                                        ? 'normal'
                                        : 'bold',
                            })
                        "
                    >
                        Bold
                    </Button>
                </fieldset>

                <div
                    class="relative h-[min(65svh,640px)] min-h-96 overflow-hidden border-y border-border bg-white"
                >
                    <canvas
                        ref="surface"
                        tabindex="0"
                        class="absolute inset-0 block size-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset"
                        aria-label="Drawing canvas. Choose a tool to draw. Use Select to move, resize, or rotate shapes."
                        aria-describedby="canvas-hints"
                    >
                        Your browser needs Canvas 2D support to use this demo.
                    </canvas>
                </div>

                <div
                    class="flex flex-wrap items-center justify-between gap-3 px-3 py-2"
                >
                    <p class="text-xs text-foreground-muted">
                        <span class="font-medium text-foreground">{{
                            activeTool
                        }}</span>
                        <span class="mx-2" aria-hidden="true">·</span>
                        {{ state?.shapes.length ?? 0 }}
                        {{ state?.shapes.length === 1 ? 'shape' : 'shapes' }}
                        <span v-if="hasSelection">
                            · {{ selectedShapes.length }} selected</span
                        >
                    </p>
                    <div
                        class="flex items-center gap-1"
                        role="group"
                        aria-label="Canvas zoom"
                    >
                        <!-- Zoom out -->
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            :disabled="!state"
                            aria-label="Zoom out"
                            @click="run((canvas) => canvas.zoomOut())"
                        >
                            <Minus aria-hidden="true" />
                        </Button>
                        <!-- Return to actual size -->
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            :disabled="!state"
                            class="min-w-16 font-mono tabular-nums"
                            aria-label="Reset zoom to 100 percent"
                            @click="run((canvas) => canvas.setZoom(1))"
                        >
                            {{ zoom }}%
                        </Button>
                        <!-- Zoom in -->
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            :disabled="!state"
                            aria-label="Zoom in"
                            @click="run((canvas) => canvas.zoomIn())"
                        >
                            <Plus aria-hidden="true" />
                        </Button>
                        <!-- Fit all shapes into view -->
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            :disabled="!state?.shapes.length"
                            @click="run((canvas) => canvas.zoomToFit(36))"
                        >
                            <Scan aria-hidden="true" />
                            Fit
                        </Button>
                    </div>
                </div>
            </section>

            <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-4">
                    <div class="flex items-center gap-2">
                        <!-- Canvas grid -->
                        <Switch
                            id="canvas-grid"
                            :model-value="state?.grid ?? false"
                            :disabled="!state"
                            @update:model-value="engine?.setGrid($event)"
                        />
                        <Label for="canvas-grid">Grid</Label>
                    </div>
                    <div class="flex items-center gap-2">
                        <!-- Shape snapping -->
                        <Switch
                            id="canvas-snapping"
                            :model-value="state?.snapping ?? false"
                            :disabled="!state"
                            @update:model-value="engine?.setSnapping($event)"
                        />
                        <Label for="canvas-snapping">Snapping</Label>
                    </div>
                </div>
                <!-- Clearing is recorded in undo history -->
                <Button
                    v-if="state?.shapes.length"
                    type="button"
                    variant="ghost"
                    size="sm"
                    @click="run((canvas) => canvas.clear())"
                >
                    <Trash2 aria-hidden="true" />
                    Clear board
                </Button>
                <!-- Restore the example on an empty board -->
                <Button
                    v-else
                    type="button"
                    variant="outline"
                    size="sm"
                    :disabled="!state"
                    @click="run(addExample)"
                >
                    <Plus aria-hidden="true" />
                    Add example
                </Button>
            </div>

            <div
                v-if="hasSelection"
                class="mt-4 rounded-lg border border-border bg-surface p-3"
            >
                <p class="mb-3 text-xs text-foreground-muted">
                    Style controls apply to all selected shapes. Drag a handle
                    to resize or rotate.
                </p>
                <div
                    class="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Selection actions"
                >
                    <!-- Duplicate the selection -->
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        @click="run((canvas) => canvas.addSelectionCopies())"
                    >
                        <Copy aria-hidden="true" />
                        Duplicate
                    </Button>
                    <!-- Group selected shapes -->
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        :disabled="selectedShapes.length < 2"
                        @click="run((canvas) => canvas.setSelectionGroup())"
                    >
                        <Group aria-hidden="true" />
                        Group
                    </Button>
                    <!-- Ungroup selected shapes -->
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        :disabled="!hasGroup"
                        @click="run((canvas) => canvas.clearSelectionGroup())"
                    >
                        <Ungroup aria-hidden="true" />
                        Ungroup
                    </Button>
                    <!-- Move selection to the front -->
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        @click="
                            run((canvas) => canvas.setSelectionOrder('front'))
                        "
                    >
                        <BringToFront aria-hidden="true" />
                        Front
                    </Button>
                    <!-- Move selection to the back -->
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        @click="
                            run((canvas) => canvas.setSelectionOrder('back'))
                        "
                    >
                        <SendToBack aria-hidden="true" />
                        Back
                    </Button>
                    <!-- Delete selected shapes -->
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        @click="run((canvas) => canvas.removeSelection())"
                    >
                        <Trash2 aria-hidden="true" />
                        Delete
                    </Button>
                </div>
            </div>
        </TooltipProvider>

        <p
            v-if="error"
            role="alert"
            class="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm"
        >
            {{ error }}
        </p>
        <p role="status" class="mt-4 text-xs text-foreground-muted">
            {{ status }}
        </p>
        <p
            id="canvas-hints"
            class="mt-2 text-xs leading-6 text-foreground-muted"
        >
            Double-click text to edit. Shift-click to select more shapes. Hold
            Space and drag to pan. Ctrl/Cmd + scroll or pinch to zoom. Click the
            canvas to use keyboard shortcuts.
        </p>

        <details class="mt-6 border-t border-border py-4">
            <summary class="cursor-pointer text-sm font-medium">
                Keyboard shortcuts
            </summary>
            <dl class="mt-4 grid gap-x-8 gap-y-3 text-xs sm:grid-cols-2">
                <div
                    v-for="shortcut in shortcuts"
                    :key="shortcut.key"
                    class="space-y-1"
                >
                    <dt class="font-mono text-foreground">
                        {{ shortcut.key }}
                    </dt>
                    <dd class="text-foreground-muted">
                        {{ shortcut.description }}
                    </dd>
                </div>
            </dl>
        </details>
    </div>
</template>
