<script setup lang="ts">
import { createCanvas } from 'workspace-packages/ui-engines/canvas';
import type { CanvasEngine, CanvasState } from 'workspace-packages/ui-engines/canvas';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';

const props = defineProps<{
    engine: CanvasEngine | null;
    state: CanvasState | null;
}>();

// region --- Overview ---------------------------------------------------------------------------------------------------------------------
const mapElement = ref<HTMLElement | null>(null);
const overviewElement = ref<HTMLCanvasElement | null>(null);
const overviewEngine = shallowRef<CanvasEngine | null>(null);
const overviewState = shallowRef<CanvasState | null>(null);
const overviewPadding = 36;
let resizeObserver: ResizeObserver | null = null;
let fitFrame: number | null = null;
let navigatingPointer: number | null = null;
let navigationOffset = { x: 0, y: 0 };

const viewportStyle = computed(function () {
    const main = props.state;
    const overview = overviewState.value;
    if (!main?.documentBounds || !overview) return null;

    const mainZoom = main.camera.zoom;
    const overviewZoom = overview.camera.zoom;

    return {
        left: `${(-main.camera.x / mainZoom) * overviewZoom + overview.camera.x}px`,
        top: `${(-main.camera.y / mainZoom) * overviewZoom + overview.camera.y}px`,
        width: `${(main.viewport.width / mainZoom) * overviewZoom}px`,
        height: `${(main.viewport.height / mainZoom) * overviewZoom}px`,
    };
});

function scheduleFit() {
    if (fitFrame !== null) cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(function () {
        fitFrame = null;
        overviewEngine.value?.zoomToFit(overviewPadding);
    });
}

function syncDocument() {
    const overview = overviewEngine.value;
    const state = props.state;
    if (!overview || !state) return;

    const size = overview.getState().viewport;
    const bounds = state.documentBounds;
    const zoom = bounds ? Math.max(0.001, Math.min(1000, Math.max(1, size.width - overviewPadding * 2) / Math.max(1, bounds.width), Math.max(1, size.height - overviewPadding * 2) / Math.max(1, bounds.height))) : 1;
    const minimumStrokeWidth = Math.min(1000, 1 / zoom);

    overview.config.document = {
        version: 1,
        background: 'transparent',
        shapes: state.shapes.map(function (shape) {
            return shape.style.strokeWidth > 0 && ['rectangle', 'ellipse', 'diamond', 'triangle', 'polygon'].includes(shape.type)
                ? {
                      ...shape,
                      style: {
                          ...shape.style,
                          strokeWidth: Math.max(shape.style.strokeWidth, minimumStrokeWidth),
                      },
                  }
                : shape;
        }),
        groups: state.groups,
    };
    scheduleFit();
}

function navigate(event: PointerEvent) {
    const main = props.state;
    const element = mapElement.value;
    const overview = overviewEngine.value;

    if (!main?.documentBounds || !main.config.viewport.pan.enabled || !main.config.viewport.pan.dragPan.enabled || !props.engine || !element || !overview) {
        return;
    }

    const bounds = element.getBoundingClientRect();
    const point = overview.getCanvasPointFromViewport(event.clientX - bounds.left, event.clientY - bounds.top);
    const engine = props.engine;
    engine.config.viewport.camera = {
        x: main.viewport.width / 2 - (point.x - navigationOffset.x) * main.camera.zoom,
        y: main.viewport.height / 2 - (point.y - navigationOffset.y) * main.camera.zoom,
    };
}

