<script setup lang="ts">
import { Expand, File, FlipHorizontal, FlipVertical, Image, Maximize, Minimize, Minus, Music, Plus, RotateCcw, RotateCw, Scaling, Undo2, Video } from '@lucide/vue';
import {onMounted, onBeforeUnmount, computed, reactive, ref, shallowRef, toValue, triggerRef, watch} from 'vue';
import type { AudioConfig } from 'workspace-packages/ui-engines/audio';
import { createImage } from 'workspace-packages/ui-engines/image';
import type { ImageEngine } from 'workspace-packages/ui-engines/image';
import type { VideoConfig } from 'workspace-packages/ui-engines/video';
import { Button } from 'workspace-packages/ui/button';
import { ButtonGroup, ButtonGroupText } from 'workspace-packages/ui/button-group';
import { MusicPlayer } from 'workspace-packages/ui/music-player';
import { Spinner } from 'workspace-packages/ui/spinner';
import { VideoPlayer } from 'workspace-packages/ui/video-player';
import FileController from '@/actions/App/Http/Controllers/FileController';
import Preview from '@/components/Preview/Preview.vue';
import { providePreviewContext } from '@/components/Preview/utils';
import type { PreviewFile, PreviewSource } from '@/components/Preview/types';

// region --- Preview Provider -------------------------------------------------------------------------------------------------------------

defineSlots<{
  default?: () => unknown;
  media?: (props: { file: PreviewFile; index: number }) => unknown;
}>();

// region --- Preview ----------------------------------------------------------------------------------------------------------------------
const mediaIcons = { image: Image, video: Video, audio: Music, file: File };

const preview = reactive({
  isOpen: false,
  source: function (): readonly PreviewFile[] {
 return []; 
},
  currentUid: null as string | null,

  get files(): readonly PreviewFile[] {
    return this.source();
  },

  get index(): number {
    const currentUid = this.currentUid;

    return this.files.findIndex(function (file) {
 return file.uid === currentUid; 
});
  },

  set index(index: number) {
    const file = this.files[index];

    if (file) {
      this.currentUid = file.uid;
    }
  },

  open(source: PreviewSource, uid: string): void {
    if (!toValue(source).some(function (file) {
 return file.uid === uid; 
})) {
      return;
    }

    this.source = function () {
 return toValue(source); 
};
    this.currentUid = uid;
    this.isOpen = true;
  },

  close(): void {
    this.isOpen = false;
  },
});

const videoConfig: Partial<VideoConfig> = { persistSettingsEnabled: true };
const audioConfig = computed<Partial<AudioConfig>>(function () {
 return ({
  audioId: `preview-${preview.currentUid}`,
  autoplayEnabled: true,
  persistSettingsEnabled: true,
}); 
});

const mediaSources = computed(function () {
 return preview.currentUid
  ? [{ src: FileController.show(preview.currentUid).url }]
  : []; 
});

const imageViewport = ref<HTMLElement | null>(null);
const imageElement = ref<HTMLImageElement | null>(null);
const imageEngine = shallowRef<ImageEngine | null>(null);
const imageState = computed(function () {
 return imageEngine.value?.getState(); 
});
let imageBackgroundPointer: { id: number; x: number; y: number } | null = null;

// Keep the fitted image and toolbar until the closing dialog actually unmounts.
function mountImage(): void {
  if (!imageElement.value || !imageViewport.value || !preview.currentUid) {
    return;
  }

  imageEngine.value = createImage({
    element: imageElement.value,
    config: {
      viewport: imageViewport.value,
      src: FileController.show(preview.currentUid).url,
      onChange: function () {
 triggerRef(imageEngine); 
},
    },
  });
}

function unmountImage(): void {
  imageEngine.value?.destroy();
  imageEngine.value = null;
  imageBackgroundPointer = null;
}

onMounted(mountImage);
onBeforeUnmount(unmountImage);
watch([imageViewport, imageElement], function () {
  unmountImage();
  mountImage();
}, {flush: 'post'});

function setImageFit(mode: 'contain' | 'cover' | 'actual'): void {
  if (imageEngine.value) {
    imageEngine.value.config.fitMode = mode;
  }
}

// Pointer capture can retarget image clicks to the viewport, so track where the press began.
function handleImagePointerDown(event: PointerEvent): void {
  imageBackgroundPointer = event.isPrimary && event.button === 0 && event.target === event.currentTarget
    ? { id: event.pointerId, x: event.clientX, y: event.clientY }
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

  preview.close();
}

watch(function () {
 return preview.index; 
}, function (index) {
  if (index < 0) {
    preview.close();
  }
});

providePreviewContext(preview);
defineExpose({
  open(source: PreviewSource, uid: string): void {
    preview.open(source, uid);
  },
});

// endregion
// endregion
</script>

