<script setup lang="ts">
import {Folder, Image, Music, Video} from "@lucide/vue";
import {computed, reactive, useTemplateRef} from "vue";
import type {VirtualizerRect} from "workspace-packages/ui-engines/virtualize";
import {Badge} from "workspace-packages/ui/badge";
import {CardFan} from "workspace-packages/ui/card-fan";
import {Checkbox} from "workspace-packages/ui/checkbox";
import {ContextMenu, ContextMenuTrigger} from "workspace-packages/ui/context-menu";
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay} from "workspace-packages/ui/grid";
import {TruncateMiddle} from "workspace-packages/ui/truncate-middle";
import ItemThumbnail from "@/pages/Spaces/partials/ItemThumbnail.vue";
import ItemSectionHeading from "@/pages/Spaces/partials/ItemSectionHeading.vue";
import ThumbnailImage from "@/pages/Spaces/partials/ThumbnailImage.vue";
import Virtualizer from "@/pages/Spaces/partials/Virtualizer.vue";
import type {SpaceItem, SpaceItemSection} from "@/types/space";

const props = defineProps<{
  sections: SpaceItemSection[]
  itemSize: number
  selectedUids: string[]
  recentlyCopiedOrMovedItemUids: ReadonlySet<string>
  focusedUid?: string | null
  animatedUid?: string | null
  animatedLoadedUrl?: string | null
}>();

const emit = defineEmits<{
  "focus": [uid: string]
  "clear-focus": []
  "toggle": [index: number]
  "select-range": [index: number]
  "hover": [item: SpaceItem, event: PointerEvent]
  "hover-end": []
  "animation-error": []
  "animation-load": [item: SpaceItem]
  "open": [item: SpaceItem]
  "preview": [uid: string]
}>();

const emptyFolderCards: (string | number)[] = [0, 1, 2];

function folderCardKey(card: string | number): string | number {
  return card;
}

const gridRoot = useTemplateRef<HTMLElement>("gridRoot");
const sectionViews = useTemplateRef<InstanceType<typeof Virtualizer>[]>("sectionViews");
const columns = computed(function () {
  return sectionViews.value?.find(function (section) {
    return section.state !== null;
  })?.state?.columns ?? 1;
});

function getIndicesInRect(rect: VirtualizerRect): number[] {
  const root = gridRoot.value;
  if (!root) return [];

  const rootRect = root.getBoundingClientRect();

  return sectionViews.value?.flatMap(function (section) {
    if (!section.element || !section.engine) return [];

    const sectionRect = section.element.getBoundingClientRect();
    const x = rect.x - (sectionRect.left - rootRect.left - root.clientLeft + root.scrollLeft);
    const y = rect.y - (sectionRect.top - rootRect.top - root.clientTop + root.scrollTop);

    return section.engine.getIndicesInRect({x, y, width: rect.width, height: rect.height}).map(function (index) {
      return section.offset + index;
    });
  }) ?? [];
}

function scrollToIndex(index: number): void {
  const section = sectionViews.value?.find(function (view) {
    return view.state && index >= view.offset && index < view.offset + view.state.count;
  });

  section?.engine?.scrollToIndex(index - section.offset);
}

function getVerticalTarget(index: number, direction: -1 | 1, columns: number): number | undefined {
  if (props.sections.length < 2) return undefined;

  const sectionIndex = props.sections.findIndex(function (section) {
    return index >= section.offset && index < section.offset + section.items.length;
  });
  const section = props.sections[sectionIndex];
  if (!section) return undefined;

  const localIndex = index - section.offset;
  const column = localIndex % columns;
  const rowStart = (Math.floor(localIndex / columns) + direction) * columns;

  if (rowStart >= 0 && rowStart < section.items.length) {
    return section.offset + Math.min(rowStart + column, section.items.length - 1);
  }

  const adjacent = props.sections[sectionIndex + direction];
  if (!adjacent) return index;

  const adjacentRow = direction === 1 ? 0 : Math.floor((adjacent.items.length - 1) / columns) * columns;

  return adjacent.offset + Math.min(adjacentRow + column, adjacent.items.length - 1);
}

