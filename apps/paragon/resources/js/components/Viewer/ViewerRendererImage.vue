<script setup lang="ts">
import { RotateCcw } from "@lucide/vue";
import { computed, onBeforeUnmount, ref, shallowRef, triggerRef, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Spinner } from "workspace-packages/ui/spinner";
import { createImage, type ImageEngine } from "workspace-packages/ui-engines/image";

const props = withDefaults(defineProps<{
    name: string;
    source: string;
    thumbnailUrl?: string | null;
    interactive?: boolean;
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
    <div
        ref="viewport"
        data-slot="viewer-renderer-image"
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
            <Button type="button" variant="secondary" size="sm" @click.exact="retryImage()">
                <RotateCcw aria-hidden="true" />
                <span>Retry</span>
            </Button>
        </div>
    </div>
</template>

<style></style>
