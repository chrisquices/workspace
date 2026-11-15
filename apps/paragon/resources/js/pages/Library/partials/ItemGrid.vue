<script setup lang="ts">
import {Folder, Image, Music, Video} from '@lucide/vue';
import {useMediaQuery} from '@vueuse/core';
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, shallowRef, watch} from 'vue';
import {toast} from 'workspace-packages/ui/toast';
import type {SelectionEngine, SelectionRect} from 'workspace-packages/ui-engines/selection';
import {createVirtualizer} from 'workspace-packages/ui-engines/virtualize';
import type {VirtualizerEngine, VirtualizerState} from 'workspace-packages/ui-engines/virtualize';
import {Badge} from 'workspace-packages/ui/badge';
import {Checkbox} from 'workspace-packages/ui/checkbox';
import {DotLoader} from 'workspace-packages/ui/dot-loader';
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay} from 'workspace-packages/ui/grid';
import FileName from '@/components/FileName.vue';
import {mediaIcons} from '@/lib/media';
import type {LibraryItem} from '@/types/library';

// region --- Item Grid --------------------------------------------------------------------------------------------------------------------

const props = defineProps<{
  items: LibraryItem[];
  size: number;
  selection: SelectionEngine<string> | null;
  selectedUids: string[];
  detailsUid: string | null;
  activateItem: (index: number, event: MouseEvent) => void;
  showPreview: (item: LibraryItem) => void;
  showContextMenu: (item: LibraryItem) => void;
}>();

const thumbnails = reactive({
  loadedAnimatedUrl: null as string | null,
  activeThumbnailUid: null as string | null,
  canAnimateThumbnails: useMediaQuery('(hover: hover) and (prefers-reduced-motion: no-preference)'),

  showAnimatedThumbnail(item: LibraryItem, event: PointerEvent): void {
    if (!this.canAnimateThumbnails || event.pointerType === 'touch' || !item.thumbnailAnimatedUrl) {
      return;
    }

    this.activeThumbnailUid = item.uid;
    this.loadedAnimatedUrl = null;
  },

  hideAnimatedThumbnail(): void {
    this.activeThumbnailUid = null;
    this.loadedAnimatedUrl = null;
  },
});

watch(function () {
  return thumbnails.canAnimateThumbnails;
}, function () {
  return thumbnails.hideAnimatedThumbnail();
});

const grid = shallowRef<InstanceType<typeof Grid> | null>(null);
const gridVirtualizer = shallowRef<VirtualizerEngine | null>(null);
const virtualGridState = shallowRef<VirtualizerState | null>(null);
let virtualizedGridElement: HTMLElement | null = null;

const visibleGridItems = computed(function () {
  const items = props.items;
  const rendered = virtualGridState.value?.items ?? items.slice(0, 1).map(function (item, index) {
    return {key: item.uid, index: index, style: {}};
  });

  return rendered.flatMap(function (entry) {
    const item = items[entry.index];

    return item ? [{item: item, index: entry.index, style: entry.style}] : [];
  });
});

function unmountGridVirtualizer(): void {
  gridVirtualizer.value?.destroy();
  gridVirtualizer.value = null;
  virtualGridState.value = null;
  virtualizedGridElement = null;
}

const element = computed(function () {
  return grid.value?.$el as HTMLElement | undefined;
});

function syncGridVirtualizer(): void {
  if (!element.value) return;
  const gridElement = element.value;

  const scrollElement = gridElement.closest('[data-slot="page-section-content"]')?.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
  if (!scrollElement) return;
  const items = props.items;
  const getItemKey = function (index: number) {
    return items[index]?.uid ?? `pending-${index}`;
  };

  if (virtualizedGridElement === gridElement && gridVirtualizer.value) {
    gridVirtualizer.value.config.items = {count: items.length, getItemKey: getItemKey};

    return;
  }

  unmountGridVirtualizer();
  virtualizedGridElement = gridElement;
  gridVirtualizer.value = createVirtualizer({
    element: element.value,
    config: {
      items: {
        count: items.length,
        getItemKey: getItemKey,
      },
      layout: {
        strategy: 'virtual',
      },
      viewport: {
        scrollElement: scrollElement,
      },
      events: {
        onChange: function (state) {
          virtualGridState.value = state;
        },
        onError: function (error) {
          toast.error(error.message);
        },
      },
    },
  });
}

async function focusVirtualGridItem(index: number): Promise<void> {
  const gridElement = element.value;

  if (!gridElement || gridElement.querySelector(`[data-library-index="${index}"]`)) {
    return;
  }

  gridVirtualizer.value?.scrollToIndex(index);
  await new Promise<void>(function (resolve) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        resolve();
      });
    });
  });
  await nextTick();
  if (props.selection?.getState().focused !== index) return;
  element.value?.querySelector<HTMLElement>(`[data-library-index="${index}"]`)?.focus();
}