defineExpose({columns, getIndicesInRect, scrollToIndex, getVerticalTarget});

const emptyArea = reactive({
  startX: 0,
  startY: 0,

  start(event: PointerEvent): void {
    this.startX = event.clientX;
    this.startY = event.clientY;
  },

  click(event: MouseEvent): void {
    if (event.detail === 0 || Math.abs(event.clientX - this.startX) >= 4 || Math.abs(event.clientY - this.startY) >= 4) {
      return;
    }

    emit("clear-focus");

    gridRoot.value?.focus();
  },
});

function focusItem(event: MouseEvent, uid: string): void {
  emit("focus", uid);

  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.focus();
  }
}

function focusItemFromCheckbox(event: MouseEvent): void {
  if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
    return;
  }

  event.currentTarget
      .closest<HTMLElement>("[data-space-item]")
      ?.focus({
        preventScroll: true,
      });
}

function toggleWithMeta(event: MouseEvent, index: number): void {
  if (event.detail > 1) return;

  emit("toggle", index);
}

function selectWithShift(event: MouseEvent, index: number): void {
  if (event.detail > 1) return;

  emit("select-range", index);
}

function preserveRangeAnchor(event: PointerEvent): void {
  if (event.target instanceof Element && event.target.closest("button, input, [role=\"checkbox\"]")) {
    return;
  }

  event.preventDefault();
}
</script>

