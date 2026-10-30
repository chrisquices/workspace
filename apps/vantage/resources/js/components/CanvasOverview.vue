<script setup lang="ts">
import { GripHorizontal } from '@lucide/vue';
import { createCanvas } from 'workspace-packages/ui-engines/canvas';
import type { CanvasEngine, CanvasState } from 'workspace-packages/ui-engines/canvas';
import { createDraggable } from 'workspace-packages/ui-engines/draggable';
import type { DraggableEngine, DraggableState } from 'workspace-packages/ui-engines/draggable';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';

const props = defineProps<{
    engine: CanvasEngine | null;
    state: CanvasState | null;
}>();

// region --- Overview ---------------------------------------------------------------------------------------------------------------------
const windowElement = ref<HTMLElement | null>(null);
const handleElement = ref<HTMLElement | null>(null);
const mapElement = ref<HTMLElement | null>(null);
const overviewElement = ref<HTMLCanvasElement | null>(null);
const overviewEngine = shallowRef<CanvasEngine | null>(null);
const overviewState = shallowRef<CanvasState | null>(null);
const draggableEngine = shallowRef<DraggableEngine | null>(null);
const draggableState = shallowRef<DraggableState | null>(null);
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
        overviewEngine.value?.zoomToFit(12);
    });
}

function syncDocument() {
    const overview = overviewEngine.value;
    const state = props.state;
    if (!overview || !state) return;

    const size = overview.getState().viewport;
    const bounds = state.documentBounds;
    const zoom = bounds
        ? Math.max(
              0.001,
              Math.min(
                  1000,
                  Math.max(1, size.width - 24) / Math.max(1, bounds.width),
                  Math.max(1, size.height - 24) / Math.max(1, bounds.height),
              ),
          )
        : 1;
    const minimumStrokeWidth = Math.min(1000, 1 / zoom);

    overview.config.document = {
        version: 1,
        background: 'transparent',
        shapes: state.shapes.map(function (shape) {
            return shape.style.strokeWidth > 0 &&
                [
                    'rectangle',
                    'ellipse',
                    'diamond',
                    'triangle',
                    'polygon',
                ].includes(shape.type)
                ? {
                      ...shape,
                      style: {
                          ...shape.style,
                          strokeWidth: Math.max(
                              shape.style.strokeWidth,
                              minimumStrokeWidth,
                          ),
                      },
                  }
                : shape;
        }),
    };
    scheduleFit();
}

function navigate(event: PointerEvent) {
    const main = props.state;
    const element = mapElement.value;
    const overview = overviewEngine.value;

    if (!main?.documentBounds || !props.engine || !element || !overview) {
        return;
    }

    const bounds = element.getBoundingClientRect();
    const point = overview.getCanvasPointFromViewport(
        event.clientX - bounds.left,
        event.clientY - bounds.top,
    );
    const engine = props.engine;
    engine.config.camera = {
        x:
            main.viewport.width / 2 -
            (point.x - navigationOffset.x) * main.camera.zoom,
        y:
            main.viewport.height / 2 -
            (point.y - navigationOffset.y) * main.camera.zoom,
    };
}

