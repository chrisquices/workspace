<script setup lang="ts">
import { Expand, FlipHorizontal, FlipVertical, Maximize, Minimize, Minus, Plus, RotateCcw, RotateCw, Scaling, Undo2 } from "@lucide/vue";
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { ButtonGroup, ButtonGroupText } from "workspace-packages/ui/button-group";
import { Spinner } from "workspace-packages/ui/spinner";
import { createImage, type ImageEngine, type ImageState, type ImageFitMode } from "workspace-packages/ui-engines/image";

const props = defineProps<{
    name: string
    source: string
    thumbnailUrl?: string | null
    interactive: boolean
    beforeControlsTarget?: HTMLElement | null
    afterControlsTarget?: HTMLElement | null
}>();

const emit = defineEmits<{ backgroundClick: [] }>();

// region --- Image viewport -------------------------------------------------------------------------------------------
const viewport = ref<HTMLElement | null>(null);
const image = ref<HTMLImageElement | null>(null);
const imageViewport = reactive({
    engine: shallowRef<ImageEngine | null>(null),
    state: shallowRef<ImageState>(),
});

const state = computed(function () {
    return imageViewport.state;
});

watch(
    function () {
        return [viewport.value, image.value, props.source, props.interactive] as const;
    },
    function ([viewportElement, element, source, interactive], _, onCleanup) {
        if (!viewportElement || !element) return;

        const mountedEngine = createImage({
            element: element,
            config: {
                src: source,
                viewport: {
                    element: viewportElement,
                    zoom: {
                        wheel: {
                            enabled: interactive,
                        },
                        pinch: {
                            enabled: interactive,
                        },
                        doubleClick: {
                            enabled: interactive,
                        },
                    },
                    pan: {
                        dragPan: {
                            enabled: interactive,
                        },
                    },
                },
                shortcuts: {
                    enabled: interactive,
                },
                events: {
                    onChange: function (nextState) {
                        imageViewport.state = nextState;
                    },
                },
            },
        });

        imageViewport.engine = mountedEngine;
        imageViewport.state = mountedEngine.getState();

        onCleanup(function () {
            mountedEngine.destroy();

            imageViewport.engine = null;
            imageViewport.state = undefined;
        });
    },
    {
        flush: "post",
    },
);

const imageControls = reactive({
    retryImage(): void {
        imageViewport.engine?.retry();
    },

    setFit(mode: ImageFitMode): void {
        if (imageViewport.engine) {
            imageViewport.engine.config.viewport.fit = mode;
        }
    },
});

// endregion

// region --- Thumbnail placeholder ------------------------------------------------------------------------------------
const thumbnail = reactive({
    aspectRatio: null as number | null,

    handleThumbnailLoad(event: Event): void {
        if (event.currentTarget instanceof HTMLImageElement && event.currentTarget.naturalHeight > 0) {
            thumbnail.aspectRatio = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight;
        }
    },
});

watch(
    function () {
        return props.thumbnailUrl;
    },
    function () {
        thumbnail.aspectRatio = null;
    },
);

// endregion

// region --- Background click -----------------------------------------------------------------------------------------
const background = reactive({
    pointer: null as { id: number, x: number, y: number } | null,

    resetBackgroundPointer(): void {
        background.pointer = null;
    },

    handlePointerDown(event: PointerEvent): void {
        background.pointer = event.isPrimary && event.button === 0 && event.target === event.currentTarget
            ? {
                    id: event.pointerId,
                    x: event.clientX,
                    y: event.clientY,
                }
            : null;
    },

    handlePointerMove(event: PointerEvent): void {
        if (background.pointer?.id === event.pointerId && Math.hypot(event.clientX - background.pointer.x, event.clientY - background.pointer.y) > 8) {
            background.resetBackgroundPointer();
        }
    },

    handleBackgroundClick(event: MouseEvent): void {
        const pointer = background.pointer;
        const element = viewport.value;

        background.resetBackgroundPointer();

        if (!pointer || !element || event.defaultPrevented) {
            return;
        }

        // Pointer capture can retarget a click after a pan.
        if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) <= 8 && element.ownerDocument.elementFromPoint(event.clientX, event.clientY) === element) {
            emit("backgroundClick");
        }
    },
});