onMounted(syncGridVirtualizer);
onBeforeUnmount(unmountGridVirtualizer);
watch([element, function () {
  return props.items;
}, function () {
  return props.size;
}], syncGridVirtualizer, {flush: 'post'});

const columns = computed(function () {
  return virtualGridState.value?.columns ?? 1;
});

function collectIndicesInRect(rect: SelectionRect): number[] {
  return gridVirtualizer.value?.getIndicesInRect(rect) ?? [];
}

function hideAnimatedThumbnail(): void {
  thumbnails.hideAnimatedThumbnail();
}

defineExpose({element: element, columns: columns, collectIndicesInRect: collectIndicesInRect, focusVirtualGridItem: focusVirtualGridItem, hideAnimatedThumbnail: hideAnimatedThumbnail});

function focusItemFromCheckbox(event: MouseEvent): void {
  if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
    return;
  }

  event.currentTarget.closest<HTMLElement>('[data-library-item]')?.focus({preventScroll: true});
}

// endregion
</script>

<template>

  <!-- Library files -->
  <Grid ref="grid" as="ul" :item-size="`${props.size}rem`" class="relative flex-1 content-start select-none" :style="virtualGridState?.containerStyle" tabindex="0">
    <GridItem v-for="{item, index, style} in visibleGridItems" :style="style" :data-library-index="index" data-library-item :data-library-file="item.uid" :data-library-folder="item.type === 'folder' ? item.uid : undefined" :key="item.uid" as="li" role="button" tabindex="0"
      class="group/grid-item relative" @contextmenu="props.showContextMenu(item)" interactive
      :selected="props.selectedUids.includes(item.uid) || props.detailsUid === item.uid"
      @pointerenter="thumbnails.showAnimatedThumbnail(item, $event)" @pointerleave="thumbnails.hideAnimatedThumbnail()"
      @click="props.activateItem(index, $event)" @dblclick="props.showPreview(item)">

      <!-- File preview -->
      <GridItemContent>

        <!-- Thumbnail -->
        <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" width="500" height="500" loading="lazy"
        decoding="async" draggable="false" class="size-full object-cover"/>

        <!-- Thumbnail Animated (if available) -->
        <img
          v-if="!item.thumbnailPending && thumbnails.canAnimateThumbnails && thumbnails.activeThumbnailUid === item.uid && item.thumbnailAnimatedUrl"
          :key="item.thumbnailAnimatedUrl"
          :src="item.thumbnailAnimatedUrl"
          alt=""
          decoding="async"
          draggable="false"
          :class="[
          'pointer-events-none absolute inset-0 size-full object-cover',
          { 'opacity-0': thumbnails.loadedAnimatedUrl !== item.thumbnailAnimatedUrl },
          ]"
          @load="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.loadedAnimatedUrl = item.thumbnailAnimatedUrl; }"
        @error="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.hideAnimatedThumbnail(); }"/>

        <!-- Fallback Thumbnail -->
        <div v-if="!item.thumbnailUrl || item.thumbnailPending" class="flex size-full items-center justify-center bg-surface-muted text-foreground-muted">

          <!-- Thumbnail loading -->
          <DotLoader v-if="item.thumbnailPending" label="Generating thumbnail"/>

          <div v-else class="relative flex size-28 items-center justify-center">

            <!-- Type Icon -->
            <component :is="mediaIcons[item.type]" class="size-10"/>
          </div>
        </div>
      </GridItemContent>

      <!-- File selection and duration -->
      <GridItemOverlay class="pointer-events-none">

        <!-- Media Duration -->
        <Badge v-if="item.durationFormatted" variant="ghost" class="absolute left-2 top-2">
          {{ item.durationFormatted }}
        </Badge>

        <!-- Selection Checkbox -->
        <Checkbox :model-value="props.selectedUids.includes(item.uid)" :class="[
          'pointer-events-auto absolute top-3 right-3 size-5 rounded-full transition-all duration-200',
          {'opacity-75': props.selectedUids.length > 0},
          {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !props.selectedUids.length},
        ]" @click.stop="focusItemFromCheckbox" @dblclick.stop @update:model-value="props.selection?.toggle(index)"/>
      </GridItemOverlay>

      <!-- Filename -->
      <GridItemLabel truncate class="flex items-center gap-2 w-full">
        <Folder v-if="item.type === 'folder'" class="size-3 shrink-0"/>
        <Image v-if="item.type === 'image'" class="size-3 shrink-0"/>
        <Video v-if="item.type === 'video'" class="size-3 shrink-0"/>
        <Music v-if="item.type === 'audio'" class="size-3 shrink-0"/>
          <FileName class="w-full" optimize>{{ item.name }}</FileName>
      </GridItemLabel>
    </GridItem>

  </Grid>
</template>