<template>
  <div
      ref="gridRoot"
      class="relative m-4 flex flex-1 flex-col gap-3 outline-none select-none"
      tabindex="0"
      @click.self.exact="emptyArea.click($event)"
      @pointerdown.self="emptyArea.start($event)">
    <Virtualizer
        v-for="section in props.sections"
        ref="sectionViews"
        :key="section.label"
        :items="section.items"
        :offset="section.offset">
      <template #default="{state, setElement}">
        <ItemSectionHeading :label="section.label" />
        <Grid
            :ref="setElement"
            as="ul"
            :item-size="`${props.itemSize}rem`"
            class="relative content-start"
            :style="state?.containerStyle"
            @click.self.exact="emptyArea.click($event)"
            @pointerdown.self="emptyArea.start($event)">
          <ContextMenu v-for="{item, index, style} in state?.items ?? []" :key="item.uid">
            <ContextMenuTrigger as-child @contextmenu.stop>
              <GridItem
                  as="li"
                  class="pt-2 px-2 pb-0"
                  :class="{
                              'bg-transparent solid-surface-none noise-texture-none': item.type === 'folder',
                              'brightness-50': props.selectedUids.length > 0 && !props.selectedUids.includes(item.uid) && item.type !== 'folder',
                              'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-300 ease-out': props.recentlyCopiedOrMovedItemUids.has(item.uid),
                          }"
                  :style="style"
                  interactive
                  :selected="props.selectedUids.includes(item.uid)"
                  :highlighted="props.focusedUid === item.uid"
                  :data-space-index="section.offset + index"
                  data-space-item
                  :data-space-file="item.uid"
                  :data-space-folder="item.type === 'folder' ? item.uid : undefined"
                  role="button"
                  tabindex="0"
                  @click.exact="focusItem($event, item.uid)"
                  @click.meta.exact.stop="toggleWithMeta($event, section.offset + index)"
                  @pointerdown.shift.exact="preserveRangeAnchor($event)"
                  @click.shift.exact.stop="selectWithShift($event, section.offset + index)"
                  @dblclick="emit('open', item)"
                  @focusin="emit('focus', item.uid)"
                  @keydown.enter.self="emit('open', item)"
                  @keydown.space.self.prevent.stop="emit('preview', item.uid)"
                  @pointerenter="emit('hover', item, $event)"
                  @pointerleave="emit('hover-end')">
                <GridItemContent :class="item.type === 'folder' ? 'bg-transparent solid-surface-none noise-texture-none' : undefined">
                  <!-- Folder card fan -->
                  <CardFan v-if="item.type === 'folder'" class="[&_[data-slot=grid-item]]:w-[79%]" :items="item.previewFiles?.length ? item.previewFiles : emptyFolderCards" :item-key="folderCardKey" :show-item-count="false" aria-hidden="true">
                    <template #default="{item: card, index}">
                      <ThumbnailImage v-if="typeof card === 'string'" :src="card" />
                      <div v-else-if="index === 0" class="flex size-full items-center justify-center">
                        <Folder class="size-10 text-foreground-muted" />
                      </div>
                    </template>
                  </CardFan>

                  <template v-else>
                    <ItemThumbnail class="size-full" icon-class="size-10" fit="contain" :item="item"/>
                    <div
                        v-if="!item.thumbnailPending && props.animatedUid === item.uid && item.thumbnailAnimatedUrl"
                        :key="item.thumbnailAnimatedUrl"
                        class="pointer-events-none absolute inset-0"
                        :class="{'opacity-0': props.animatedLoadedUrl !== item.thumbnailAnimatedUrl}">
                      <ThumbnailImage
                          :src="item.thumbnailAnimatedUrl"
                          fit="contain"
                          @load="emit('animation-load', item)"
                          @error="emit('animation-error')"/>
                    </div>
                  </template>
                </GridItemContent>

                <GridItemOverlay
                    class="pointer-events-none rounded-lg group-data-[drop-active]/grid-item:z-30 group-data-[drop-active]/grid-item:ring-2 group-data-[drop-active]/grid-item:ring-accent group-data-[drop-active]/grid-item:ring-inset"
                    :class="item.type === 'folder' ? 'group-hover/grid-item:bg-transparent' : 'etched-surface'">
                  <div v-if="item.durationFormatted" class="absolute left-4 top-2">
                    <span class="text-2xs">{{ item.durationFormatted }}</span>
                  </div>

                  <Checkbox :class="[
                                  'pointer-events-auto absolute top-3 right-3 size-5 rounded-full transition-all duration-200',
                                  'data-[state=checked]:bg-accent data-[state=checked]:border-accent data-[state=checked]:text-accent-foreground',
                                  {'opacity-75': props.selectedUids.length > 0},
                                  {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !props.selectedUids.length},
                              ]" :model-value="props.selectedUids.includes(item.uid)" @click.stop="focusItemFromCheckbox($event)" @dblclick.stop @update:model-value="emit('toggle', section.offset + index)"/>

                  <div v-if="item.extension || item.sizeFormatted || item.dimensions"
                       class="pointer-events-none absolute inset-x-2 top-2 z-10 flex aspect-square flex-col items-end justify-end gap-1 p-2 opacity-0 transition-opacity duration-200 group-hover/grid-item:opacity-100 motion-reduce:transition-none">
                    <span v-if="item.extension" class="text-2xs">{{ item.extension.toUpperCase() }}</span>
                    <span v-if="item.sizeFormatted" class="text-2xs">{{ item.sizeFormatted }}</span>
                    <span v-if="item.dimensions" class="text-2xs">{{ item.dimensions }}</span>
                  </div>
                </GridItemOverlay>

                <GridItemLabel variant="below" class="flex items-center gap-2 w-full" truncate>
                  <Folder v-if="item.type === 'folder'" class="size-3 shrink-0"/>
                  <Image v-if="item.type === 'image'" class="size-3 shrink-0"/>
                  <Video v-if="item.type === 'video'" class="size-3 shrink-0"/>
                  <Music v-if="item.type === 'audio'" class="size-3 shrink-0"/>
                  <!-- File name -->
                  <TruncateMiddle class="w-full" optimize>{{ item.name }}</TruncateMiddle>
                </GridItemLabel>
              </GridItem>
            </ContextMenuTrigger>

            <slot name="context-menu" :item="item"/>
          </ContextMenu>
        </Grid>
      </template>
    </Virtualizer>
  </div>
</template>

<style></style>