onBeforeUnmount(background.resetBackgroundPointer);
// endregion

</script>

<template>
    <div class="relative isolate size-full overflow-hidden" data-slot="file-viewer-renderer-image" @click.self="emit('backgroundClick')">
        <img
            v-if="state?.loaded"
            :src="props.source"
            alt=""
            decoding="async"
            class="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-35 blur-2xl"
            draggable="false"
            aria-hidden="true">

        <div
            ref="viewport"
            class="relative size-full overflow-hidden outline-none [container-type:size] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            :class="{'touch-none': props.interactive}"
            :tabindex="props.interactive ? 0 : undefined"
            @click.exact="background.handleBackgroundClick"
            @pointerdown.capture="background.handlePointerDown"
            @pointermove.capture="background.handlePointerMove"
            @pointercancel.capture="background.resetBackgroundPointer">
            <img
                v-if="props.thumbnailUrl && !state?.loaded"
                :src="props.thumbnailUrl"
                alt=""
                class="pointer-events-none absolute top-1/2 left-1/2 max-h-full max-w-full -translate-x-1/2 -translate-y-1/2"
                :style="thumbnail.aspectRatio ? {width: `min(100cqw, ${thumbnail.aspectRatio * 100}cqh)`} : {visibility: 'hidden'}"
                aria-hidden="true"
                @load="thumbnail.handleThumbnailLoad">

            <img
                ref="image"
                :alt="props.name"
                class="absolute top-1/2 left-1/2 max-w-none select-none"
                :class="{'opacity-0': !state?.loaded}"
                :style="{transform: `translate(-50%, -50%) ${state?.transform ?? ''}`, transformOrigin: 'center center'}"
                draggable="false">

            <div v-if="state?.loading" :class="props.thumbnailUrl ? 'sr-only' : 'pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60'" role="status">

                <!-- Loading indicator -->
                <Spinner v-if="!props.thumbnailUrl" />
                <span class="sr-only">Loading image</span>
            </div>

            <div v-if="state?.error" class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-muted p-4 text-center" role="alert" @pointerdown.stop>
                <p>{{ state.error }}</p>

                <!-- Retry Image -->
                <Tooltip>
                    <TooltipTrigger as-child>
                        <Button type="button" variant="secondary" size="sm" @click.exact="imageControls.retryImage()">
                            <RotateCcw aria-hidden="true" />
                            <span>Rotate Left</span>
                            <span>Retry</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent side="top">Retry Image</TooltipContent>
                </Tooltip>
            </div>
        </div>

        <Teleport v-if="imageViewport.engine && props.interactive && props.beforeControlsTarget" :to="props.beforeControlsTarget">
            <div class="flex max-w-full flex-wrap items-center justify-end-safe gap-1" data-slot="file-viewer-image-view-controls">

                <ButtonGroup aria-label="Image fit">

                    <!-- Fit Image -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.fitMode === 'contain' ? 'secondary' : 'ghost'" size="icon-sm" :disabled="!state?.loaded" aria-label="Fit image" :aria-pressed="state?.fitMode === 'contain'" @click.exact="imageControls.setFit('contain')">
                                <Minimize aria-hidden="true" />
                                <span class="sr-only">Fit Image</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Fit Image</TooltipContent>
                    </Tooltip>

                    <!-- Fill Viewport -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.fitMode === 'cover' ? 'secondary' : 'ghost'" size="icon-sm" :disabled="!state?.loaded" aria-label="Fill viewport" :aria-pressed="state?.fitMode === 'cover'" @click.exact="imageControls.setFit('cover')">
                                <Expand aria-hidden="true" />
                                <span class="sr-only">Fill Viewport</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Fill Viewport</TooltipContent>
                    </Tooltip>

                    <!-- Actual Size (1:1) -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.fitMode === 'actual' ? 'secondary' : 'ghost'" size="icon-sm" :disabled="!state?.loaded" aria-label="Actual size (1:1)" :aria-pressed="state?.fitMode === 'actual'" @click.exact="imageControls.setFit('actual')">
                                <Scaling aria-hidden="true" />
                                <span class="sr-only">Actual Size</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Actual Size (1:1)</TooltipContent>
                    </Tooltip>
                </ButtonGroup>

                <ButtonGroup aria-label="Image rotation">

                    <!-- Rotate Left -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" :disabled="!state?.loaded" aria-label="Rotate left" @click.exact="imageViewport.engine?.rotateCounterClockwise()">
                                <RotateCcw aria-hidden="true" />
                                <span class="sr-only">Rotate Left</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Rotate Left</TooltipContent>
                    </Tooltip>

                    <!-- Rotate Right -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" :disabled="!state?.loaded" aria-label="Rotate right" @click.exact="imageViewport.engine?.rotateClockwise()">
                                <RotateCw aria-hidden="true" />
                                <span class="sr-only">Rotate Right</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Rotate Right</TooltipContent>
                    </Tooltip>
                </ButtonGroup>

                <ButtonGroup aria-label="Image flip">

                    <!-- Flip Horizontally -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.flipX ? 'secondary' : 'ghost'" size="icon-sm" :disabled="!state?.loaded" aria-label="Flip horizontally" :aria-pressed="state?.flipX ?? false" @click.exact="imageViewport.engine?.toggleFlipHorizontal()">
                                <FlipHorizontal aria-hidden="true" />
                                <span class="sr-only">Flip Horizontally</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Flip Horizontally</TooltipContent>
                    </Tooltip>

                    <!-- Flip Vertically -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.flipY ? 'secondary' : 'ghost'" size="icon-sm" :disabled="!state?.loaded" aria-label="Flip vertically" :aria-pressed="state?.flipY ?? false" @click.exact="imageViewport.engine?.toggleFlipVertical()">
                                <FlipVertical aria-hidden="true" />
                                <span class="sr-only">Flip Vertically</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Flip Vertically</TooltipContent>
                    </Tooltip>
                </ButtonGroup>
            </div>
        </Teleport>

        <Teleport v-if="imageViewport.engine && props.interactive && props.afterControlsTarget" :to="props.afterControlsTarget">
            <div class="flex max-w-full flex-wrap items-center gap-1">

                <ButtonGroup aria-label="Image zoom">

                    <!-- Zoom Out -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" :disabled="!state?.loaded || !state.canZoomOut" aria-label="Zoom out" @click.exact="imageViewport.engine?.zoomOut()">
                                <Minus aria-hidden="true" />
                                <span class="sr-only">Zoom Out</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Zoom Out</TooltipContent>
                    </Tooltip>

                    <!-- Zoom percentage -->
                    <ButtonGroupText>{{ state?.loaded ? `${state.zoomPercent}%` : '—' }}</ButtonGroupText>

                    <!-- Zoom In -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" :disabled="!state?.loaded || !state.canZoomIn" aria-label="Zoom in" @click.exact="imageViewport.engine?.zoomIn()">
                                <Plus aria-hidden="true" />
                                <span class="sr-only">Zoom In</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Zoom In</TooltipContent>
                    </Tooltip>
                </ButtonGroup>

                <ButtonGroup data-slot="file-viewer-image-display-actions" aria-label="Image display">

                    <!-- Reset Image View -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" :disabled="!state?.loaded" aria-label="Reset image view" @click.exact="imageViewport.engine?.reset()">
                                <Undo2 aria-hidden="true" />
                                <span class="sr-only">Reset Image View</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">Reset Image View</TooltipContent>
                    </Tooltip>

                    <!-- Image fullscreen -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-sm" :disabled="!state?.fullscreenSupported" :aria-label="state?.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'" @click.exact="imageViewport.engine?.toggleFullscreen()">
                                <Minimize v-if="state?.isFullscreen" aria-hidden="true" />
                                <Maximize v-else aria-hidden="true" />
                                <span class="sr-only">Toggle Fullscreen</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top">{{ state?.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen' }}</TooltipContent>
                    </Tooltip>
                </ButtonGroup>
            </div>
        </Teleport>
    </div>
</template>

<style></style>
