<script setup lang="ts">
import { Expand, FlipHorizontal, FlipVertical, Maximize, Minimize, Minus, Plus, RotateCcw, RotateCw, Scaling, Undo2 } from "@lucide/vue";
import { computed, onBeforeUnmount, ref, shallowRef, triggerRef, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { ButtonGroup, ButtonGroupText } from "workspace-packages/ui/button-group";
import { Spinner } from "workspace-packages/ui/spinner";
import { createImage, type ImageEngine, type ImageFitMode } from "workspace-packages/ui-engines/image";

const props = withDefaults(defineProps<{
    name: string;
    source: string;
    thumbnailUrl?: string | null;
    interactive?: boolean;
    beforeControlsTarget?: HTMLElement | null;
    afterControlsTarget?: HTMLElement | null;
}>(), { interactive: true });
const emit = defineEmits<{ backgroundClick: [] }>();

// region --- Image viewport -------------------------------------------------------------------------------------------
const viewport = ref<HTMLElement | null>(null);
const image = ref<HTMLImageElement | null>(null);
const engine = shallowRef<ImageEngine | null>(null);
const state = computed(function () {
    return engine.value?.getState();
});

watch(function () {
    return [viewport.value, image.value, props.source, props.interactive] as const;
}, function ([imageViewport, element, source, interactive], _, onCleanup) {
    if (!imageViewport || !element) return;

    const mountedEngine = createImage({
        element,
        config: {
            src: source,
            viewport: {
                element: imageViewport,
                zoom: {
                    wheel: { enabled: interactive },
                    pinch: { enabled: interactive },
                    doubleClick: { enabled: interactive },
                },
                pan: { dragPan: { enabled: interactive } },
            },
            shortcuts: { enabled: interactive },
            events: {
                onChange: function () {
                    triggerRef(engine);
                },
            },
        },
    });

    engine.value = mountedEngine;
    onCleanup(function () {
        mountedEngine.destroy();
        engine.value = null;
    });
}, { flush: "post" });

function retryImage(): void {
    engine.value?.retry();
}

function setFit(mode: ImageFitMode): void {
    if (engine.value) engine.value.config.viewport.fit = mode;
}

// endregion

// region --- Thumbnail placeholder ------------------------------------------------------------------------------------
const thumbnailAspectRatio = ref<number | null>(null);

watch(function () {
    return props.thumbnailUrl;
}, function () {
    thumbnailAspectRatio.value = null;
});

function handleThumbnailLoad(event: Event): void {
    if (event.currentTarget instanceof HTMLImageElement && event.currentTarget.naturalHeight > 0) {
        thumbnailAspectRatio.value = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight;
    }
}

// endregion

// region --- Background click -----------------------------------------------------------------------------------------
let backgroundPointer: { id: number; x: number; y: number } | null = null;

function resetBackgroundPointer(): void {
    backgroundPointer = null;
}

function handlePointerDown(event: PointerEvent): void {
    backgroundPointer = event.isPrimary && event.button === 0 && event.target === event.currentTarget
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
}

function handlePointerMove(event: PointerEvent): void {
    if (backgroundPointer?.id === event.pointerId && Math.hypot(event.clientX - backgroundPointer.x, event.clientY - backgroundPointer.y) > 8) {
        resetBackgroundPointer();
    }
}

function handleBackgroundClick(event: MouseEvent): void {
    const pointer = backgroundPointer;
    const element = viewport.value;

    resetBackgroundPointer();

    if (!pointer || !element || event.defaultPrevented) return;

    // Pointer capture can retarget a click after a pan.
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) <= 8 && element.ownerDocument.elementFromPoint(event.clientX, event.clientY) === element) {
        emit("backgroundClick");
    }
}

onBeforeUnmount(resetBackgroundPointer);

// endregion

</script>

