<script setup lang="ts">
import {useResizeObserver} from '@vueuse/core';
import {onBeforeUnmount, ref, watch} from 'vue';
import type {ImageLayerSource, ImageState} from 'workspace-packages/ui-interactions/image';

const props = defineProps<{state: ImageState; name: string}>();
const emit = defineEmits<{
  scale: [percent: number];
  error: [message: string];
}>();

const canvas = ref<HTMLCanvasElement | null>(null);
const images = new Map<string, HTMLImageElement>();
const loadingImages = new Set<HTMLImageElement>();

function layerSource(source: ImageLayerSource): CanvasImageSource | null {
  if (typeof source === 'string') {
    let image = images.get(source);

    if (!image) {
      image = new window.Image();
      images.set(source, image);
      image.src = source;
    }

    source = image;
  }

  if (source instanceof HTMLImageElement && !source.complete) {
    if (!loadingImages.has(source)) {
      source.addEventListener('load', handleSourceChange);
      source.addEventListener('error', handleSourceChange);
      loadingImages.add(source);
    }

    return null;
  }

  return source;
}

function handleSourceChange(event: Event): void {
  const source = event.currentTarget as HTMLImageElement;
  source.removeEventListener('load', handleSourceChange);
  source.removeEventListener('error', handleSourceChange);
  loadingImages.delete(source);
  render();
}

function render(): void {
  if (!canvas.value) return;

  try {
    const context = canvas.value.getContext('2d');

    if (!context) throw new Error('Canvas is unavailable.');

    context.clearRect(0, 0, props.state.canvasWidth, props.state.canvasHeight);

    if (props.state.canvasBackground !== 'transparent') {
      context.fillStyle = props.state.canvasBackground;
      context.fillRect(0, 0, props.state.canvasWidth, props.state.canvasHeight);
    }

    for (const layer of props.state.layers) {
      if (!layer.visible) continue;

      const source = layerSource(layer.source);

      if (!source) continue;

      const {x, y, scaleX, scaleY, rotation, flipX, flipY} = layer.transform;
      context.save();

      try {
        context.globalAlpha = layer.opacity;
        context.translate(x, y);
        context.rotate(rotation * Math.PI / 180);
        context.scale(flipX ? -scaleX : scaleX, flipY ? -scaleY : scaleY);
        context.drawImage(source, 0, 0);
      } finally {
        context.restore();
      }
    }
  } catch {
    emit('error', 'This canvas could not be opened. Try a smaller image or canvas size.');
  }
}

watch([canvas, () => props.state], render, {flush: 'post'});

useResizeObserver(canvas, ([entry]) => {
  if (entry) emit('scale', Math.round(entry.contentRect.width / props.state.canvasWidth * 100));
});

onBeforeUnmount(() => {
  for (const source of loadingImages) {
    source.removeEventListener('load', handleSourceChange);
    source.removeEventListener('error', handleSourceChange);
  }

  loadingImages.clear();
  images.clear();

  if (!canvas.value) return;

  canvas.value.width = 0;
  canvas.value.height = 0;
});
</script>

<template>
  <canvas
    ref="canvas" :width="state.canvasWidth" :height="state.canvasHeight"
    class="studio-canvas block max-h-full max-w-full object-contain shadow-raised"
    :aria-label="`${name}, ${state.canvasWidth} by ${state.canvasHeight} pixels`" role="img"
  />
</template>

<style scoped>
.studio-canvas {
  background-color: var(--surface);
  background-image: repeating-conic-gradient(var(--border) 0% 25%, transparent 0% 50%);
  background-size: 16px 16px;
}
</style>
