<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from "vue";
import { Brush, Eraser, ImagePlus, RotateCcw, Sparkles } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";

type Stroke = { path: string; width: number; erase: boolean };

const props = defineProps<{
  draftKey: string;
  modelName: string;
  tabName: string;
  source: "none" | "image" | "mask";
  sourceUrl: string | null;
  brushSize: number;
}>();
const emit = defineEmits<{ upload: [] }>();

const stage = ref<HTMLElement | null>(null);
const stageSize = reactive({ width: 0, height: 0 });
const imageSize = reactive({ width: 1, height: 1 });
const masks = reactive<Record<string, { sourceUrl: string | null; strokes: Stroke[] }>>({});
const strokes = computed<Stroke[]>({
  get: function () {
    return masks[props.draftKey]?.strokes ?? [];
  },
  set: function (value) {
    masks[props.draftKey] = { sourceUrl: props.sourceUrl, strokes: value };
  },
});
const activeStroke = ref<Stroke | null>(null);
const tool = ref<"brush" | "eraser">("brush");
const maskId = useId();
let resizeObserver: ResizeObserver | null = null;

const imageBox = computed(function () {
  const scale = Math.min(stageSize.width / imageSize.width, stageSize.height / imageSize.height);
  const width = imageSize.width * scale;
  const height = imageSize.height * scale;

  return {
    left: (stageSize.width - width) / 2,
    top: (stageSize.height - height) / 2,
    width,
    height,
  };
});

const imageBoxStyle = computed(function () {
  return {
  left: `${imageBox.value.left}px`,
  top: `${imageBox.value.top}px`,
  width: `${imageBox.value.width}px`,
  height: `${imageBox.value.height}px`,
  };
});

watch(function () {
  return [props.draftKey, props.sourceUrl] as const;
}, function ([key, url]) {
  const savedMask = masks[key];

  if (!savedMask) {
    masks[key] = { sourceUrl: url, strokes: [] };
  } else if (savedMask.sourceUrl !== url) {
    savedMask.sourceUrl = url;
    savedMask.strokes = [];
  }

  activeStroke.value = null;
}, { immediate: true });

onMounted(function () {
  if (!stage.value) return;

  resizeObserver = new ResizeObserver(function () {
    stageSize.width = stage.value?.clientWidth ?? 0;
    stageSize.height = stage.value?.clientHeight ?? 0;
  });
  resizeObserver.observe(stage.value);
  stageSize.width = stage.value.clientWidth;
  stageSize.height = stage.value.clientHeight;
});

onBeforeUnmount(function () {
  resizeObserver?.disconnect();
});

function updateImageSize(event: Event): void {
  const image = event.target as HTMLImageElement;
  imageSize.width = image.naturalWidth || 1;
  imageSize.height = image.naturalHeight || 1;
}

function point(event: PointerEvent): string {
  const bounds = (event.currentTarget as SVGElement).getBoundingClientRect();
  const x = Math.max(0, Math.min(imageSize.width, (event.clientX - bounds.left) * imageSize.width / bounds.width));
  const y = Math.max(0, Math.min(imageSize.height, (event.clientY - bounds.top) * imageSize.height / bounds.height));

  return `${Math.round(x)} ${Math.round(y)}`;
}

