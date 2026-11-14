<script setup lang="ts">
import {RotateCcw} from '@lucide/vue';
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef, watch} from 'vue';
import {createImage} from 'workspace-packages/ui-engines/image';
import type {ImageEngine, ImageFitMode} from 'workspace-packages/ui-engines/image';
import type {AudioConfig} from 'workspace-packages/ui-engines/audio';
import type {VideoConfig} from 'workspace-packages/ui-engines/video';
import {Button} from 'workspace-packages/ui/button';
import {MusicPlayer} from 'workspace-packages/ui/music-player';
import {Spinner} from 'workspace-packages/ui/spinner';
import {VideoPlayer} from 'workspace-packages/ui/video-player';
import type {MediaPreviewFile} from '@/components/Preview/types';
import {mediaIcons} from '@/lib/media';

const props = withDefaults(defineProps<{
  file: MediaPreviewFile;
  source: string;
  playerId: string;
  interactive?: boolean;
  autoplay?: boolean;
}>(), {
  interactive: true,
  autoplay: undefined,
});

// region --- Events -----------------------------------------------------------------------------------------------------------------------
const emit = defineEmits<{
  backgroundClick: [];
}>();

// endregion

// region --- Media Sources ----------------------------------------------------------------------------------------------------------------
const mediaSources = computed(function () {
  return [{src: props.source}];
});

const videoConfig = computed<Partial<VideoConfig>>(function () {
  return {
    persistSettings: {enabled: true},
    playback: {autoplay: {enabled: props.autoplay ?? true}},
    shortcuts: {enabled: props.interactive},
  };
});

const audioConfig = computed<Partial<AudioConfig>>(function () {
  return {
    audioId: props.playerId,
    playback: {autoplay: {enabled: props.autoplay ?? true}},
    persistSettings: {enabled: true},
    shortcuts: {enabled: props.interactive},
  };
});

// endregion

// region --- Image ------------------------------------------------------------------------------------------------------------------------
const imageViewport = ref<HTMLElement | null>(null);
const imageElement = ref<HTMLImageElement | null>(null);
const thumbnailAspectRatio = ref<number | null>(null);
const imageEngine = shallowRef<ImageEngine | null>(null);
const imageState = computed(function () {
  return imageEngine.value?.getState();
});
let imageBackgroundPointer: {id: number; x: number; y: number} | null = null;

function handleThumbnailLoad(event: Event): void {
  if (event.currentTarget instanceof HTMLImageElement && event.currentTarget.naturalHeight > 0) {
    thumbnailAspectRatio.value = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight;
  }
}

watch(function () {
  return props.file.thumbnailUrl;
}, function () {
  thumbnailAspectRatio.value = null;
});

function unmountImage(): void {
  imageEngine.value?.destroy();
  imageEngine.value = null;
  imageBackgroundPointer = null;
}

function mountImage(): void {
  if (!imageElement.value || !imageViewport.value || props.file.type !== 'image') {
    return;
  }

  unmountImage();
  imageEngine.value = createImage({
    element: imageElement.value,
    config: {
      src: props.source,
      viewport: {
        element: imageViewport.value,
        zoom: {
          wheel: {
            enabled: props.interactive,
          },
          pinch: {
            enabled: props.interactive,
          },
          doubleClick: {
            enabled: props.interactive,
          },
        },
        pan: {
          dragPan: {
            enabled: props.interactive,
          },
        },
      },
      shortcuts: {
        enabled: props.interactive,
      },
      events: {
        onChange: function () {
          triggerRef(imageEngine);
        },
      },
    },
  });
}

onMounted(mountImage);
watch([imageViewport, imageElement, function () {
  return props.source;
}, function () {
  return props.interactive;
}], function () {
  unmountImage();
  mountImage();
}, {flush: 'post'});
onBeforeUnmount(unmountImage);

function setImageFit(mode: ImageFitMode): void {
  if (imageEngine.value) {
    imageEngine.value.config.viewport.fit = mode;
  }
}

// Pointer capture can retarget image clicks to the viewport after a pan.
function handleImagePointerDown(event: PointerEvent): void {
  imageBackgroundPointer = event.isPrimary && event.button === 0 && event.target === event.currentTarget
    ? {id: event.pointerId, x: event.clientX, y: event.clientY}
    : null;
}