function startNavigation(event: PointerEvent) {
    const main = props.state;
    const map = mapElement.value;
    const overview = overviewEngine.value;
    const preview = overviewState.value;

    if (event.button !== 0 || !main?.documentBounds || !main.config.viewport.pan.enabled || !main.config.viewport.pan.dragPan.enabled || !map || !overview || !preview) {
        return;
    }

    event.preventDefault();
    const bounds = map.getBoundingClientRect();
    const point = overview.getCanvasPointFromViewport(event.clientX - bounds.left, event.clientY - bounds.top);
    const left = -main.camera.x / main.camera.zoom;
    const top = -main.camera.y / main.camera.zoom;
    const width = main.viewport.width / main.camera.zoom;
    const height = main.viewport.height / main.camera.zoom;
    const insideViewport = point.x >= left && point.x <= left + width && point.y >= top && point.y <= top + height;
    navigationOffset = insideViewport ? { x: point.x - (left + width / 2), y: point.y - (top + height / 2) } : { x: 0, y: 0 };
    navigatingPointer = event.pointerId;
    map.setPointerCapture(event.pointerId);
    navigate(event);
}

function moveNavigation(event: PointerEvent) {
    if (event.pointerId === navigatingPointer) navigate(event);
}

function stopNavigation(event: PointerEvent) {
    if (event.pointerId !== navigatingPointer) return;
    navigatingPointer = null;

    if (mapElement.value?.hasPointerCapture(event.pointerId)) {
        mapElement.value.releasePointerCapture(event.pointerId);
    }
}

function moveViewport(event: KeyboardEvent) {
    const main = props.state;

    if (!main?.documentBounds || !main.config.viewport.pan.enabled || !main.config.shortcuts.enabled || !props.engine) {
        return;
    }

    const x = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const y = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!x && !y) return;
    event.preventDefault();
    const engine = props.engine;
    engine.config.viewport.camera = {
        x: main.camera.x - (x * main.viewport.width) / 4,
        y: main.camera.y - (y * main.viewport.height) / 4,
    };
}

onMounted(function () {
    if (!overviewElement.value) {
        return;
    }

    overviewEngine.value = createCanvas({
        element: overviewElement.value,
        config: {
            readOnly: true,
            document: {
                version: 1,
                background: 'transparent',
                shapes: [],
                groups: [],
            },
            viewport: {
                wheel: {mode: 'none'},
                zoom: {enabled: false, min: 0.001, max: 1000, pinch: {enabled: false}},
                pan: {enabled: false, dragPan: {enabled: false}},
            },
            tools: {activeTool: null},
            grid: {enabled: false},
            shortcuts: {enabled: false},
            history: {enabled: false},
            events: {
                onChange(state) {
                    overviewState.value = state;
                },
            },
        },
    });
    overviewState.value = overviewEngine.value.getState();

    if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(syncDocument);
        resizeObserver.observe(overviewElement.value);
    }

    syncDocument();
});

watch(
    [function () {
 return props.state?.shapes; 
}, function () {
 return props.state?.groups; 
}],
    syncDocument,
    { flush: 'post' },
);

watch(
    function () {
        return props.engine;
    },
    function (engine) {
        if (engine && overviewEngine.value) {
            syncDocument();
        }
    },
);

onBeforeUnmount(function () {
    if (fitFrame !== null) cancelAnimationFrame(fitFrame);
    resizeObserver?.disconnect();
    overviewEngine.value?.destroy();
    overviewEngine.value = null;
});

// endregion
</script>

<template>
    <div class="aspect-[9/16] w-full overflow-hidden rounded-lg border border-border bg-popover">
        <div
            ref="mapElement"
            role="application"
            tabindex="0"
            :class="[
                'relative h-full w-full touch-none overflow-hidden',
                { 'cursor-crosshair': state?.documentBounds && state.config.viewport.pan.enabled && state.config.viewport.pan.dragPan.enabled },
            ]"
            @pointerdown="startNavigation"
            @pointermove="moveNavigation"
            @pointerup="stopNavigation"
            @pointercancel="stopNavigation"
            @keydown="moveViewport">
            <canvas ref="overviewElement" tabindex="-1" class="pointer-events-none absolute inset-0 block size-full" />
            <div v-if="viewportStyle" class="pointer-events-none absolute border border-primary bg-primary/10" :style="viewportStyle" />
            <div v-if="!state?.documentBounds" class="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-foreground-muted">Nothing drawn yet</div>
        </div>
    </div>
</template>