<template>
    <div data-slot="viewer-renderer-image" class="relative isolate size-full overflow-hidden py-3 sm:py-4" @click.self="emit('backgroundClick')">
        <img
            v-if="state?.loaded"
            :src="props.source"
            alt=""
            aria-hidden="true"
            decoding="async"
            draggable="false"
            class="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-35 blur-2xl">

        <div
            ref="viewport"
            class="relative size-full overflow-hidden outline-none [container-type:size] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            :class="{'touch-none': props.interactive}"
            :tabindex="props.interactive ? 0 : undefined"
            @pointerdown.capture="handlePointerDown"
            @pointermove.capture="handlePointerMove"
            @pointercancel.capture="resetBackgroundPointer"
            @click="handleBackgroundClick">
            <img
                v-if="props.thumbnailUrl && !state?.loaded"
                :src="props.thumbnailUrl"
                alt=""
                aria-hidden="true"
                class="pointer-events-none absolute top-1/2 left-1/2 max-h-full max-w-full -translate-x-1/2 -translate-y-1/2 rounded-lg"
                :style="thumbnailAspectRatio ? {width: `min(100cqw, ${thumbnailAspectRatio * 100}cqh)`} : {visibility: 'hidden'}"
                @load="handleThumbnailLoad">

            <img
                ref="image"
                :alt="props.name"
                draggable="false"
                class="absolute top-1/2 left-1/2 max-w-none rounded-lg select-none"
                :class="{'opacity-0': !state?.loaded}"
                :style="{transform: `translate(-50%, -50%) ${state?.transform ?? ''}`, transformOrigin: 'center center'}">

            <div v-if="state?.loading" role="status" :class="props.thumbnailUrl ? 'sr-only' : 'pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60'">
                <Spinner v-if="!props.thumbnailUrl" class="size-8" />
                <span class="sr-only">Loading image</span>
            </div>

            <div v-if="state?.error" role="alert" class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-muted p-4 text-center" @pointerdown.stop>
                <p>{{ state.error }}</p>

                <!-- Retry -->
                <Tooltip>
                    <TooltipTrigger as-child>
                        <Button type="button" variant="secondary" size="sm" @click.exact="retryImage()">
                            <RotateCcw aria-hidden="true" />
                            <span>Retry</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent side="top" class="z-60">Retry image</TooltipContent>
                </Tooltip>
            </div>
        </div>

        <Teleport v-if="engine && props.interactive && props.beforeControlsTarget" :to="props.beforeControlsTarget">
            <div data-slot="viewer-image-view-controls" class="flex max-w-full flex-wrap items-center justify-end gap-1">

                <ButtonGroup class="max-w-full" aria-label="Image fit">
                    <!-- Fit image -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.fitMode === 'contain' ? 'secondary' : 'ghost'" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Fit image" :aria-pressed="state?.fitMode === 'contain'" :disabled="!state?.loaded" @click.exact="setFit('contain')">
                                <Minimize aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Fit image</TooltipContent>
                    </Tooltip>

                    <!-- Fill viewport -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.fitMode === 'cover' ? 'secondary' : 'ghost'" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Fill viewport" :aria-pressed="state?.fitMode === 'cover'" :disabled="!state?.loaded" @click.exact="setFit('cover')">
                                <Expand aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Fill viewport</TooltipContent>
                    </Tooltip>

                    <!-- Actual size -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.fitMode === 'actual' ? 'secondary' : 'ghost'" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Actual size (1:1)" :aria-pressed="state?.fitMode === 'actual'" :disabled="!state?.loaded" @click.exact="setFit('actual')">
                                <Scaling aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Actual size (1:1)</TooltipContent>
                    </Tooltip>
                </ButtonGroup>

                <ButtonGroup class="max-w-full" aria-label="Image rotation">
                    <!-- Rotate left -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Rotate left" :disabled="!state?.loaded" @click.exact="engine?.rotateCounterClockwise()">
                                <RotateCcw aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Rotate left</TooltipContent>
                    </Tooltip>

                    <!-- Rotate right -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Rotate right" :disabled="!state?.loaded" @click.exact="engine?.rotateClockwise()">
                                <RotateCw aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Rotate right</TooltipContent>
                    </Tooltip>
                </ButtonGroup>

                <ButtonGroup class="max-w-full" aria-label="Image flip">
                    <!-- Flip horizontally -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.flipX ? 'secondary' : 'ghost'" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Flip horizontally" :aria-pressed="state?.flipX ?? false" :disabled="!state?.loaded" @click.exact="engine?.toggleFlipHorizontal()">
                                <FlipHorizontal aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Flip horizontally</TooltipContent>
                    </Tooltip>

                    <!-- Flip vertically -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" :variant="state?.flipY ? 'secondary' : 'ghost'" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Flip vertically" :aria-pressed="state?.flipY ?? false" :disabled="!state?.loaded" @click.exact="engine?.toggleFlipVertical()">
                                <FlipVertical aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Flip vertically</TooltipContent>
                    </Tooltip>
                </ButtonGroup>
            </div>
        </Teleport>

        <Teleport v-if="engine && props.interactive && props.afterControlsTarget" :to="props.afterControlsTarget">
            <div class="flex max-w-full flex-wrap items-center gap-1">

                <ButtonGroup class="max-w-full" aria-label="Image zoom">
                    <!-- Zoom out -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-xs" class="w-5 min-w-0 shrink sm:w-control-height-sm" aria-label="Zoom out" :disabled="!state?.loaded || !state.canZoomOut" @click.exact="engine?.zoomOut()">
                                <Minus aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Zoom out</TooltipContent>
                    </Tooltip>

                    <!-- Zoom percentage -->
                    <ButtonGroupText class="w-8 shrink-0 justify-center px-0 text-[0.625rem] tabular-nums sm:w-11 sm:text-xs">{{ state?.loaded ? `${state.zoomPercent}%` : '—' }}</ButtonGroupText>

                    <!-- Zoom in -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-xs" class="w-5 min-w-0 shrink sm:w-control-height-sm" aria-label="Zoom in" :disabled="!state?.loaded || !state.canZoomIn" @click.exact="engine?.zoomIn()">
                                <Plus aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Zoom in</TooltipContent>
                    </Tooltip>
                </ButtonGroup>

                <ButtonGroup data-slot="viewer-image-display-actions" class="max-w-full" aria-label="Image display">
                    <!-- Reset image view -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" aria-label="Reset image view" :disabled="!state?.loaded" @click.exact="engine?.reset()">
                                <Undo2 aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">Reset image view</TooltipContent>
                    </Tooltip>

                    <!-- Image fullscreen -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="icon-xs" class="w-6 min-w-0 shrink sm:w-control-height-sm" :aria-label="state?.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'" :disabled="!state?.fullscreenSupported" @click.exact="engine?.toggleFullscreen()">
                                <Minimize v-if="state?.isFullscreen" aria-hidden="true" />
                                <Maximize v-else aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent side="top" class="z-60">{{ state?.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen' }}</TooltipContent>
                    </Tooltip>
                </ButtonGroup>
            </div>
        </Teleport>
    </div>
</template>

<style></style>