function handleImagePointerMove(event: PointerEvent): void {
  if (imageBackgroundPointer?.id === event.pointerId && Math.hypot(event.clientX - imageBackgroundPointer.x, event.clientY - imageBackgroundPointer.y) > 8) {
    imageBackgroundPointer = null;
  }
}

function handleImageClick(event: MouseEvent): void {
  const pointer = imageBackgroundPointer;
  const viewport = imageViewport.value;
  imageBackgroundPointer = null;

  if (!pointer || !viewport || event.defaultPrevented) return;

  if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8 || viewport.ownerDocument.elementFromPoint(event.clientX, event.clientY) !== viewport) {
    return;
  }

  emit('backgroundClick');
}

defineExpose({imageEngine: imageEngine, imageState: imageState, setImageFit: setImageFit});

// endregion
</script>

<template>
  <div class="relative flex size-full min-h-0 min-w-0 items-center justify-center" @click.self="emit('backgroundClick')">

    <!-- Image viewport -->
    <div
      v-if="file.type === 'image'"
      ref="imageViewport"
      :tabindex="interactive ? 0 : undefined"
      :class="[
      'absolute inset-0 overflow-hidden rounded-[inherit] outline-none [container-type:size] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
      {'touch-none': interactive},
      ]"
      @pointerdown.capture="handleImagePointerDown"
      @pointermove.capture="handleImagePointerMove"
      @pointercancel.capture="imageBackgroundPointer = null"
      @click="handleImageClick">
      <img
        v-if="file.thumbnailUrl && !imageState?.loaded"
        :src="file.thumbnailUrl"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute top-1/2 left-1/2 max-h-full max-w-full -translate-x-1/2 -translate-y-1/2 rounded-lg"
        :style="thumbnailAspectRatio ? {width: `min(100cqw, ${thumbnailAspectRatio * 100}cqh)`} : {visibility: 'hidden'}"
        @load="handleThumbnailLoad"/>
      <img
        ref="imageElement"
        :alt="file.name"
        draggable="false"
        class="absolute top-1/2 left-1/2 max-w-none rounded-lg select-none"
        :class="{'opacity-0': !imageState?.loaded}"
      :style="{transform: `translate(-50%, -50%) ${imageState?.transform ?? ''}`, transformOrigin: 'center center'}"/>

      <!-- Image loading -->
      <div v-if="imageState?.loading" role="status" :class="file.thumbnailUrl ? 'sr-only' : 'pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60'">

        <!-- Loading -->
        <Spinner v-if="!file.thumbnailUrl" class="size-8"/>
          <span class="sr-only">Loading image</span>
      </div>

      <!-- Image error -->
      <div v-if="imageState?.error" role="alert" class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 p-4 text-center" @pointerdown.stop>
          <p>{{ imageState.error }}</p>

        <!-- Retry -->
        <Button type="button" variant="secondary" size="sm" @click="imageEngine?.retry()">
          <RotateCcw/>
          Retry
        </Button>
      </div>
    </div>

    <!-- Video player -->
    <VideoPlayer
      v-else-if="file.type === 'video'"
      :key="file.uid"
      :player-id="playerId"
      :config="videoConfig"
      :sources="mediaSources"
      :poster="file.thumbnailUrl ?? undefined"
    class="aspect-auto h-full max-h-full [&_video]:object-contain"/>

    <!-- Audio player -->
    <div v-else-if="file.type === 'audio'" :class="[
      'max-w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm',
      {'sm:p-6': interactive},
      ]" @keydown.left.stop @keydown.right.stop>

      <!-- Audio preview -->
      <MusicPlayer
        :key="file.uid"
        :size="interactive ? 'square' : 'compact'"
        :title="file.name"
        :config="audioConfig"
        :sources="mediaSources"
        :artwork="file.thumbnailUrl ? [{src: file.thumbnailUrl, type: 'image/webp'}] : []" />
    </div>

    <!-- File thumbnail -->
    <img v-else-if="file.thumbnailUrl" :src="file.thumbnailUrl" :alt="file.name" class="max-h-full max-w-full object-contain"/>

    <!-- Unsupported file -->
    <component :is="mediaIcons[file.type ?? 'file']" v-else class="size-16 text-foreground-muted"/>
  </div>
</template>