function startNavigation(event: PointerEvent) {
    const main = props.state;
    const map = mapElement.value;
    const overview = overviewEngine.value;
    const preview = overviewState.value;

    if (
        event.button !== 0 ||
        !main?.documentBounds ||
        !map ||
        !overview ||
        !preview
    ) {
        return;
    }

    event.preventDefault();
    const bounds = map.getBoundingClientRect();
    const point = overview.getCanvasPointFromViewport(
        event.clientX - bounds.left,
        event.clientY - bounds.top,
    );
    const left = -main.camera.x / main.camera.zoom;
    const top = -main.camera.y / main.camera.zoom;
    const width = main.viewport.width / main.camera.zoom;
    const height = main.viewport.height / main.camera.zoom;
    const insideViewport =
        point.x >= left &&
        point.x <= left + width &&
        point.y >= top &&
        point.y <= top + height;
    navigationOffset = insideViewport
        ? { x: point.x - (left + width / 2), y: point.y - (top + height / 2) }
        : { x: 0, y: 0 };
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

function moveWindow(event: KeyboardEvent) {
    const current = draggableState.value;
    if (!current || !draggableEngine.value) return;
    const distance = event.shiftKey ? 48 : 12;
    const x =
        event.key === 'ArrowLeft'
            ? -distance
            : event.key === 'ArrowRight'
              ? distance
              : 0;
    const y =
        event.key === 'ArrowUp'
            ? -distance
            : event.key === 'ArrowDown'
              ? distance
              : 0;
    if (!x && !y) return;
    event.preventDefault();
    draggableEngine.value.config.position = {
        x: current.x + x,
        y: current.y + y,
    };
}

function moveViewport(event: KeyboardEvent) {
    const main = props.state;
    if (!main?.documentBounds || !props.engine) return;
    const x =
        event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const y = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!x && !y) return;
    event.preventDefault();
    const engine = props.engine;
    engine.config.camera = {
        x: main.camera.x - (x * main.viewport.width) / 4,
        y: main.camera.y - (y * main.viewport.height) / 4,
    };
}

onMounted(function () {
    if (
        !windowElement.value ||
        !handleElement.value ||
        !overviewElement.value
    ) {
        return;
    }

    draggableEngine.value = createDraggable({
        element: windowElement.value,
        config: {
            handle: handleElement.value,
            bounds: 'parent',
            onChange(state) {
                draggableState.value = state;
            },
        },
    });
    draggableState.value = draggableEngine.value.getState();

    overviewEngine.value = createCanvas({
        element: overviewElement.value,
        config: {
            readOnly: true,
            backgroundColor: 'transparent',
            minZoom: 0.001,
            maxZoom: 1000,
            wheelZoomEnabled: false,
            dragPanEnabled: false,
            pinchZoomEnabled: false,
            keyboardShortcutsEnabled: false,
            gridEnabled: false,
            shapeDefinitions: props.engine?.config.shapeDefinitions ?? [],
            onChange(state) {
                overviewState.value = state;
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
    function () {
        return props.state?.shapes;
    },
    syncDocument,
    { flush: 'post' },
);

watch(
    function () {
        return props.engine;
    },
    function (engine) {
        if (engine && overviewEngine.value) {
            overviewEngine.value.config.shapeDefinitions =
                engine.config.shapeDefinitions;
            syncDocument();
        }
    },
);

onBeforeUnmount(function () {
    if (fitFrame !== null) cancelAnimationFrame(fitFrame);
    resizeObserver?.disconnect();
    overviewEngine.value?.destroy();
    overviewEngine.value = null;
    draggableEngine.value?.destroy();
    draggableEngine.value = null;
});

// endregion
</script>

<template>
    <div
        ref="windowElement"
        class="absolute right-4 bottom-4 z-20 flex h-44 w-60 flex-col overflow-hidden rounded-xl border border-border bg-popover shadow-popover"
        :style="{ transform: draggableState?.transform }">
        <div
            ref="handleElement"
            role="group"
            tabindex="0"
            class="flex h-9 shrink-0 cursor-grab touch-none items-center justify-between border-b border-border px-3 text-xs font-medium select-none active:cursor-grabbing"
            @keydown="moveWindow">
            <span>Overview</span>
            <GripHorizontal class="size-4 text-foreground-muted" />
        </div>
        <div
            ref="mapElement"
            role="application"
            tabindex="0"
            :class="[
                'relative min-h-0 flex-1 touch-none overflow-hidden',
                { 'cursor-crosshair': state?.documentBounds },
            ]"
            @pointerdown="startNavigation"
            @pointermove="moveNavigation"
            @pointerup="stopNavigation"
            @pointercancel="stopNavigation"
            @keydown="moveViewport">
            <canvas
                ref="overviewElement"
                tabindex="-1"
                class="pointer-events-none absolute inset-0 block size-full" />
            <div
                v-if="viewportStyle"
                class="pointer-events-none absolute border border-primary bg-primary/10"
                :style="viewportStyle" />
            <div
                v-if="!state?.documentBounds"
                class="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-foreground-muted">
                Nothing drawn yet
            </div>
        </div>
    </div>
</template>