function startStroke(event: PointerEvent): void {
  (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
  const position = point(event);
  activeStroke.value = {
    path: `M ${position} L ${position}`,
    width: props.brushSize * imageSize.width / Math.max(imageBox.value.width, 1),
    erase: tool.value === "eraser",
  };
}

function continueStroke(event: PointerEvent): void {
  if (!activeStroke.value) return;

  activeStroke.value.path += ` L ${point(event)}`;
}

function finishStroke(): void {
  if (!activeStroke.value) return;

  strokes.value.push(activeStroke.value);
  activeStroke.value = null;
}

function selectBrush(): void {
  tool.value = "brush";
}

function selectEraser(): void {
  tool.value = "eraser";
}

function clearMask(): void {
  strokes.value = [];
}
</script>

<template>
  <section class="flex aspect-[9/16] w-full min-h-0 min-w-0 shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-popover! lg:h-full lg:w-auto">
    <div class="flex shrink-0 items-center border-b border-border px-5 py-4">
      <div class="min-w-0">
        <h2 class="text-sm font-semibold">{{ source === 'mask' ? 'Edit image' : 'Preview' }}</h2>
        <p class="truncate text-xs text-foreground-muted">{{ modelName }} · {{ tabName }}</p>
      </div>
    </div>

    <div v-if="source === 'mask' && sourceUrl" class="flex shrink-0 items-center gap-2 border-b border-border px-5 py-2">

      <!-- Paint mask -->
      <Button type="button" :variant="tool === 'brush' ? 'secondary' : 'ghost'" size="xs" @click="selectBrush">
        <Brush class="size-3.5" />
        Brush
      </Button>

      <!-- Erase mask -->
      <Button type="button" :variant="tool === 'eraser' ? 'secondary' : 'ghost'" size="xs" @click="selectEraser">
        <Eraser class="size-3.5" />
        Erase
      </Button>

      <!-- Clear mask -->
      <Button type="button" variant="ghost" size="xs" class="ml-auto" :disabled="strokes.length === 0" @click="clearMask">
        <RotateCcw class="size-3.5" />
        Clear mask
      </Button>
    </div>

    <div class="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 lg:p-6">
      <div
        ref="stage"
        class="relative aspect-[9/16] h-full max-w-full overflow-hidden rounded-xl border border-border bg-background">
        <template v-if="sourceUrl && source !== 'none'">
          <img :src="sourceUrl" alt="Selected source" class="size-full object-contain" @load="updateImageSize" />

          <svg
            v-if="source === 'mask' && imageBox.width > 0"
            class="absolute touch-none cursor-crosshair"
            :style="imageBoxStyle"
            :viewBox="`0 0 ${imageSize.width} ${imageSize.height}`"
            preserveAspectRatio="none"
            @pointerdown="startStroke"
            @pointermove="continueStroke"
            @pointerup="finishStroke"
            @pointercancel="finishStroke">
            <defs>
              <mask :id="maskId" maskUnits="userSpaceOnUse">
                <rect :width="imageSize.width" :height="imageSize.height" fill="black" />
                <path
                  v-for="(stroke, index) in strokes"
                  :key="index"
                  :d="stroke.path"
                  :stroke="stroke.erase ? 'black' : 'white'"
                  :stroke-width="stroke.width"
                  fill="none"
                  stroke-linecap="round"
                  stroke-linejoin="round" />
                <path
                  v-if="activeStroke"
                  :d="activeStroke.path"
                  :stroke="activeStroke.erase ? 'black' : 'white'"
                  :stroke-width="activeStroke.width"
                  fill="none"
                  stroke-linecap="round"
                  stroke-linejoin="round" />
              </mask>
            </defs>
            <rect :width="imageSize.width" :height="imageSize.height" fill="#fb7185" fill-opacity="0.55" :mask="`url(#${maskId})`" />
          </svg>

          <div class="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <span class="rounded-md border border-white/15 bg-black/65 px-2 py-1 text-[11px] text-white/85 backdrop-blur-sm">
              {{ source === 'mask' ? 'Paint the area to change' : 'Source image' }}
            </span>
          </div>
        </template>

        <div v-else class="relative flex size-full flex-col items-center justify-center overflow-hidden px-8 text-center">
          <div class="absolute inset-0 bg-linear-to-b from-accent/10 via-surface to-background" />
          <div class="absolute inset-6 rounded-xl border border-dashed border-border/75" />
          <div class="relative flex flex-col items-center gap-3">
            <div class="flex size-14 items-center justify-center rounded-2xl border border-border bg-background/65 shadow-lg">
              <ImagePlus v-if="source !== 'none'" class="size-6 text-foreground-muted" />
              <Sparkles v-else class="size-6 text-foreground-muted" />
            </div>
            <div class="space-y-1">
              <p class="text-sm font-medium">{{ source === 'none' ? 'Your image will appear here' : 'Add a source image' }}</p>
              <p class="max-w-48 text-xs leading-relaxed text-foreground-muted">
                {{ source === 'none' ? 'Choose your options to get started.' : 'Choose an image to work from.' }}
              </p>
            </div>

            <!-- Upload source -->
            <Button v-if="source !== 'none'" type="button" variant="secondary" size="sm" class="mt-2" @click="emit('upload')">
              <ImagePlus class="size-4" />
              Choose image
            </Button>
          </div>
        </div>
      </div>
    </div>

    <div class="shrink-0 border-t border-border bg-surface/70 px-5 py-3">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Results</h3>
        <span class="text-xs text-foreground-muted">No generations yet</span>
      </div>
      <div class="mt-3 flex gap-2">
        <div class="flex size-14 items-center justify-center rounded-lg border border-dashed border-border bg-background/50 text-foreground-muted">
          <Sparkles class="size-4 opacity-50" />
        </div>
      </div>
    </div>
  </section>
</template>