<template>
  <slot />

  <!-- File Preview -->
  <Preview v-model:open="preview.isOpen" v-model:index="preview.index" :files="preview.files">
    <template #default="{ file, index }">
      <slot name="media" :file="file" :index="index">

        <!-- Image Viewport -->
        <div
          v-if="file.type === 'image'"
          ref="imageViewport"
          tabindex="0"
          class="relative size-full touch-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          @pointerdown.capture="handleImagePointerDown"
          @pointermove.capture="handleImagePointerMove"
          @pointercancel.capture="imageBackgroundPointer = null"
          @click="handleImageClick">
          <img
            ref="imageElement"
            :alt="file.name"
            draggable="false"
            class="absolute left-1/2 top-1/2 max-w-none select-none"
            :style="{ transform: `translate(-50%, -50%) ${imageState?.transform ?? ''}`, transformOrigin: 'center center' }" />

          <!-- Image Loading -->
          <div v-if="imageState?.loading" role="status" class="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60">

            <!-- Loading -->
            <Spinner class="size-8" />
            <span class="sr-only">Loading image</span>
          </div>

          <!-- Image Error -->
          <div v-if="imageState?.error" role="alert" class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 p-4 text-center" @pointerdown.stop>
            <p>{{ imageState.error }}</p>

            <!-- Retry -->
            <Button type="button" variant="secondary" size="sm" @click="imageEngine?.retry()">
              <RotateCcw />
              Retry
            </Button>
          </div>
        </div>

        <!-- Video Player -->
        <VideoPlayer
          v-else-if="file.type === 'video'"
          :key="file.uid"
          :player-id="`preview-${file.uid}`"
          :config="videoConfig"
          :sources="mediaSources"
          :poster="file.thumbnailUrl ?? undefined"
          class="aspect-auto h-full max-h-full [&_video]:object-contain" />

        <!-- Music Player -->
        <div v-else-if="file.type === 'audio'" class="max-w-full rounded-xl border bg-card text-card-foreground shadow-sm p-4 sm:p-6" @keydown.left.stop @keydown.right.stop>

          <!-- Audio preview -->
          <MusicPlayer
            :key="file.uid"
            size="square"
            :title="file.name"
            :config="audioConfig"
            :sources="mediaSources"
            :artwork="file.thumbnailUrl ? [{ src: file.thumbnailUrl, type: 'image/webp' }] : []" />
        </div>
        <img v-else-if="file.thumbnailUrl" :src="file.thumbnailUrl" :alt="file.name" class="max-h-full max-w-full object-contain" />
        <component v-else :is="mediaIcons[file.type ?? 'file']" class="size-16 text-foreground-muted" />
      </slot>
    </template>

    <template v-if="imageEngine" #actions>

      <!-- Image Zoom -->
      <ButtonGroup>

        <!-- Zoom Out -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded || !imageState.canZoomOut" @click="imageEngine.zoomOut()">
          <Minus />
        </Button>

        <!-- Zoom percentage -->
        <ButtonGroupText class="min-w-14 justify-center text-xs tabular-nums">{{ imageState?.zoomPercent ?? 0 }}%</ButtonGroupText>

        <!-- Zoom In -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded || !imageState.canZoomIn" @click="imageEngine.zoomIn()">
          <Plus />
        </Button>
      </ButtonGroup>

      <!-- Image Fit -->
      <ButtonGroup>

        <!-- Fit -->
        <Button type="button" :variant="imageState?.fitMode === 'contain' ? 'secondary' : 'ghost'" size="sm" :disabled="!imageState?.loaded" @click="setImageFit('contain')">
          <Minimize />
          Fit
        </Button>

        <!-- Fill -->
        <Button type="button" :variant="imageState?.fitMode === 'cover' ? 'secondary' : 'ghost'" size="sm" :disabled="!imageState?.loaded" @click="setImageFit('cover')">
          <Expand />
          Fill
        </Button>

        <!-- 1:1 -->
        <Button type="button" :variant="imageState?.fitMode === 'actual' ? 'secondary' : 'ghost'" size="sm" :disabled="!imageState?.loaded" @click="setImageFit('actual')">
          <Scaling />
          1:1
        </Button>
      </ButtonGroup>

      <!-- Image Rotation -->
      <ButtonGroup>

        <!-- Rotate Counter-Clockwise -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded" @click="imageEngine.rotateCounterClockwise()">
          <RotateCcw />
        </Button>

        <!-- Rotate Clockwise -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded" @click="imageEngine.rotateClockwise()">
          <RotateCw />
        </Button>
      </ButtonGroup>

      <!-- Image Flip -->
      <ButtonGroup>

        <!-- Flip Horizontal -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded" @click="imageEngine.toggleFlipHorizontal()">
          <FlipHorizontal />
        </Button>

        <!-- Flip Vertical -->
        <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded" @click="imageEngine.toggleFlipVertical()">
          <FlipVertical />
        </Button>
      </ButtonGroup>

      <!-- Reset Image View -->
      <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.loaded" @click="imageEngine.reset()">
        <Undo2 />
      </Button>

      <!-- Image Fullscreen -->
      <Button type="button" variant="ghost" size="icon-sm" :disabled="!imageState?.fullscreenSupported" @click="imageEngine.toggleFullscreen()">
        <Maximize />
      </Button>
    </template>
  </Preview>
</template>
