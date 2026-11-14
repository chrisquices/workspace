<script setup lang="ts" generic="TFile extends PreviewFile">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { computed } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { FloatingActionBar } from '@/components/FloatingActionBar';
import type { PreviewFile, PreviewProps } from '@/components/Preview/types';

// region --- Preview ----------------------------------------------------------------------------------------------------------------------

const props = defineProps<PreviewProps<TFile>>();
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>();
const open = defineModel<boolean>('open', { default: false });
const index = defineModel<number>('index', { default: 0 });

defineSlots<{
  default?: (props: { file: TFile; index: number }) => unknown;
  actions?: (props: { file: TFile; index: number }) => unknown;
}>();

const currentFile = computed(function () {
 return props.files[index.value]; 
});
const canGoPrevious = computed(function () {
 return Boolean(currentFile.value) && index.value > 0; 
});
const canGoNext = computed(function () {
 return Boolean(currentFile.value) && index.value < props.files.length - 1; 
});

function closePreview(): void {
  open.value = false;
}

function focusPreview(event: Event): void {
  event.preventDefault();
  if (event.target instanceof HTMLElement) event.target.focus();
}

function navigate(direction: -1 | 1): void {
  if (!open.value || !(direction === -1 ? canGoPrevious.value : canGoNext.value)) {
    return;
  }

  index.value += direction;
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }

  if (event.key === ' ') {
    event.preventDefault();
    closePreview();
    return;
  }

  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
    return;
  }

  const target = event.target;

  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], audio, video')) {
    return;
  }

  event.preventDefault();
  navigate(event.key === 'ArrowLeft' ? -1 : 1);
}

// endregion
</script>

<template>

  <!-- Use the left and right arrow keys to navigate files. Press Escape to close the preview. -->
  <Dialog
    v-model:open="open">
    <DialogContent
      data-slot="preview"
      :show-close-button="false"
      overlay-class="duration-300 motion-reduce:animate-none"
      class="pointer-events-auto inset-0 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 bg-overlay solid-surface-none noise-texture-none shadow-none outline-none duration-300 motion-reduce:animate-none sm:max-w-none"
      style="--tw-enter-scale: 1; --tw-exit-scale: 1"
      @open-auto-focus="focusPreview"
      @close-auto-focus="emit('closeAutoFocus', $event)"
      @keydown="handleKeydown"
      @click.self="closePreview">

      <!-- Header -->
      <DialogHeader class="pointer-events-auto relative h-topbar-height-sm shrink-0 flex-row items-center justify-center border-b border-border-faint px-4 text-topbar-foreground sm:text-center bg-topbar solid-surface noise-texture">
        <span v-if="currentFile" class="absolute left-4 text-sm tabular-nums tracking-wide text-foreground-muted">{{ index + 1 }}/{{ props.files.length }}</span>
        <DialogTitle class="min-w-0 truncate text-center text-sm font-medium tabular-nums tracking-wide text-foreground-muted" :title="currentFile?.name">{{ currentFile?.name ?? 'Preview' }}</DialogTitle>
        <DialogDescription class="sr-only">Use the left and right arrow keys to navigate files. Press Space or Escape to close the preview.</DialogDescription>
      </DialogHeader>

      <!-- Media -->
      <div class="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-stretch gap-2 sm:gap-4" @click.self="closePreview">

        <!-- Previous File -->
        <Button type="button" variant="outline" size="icon-lg" class="pointer-events-auto h-full w-topbar-height rounded-none p-0 focus-visible:ring-inset active:scale-100 disabled:pointer-events-auto border-0 hover:bg-topbar! hover:solid-surface! hover:noise-texture! transition-all duration-300" :disabled="!canGoPrevious" @click="navigate(-1)">
          <ChevronLeft />
        </Button>

        <div :key="currentFile?.uid" class="pointer-events-auto flex h-full min-h-0 min-w-0 items-center justify-center overflow-hidden p-2 sm:p-[calc(var(--spacing-topbar-height)/2)]" @click.self="closePreview">
          <slot v-if="currentFile" :file="currentFile" :index="index" />
        </div>

        <!-- Next File -->
        <Button type="button" variant="outline" size="icon-lg" class="pointer-events-auto h-full w-topbar-height rounded-none p-0 focus-visible:ring-inset active:scale-100 disabled:pointer-events-auto border-0 hover:bg-topbar! hover:solid-surface! hover:noise-texture! transition-all duration-300" :disabled="!canGoNext" @click="navigate(1)">
          <ChevronRight />
        </Button>
      </div>

      <!-- Preview Footer -->
      <DialogFooter class="pointer-events-auto h-topbar-height-sm w-full shrink-0 flex-row items-center justify-center gap-2 border-t border-border-faint bg-topbar solid-surface noise-texture px-4 text-topbar-foreground sm:justify-center">
        <FloatingActionBar v-if="currentFile?.type === 'image' && $slots.actions" class="pointer-events-auto max-w-full flex-wrap justify-center">
          <slot name="actions" :file="currentFile" :index="index" />
        </FloatingActionBar>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
