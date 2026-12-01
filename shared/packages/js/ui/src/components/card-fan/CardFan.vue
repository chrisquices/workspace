<script setup lang="ts" generic="T">
import { computed } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { GridItem, GridItemOverlay } from "workspace-packages/ui/grid";

const props = withDefaults(defineProps<{
  items: T[];
  itemKey: (item: T) => string | number;
  showItemCount: boolean;
  visiblePreviews?: number | string;
  aspectRatio?: number;
}>(), {
  visiblePreviews: 5,
  aspectRatio: 1,
});

defineSlots<{
  default(props: { item: T; index: number }): unknown;
}>();

const cards = computed(function () {
  const requested = Number(props.visiblePreviews);
  const limit = Number.isFinite(requested) ? Math.min(9, Math.max(3, Math.floor(requested))) : 5;
  const visibleItems = props.items.slice(0, limit);
  const count = visibleItems.length;
  const outerSlot = (count - 1) / 2;
  const spread = Math.min(1, (count - 1) / 4);
  const extraSpread = Math.max(0, (count - 5) / 4);
  const aspect = Math.max(props.aspectRatio, 1 / props.aspectRatio);

  return visibleItems.map(function (item, index) {
    // Fill matching positions from the center out while retaining source order.
    const slot = count % 2 === 0 ? Math.floor(index / 2) + 0.5 : Math.ceil(index / 2);
    const position = slot / Math.max(0.5, outerSlot) * (index % 2 === 0 ? -1 : 1);
    const distance = Math.abs(position);
    const horizontalOffset = position * (10 * spread + 0.4 * extraSpread);
    const verticalOffset = -4 * spread * distance ** 2;
    const angle = position * (7 * spread + 0.6 * extraSpread) / aspect;
    const scale = 1 - 0.01 * (count - index - 1);

    return {
      item: item,
      key: props.itemKey(item),
      index: index,
      depth: count - index,
      transform: count === 1
        ? "translate(-50%, -50%)"
        : `translate(-50%, -50%) translate(${horizontalOffset}%, ${verticalOffset}%) rotate(${angle}deg) scale(${scale})`,
    };
  });
});
</script>

<template>
  <div data-slot="card-fan" class="relative isolate w-full shrink-0 select-none" :style="{aspectRatio: props.aspectRatio}">
    <TransitionGroup
      enter-active-class="transition-[opacity,scale,translate] duration-300 ease-out motion-reduce:transition-none"
      enter-from-class="translate-y-2 scale-95 opacity-0"
      leave-active-class="transition-[opacity,scale,translate] duration-200 ease-in motion-reduce:transition-none"
      leave-to-class="translate-y-1 scale-95 opacity-0">
      <div v-for="card in cards" :key="card.key" class="pointer-events-none absolute inset-0" :style="{zIndex: card.depth}">
        <GridItem
          class="absolute top-1/2 left-1/2 origin-center transition-[transform,width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          :class="{'w-[68%]': props.items.length > 1}"
          :style="{aspectRatio: props.aspectRatio, transform: card.transform}">
          <div class="absolute inset-0">
            <slot :item="card.item" :index="card.index" />
          </div>

          <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
        </GridItem>
      </div>
    </TransitionGroup>
    <Badge v-if="props.showItemCount" variant="accent" size="xs" class="absolute left-0 top-0 z-10 tabular-nums">
      {{ props.items.length }}
    </Badge>
  </div>
</template>
