<script setup lang="ts">
import {Expand, FlipHorizontal, FlipVertical, Maximize, Minimize, Minus, Plus, RotateCcw, RotateCw, Scaling, Undo2} from '@lucide/vue';
import {computed, shallowRef, watch} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {ButtonGroup, ButtonGroupText} from 'workspace-packages/ui/button-group';
import FileController from '@/actions/App/Http/Controllers/FileController';
import MediaPreview from '@/components/Preview/MediaPreview.vue';
import Preview from '@/components/Preview/Preview.vue';
import {usePreview} from '@/components/Preview/utils';
import type {PreviewFile} from '@/components/Preview/types';

// region --- Preview Provider -------------------------------------------------------------------------------------------------------------
defineSlots<{
  default?: () => unknown;
  media?: (props: {file: PreviewFile; index: number}) => unknown;
}>();

const preview = usePreview();
const mediaPreview = shallowRef<InstanceType<typeof MediaPreview> | null>(null);
const imageEngine = computed(function () {
  return mediaPreview.value?.imageEngine;
});
const imageState = computed(function () {
  return mediaPreview.value?.imageState;
});

function setImageFit(mode: 'contain' | 'cover' | 'actual'): void {
  mediaPreview.value?.setImageFit(mode);
}

function restorePreviewFocus(event: Event): void {
  if (preview.currentUid && preview.onCloseFocus?.(preview.currentUid)) {
    event.preventDefault();
  }
}

watch(function () {
  return preview.index;
}, function (index) {
  if (index < 0) preview.close();
});

// endregion
</script>

<template>
  <slot />

  <!-- File Preview -->
  <Preview v-model:open="preview.isOpen" v-model:index="preview.index" :files="preview.files" @close-auto-focus="restorePreviewFocus">
    <template #default="{ file, index }">
      <slot name="media" :file="file" :index="index">

        <!-- Media preview -->
        <MediaPreview
          :key="file.uid"
          ref="mediaPreview"
          :file="file"
          :source="FileController.show(file.uid).url"
          :player-id="`preview-${file.uid}`"
          @background-click="preview.close()"/>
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
