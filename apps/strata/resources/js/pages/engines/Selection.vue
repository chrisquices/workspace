<script setup lang="ts">
import type {SelectionEngine, SelectionError, SelectionMode, SelectionRect} from "workspace-packages/ui-engines/selection"
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef } from "vue"
import { createSelection } from "workspace-packages/ui-engines/selection"

import ComponentContent from "@/components/catalog/ComponentContent.vue"
import ComponentHeader from "@/components/catalog/ComponentHeader.vue"
import ComponentHeaderDescription from "@/components/catalog/ComponentHeaderDescription.vue"
import ComponentHeaderTitle from "@/components/catalog/ComponentHeaderTitle.vue"
import ComponentItemSection from "@/components/catalog/ComponentItemSection.vue"
import ComponentItemSectionExample from "@/components/catalog/ComponentItemSectionExample.vue"
import ComponentItemSectionTitle from "@/components/catalog/ComponentItemSectionTitle.vue"
import {Card, CardContent} from "workspace-packages/ui/card"
import {Input} from "workspace-packages/ui/input"
import {Label} from "workspace-packages/ui/label"
import {Tabs, TabsList, TabsTrigger} from "workspace-packages/ui/tabs"

type SelectionKey = number | string

const modeOptions: SelectionMode[] = ["single", "multi"]
const booleanOptions = ["true", "false"] as const
const keyOptions = ["index", "label"] as const
const itemSelectorOptions = ["enabled", "disabled"] as const
const collectorOptions = ["none", "manual"] as const

const itemCount = ref(50)
const selectedMode = ref<SelectionMode>("multi")
const selectedKeyboard = ref<(typeof booleanOptions)[number]>("true")
const selectedMarquee = ref<(typeof booleanOptions)[number]>("true")
const selectedKey = ref<(typeof keyOptions)[number]>("index")
const selectedItemSelector = ref<(typeof itemSelectorOptions)[number]>("enabled")
const selectedCollector = ref<(typeof collectorOptions)[number]>("none")
const columnCount = ref(5)
const items = computed(() => Array.from({ length: itemCount.value }, (_, index) => index))
const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${columnCount.value}, minmax(0, 1fr))`,
}))

const scrollEl = ref<HTMLElement | null>(null)
const selection = shallowRef<SelectionEngine<SelectionKey> | null>(null)
const selectionError = ref<SelectionError | null>(null)

onMounted(() => {
  if (!scrollEl.value) return

  createSelectionEngine()
})

onBeforeUnmount(() => {
  selection.value?.destroy()
})

const sState = computed(() => selection.value?.getState())
const selectedSet = computed(() => new Set(sState.value?.selected ?? []))

function createSelectionEngine() {
  if (!scrollEl.value) return null

  selection.value?.destroy()
  selectionError.value = null

  selection.value = createSelection<SelectionKey>({
    element: scrollEl.value,
    config: {
      count: itemCount.value,
      getItemKey(index) {
        return resolveItemKey(index)
      },
      mode: selectedMode.value,
      keyboard: selectedKeyboard.value === "true",
      calculateColumnCount() {
        return columnCount.value
      },
      marquee: selectedMarquee.value === "true",
      collectIndicesInRect: selectedCollector.value === "manual" ? collectSelectionIndicesInRect : null,
      itemSelector: selectedItemSelector.value === "enabled" ? ".selection-item" : null,
      onChange() {
        triggerRef(selection)
      },
      onError(error) {
        selectionError.value = error
      },
    },
  })
}

function onCellClick(index: number, event: MouseEvent) {
  selection.value?.select(index, {
    shift: event.shiftKey,
    meta: event.metaKey || event.ctrlKey,
  })
}

function resolveItemKey(index: number) {
  if (selectedKey.value === "label") return `item-${index}`

  return index
}

function collectSelectionIndicesInRect(rect: SelectionRect) {
  if (!scrollEl.value) return []

  const scrollContainer = scrollEl.value
  const containerRect = scrollContainer.getBoundingClientRect()
  const indices: number[] = []

  scrollContainer.querySelectorAll<HTMLElement>("[data-selection-index]").forEach(function (element) {
    const itemRect = element.getBoundingClientRect()
    const itemBox = {
      x: itemRect.left - containerRect.left + scrollContainer.scrollLeft,
      y: itemRect.top - containerRect.top + scrollContainer.scrollTop,
      width: itemRect.width,
      height: itemRect.height,
    }

    const intersects = (
      rect.x < itemBox.x + itemBox.width
      && rect.x + rect.width > itemBox.x
      && rect.y < itemBox.y + itemBox.height
      && rect.y + rect.height > itemBox.y
    )

    if (intersects) {
      indices.push(Number(element.dataset.selectionIndex))
    }
  })

  return indices
}

function setCount(value: string | number) {
  itemCount.value = Math.max(0, Math.floor(Number(value) || 0))
  createSelectionEngine()
}

function setColumnCount(value: string | number) {
  columnCount.value = Math.max(1, Math.floor(Number(value) || 1))
  createSelectionEngine()
}

function setModeFromControl(value: unknown) {
  if (!modeOptions.includes(value as SelectionMode)) return

  selectedMode.value = value as SelectionMode
  createSelectionEngine()
}

function setKeyboardFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedKeyboard.value = value as (typeof booleanOptions)[number]
  createSelectionEngine()
}

function setMarqueeFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedMarquee.value = value as (typeof booleanOptions)[number]
  createSelectionEngine()
}

function setKeyFromControl(value: unknown) {
  if (!keyOptions.includes(value as (typeof keyOptions)[number])) return

  selectedKey.value = value as (typeof keyOptions)[number]
  createSelectionEngine()
}

function setItemSelectorFromControl(value: unknown) {
  if (!itemSelectorOptions.includes(value as (typeof itemSelectorOptions)[number])) return

  selectedItemSelector.value = value as (typeof itemSelectorOptions)[number]
  createSelectionEngine()
}

function setCollectorFromControl(value: unknown) {
  if (!collectorOptions.includes(value as (typeof collectorOptions)[number])) return

  selectedCollector.value = value as (typeof collectorOptions)[number]
  createSelectionEngine()
}
</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Selection</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A headless selection engine for click, meta-click, Shift-range, keyboard navigation, select all, Escape, and marquee selection.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>
    <ComponentItemSection>
      <ComponentItemSectionTitle>Marquee + click selection</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <div class="flex w-full max-w-3xl flex-col gap-3">
          <p class="text-sm text-foreground-muted">
            Click a cell to select, Cmd/Ctrl to toggle, Shift for a range. Drag empty space to rubber-band select.
          </p>

          <div
            ref="scrollEl"
            tabindex="0"
            class="h-[460px] select-none overflow-auto rounded-md border border-border bg-surface outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <div
              class="relative grid gap-3"
              :style="gridStyle"
            >
              <div
                v-for="item in items"
                :key="item"
                :data-selection-index="item"
                class="selection-item flex aspect-square cursor-pointer items-center justify-center rounded-md border text-sm tabular-nums transition-colors"
                :class="selectedSet.has(resolveItemKey(item)) ? 'border-primary bg-primary/25 text-foreground' : 'border-border bg-surface-muted text-foreground-muted'"
                @pointerdown.stop
                @click="onCellClick(item, $event)"
              >
                {{ item }}
              </div>

              <div
                v-if="sState?.marquee"
                class="pointer-events-none absolute z-10 rounded-sm border border-primary bg-primary/15"
                :style="{
                  left: `${sState.marquee.x}px`,
                  top: `${sState.marquee.y}px`,
                  width: `${sState.marquee.width}px`,
                  height: `${sState.marquee.height}px`,
                }"
              />
            </div>
          </div>

          <Card>
            <CardContent>

              <!-- Count -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-count">Count</Label>
                <Input
                  id="selection-count"
                  type="number"
                  min="0"
                  class="w-20"
                  :model-value="itemCount"
                  @update:model-value="setCount"
                />
              </div>

              <!-- Mode -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-mode">Mode</Label>
                <Tabs :model-value="selectedMode" @update:model-value="setModeFromControl">
                  <TabsList id="selection-mode">
                    <TabsTrigger
                      v-for="mode in modeOptions"
                      :key="mode"
                      :value="mode"
                      class="capitalize"
                    >
                      {{ mode }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Get Item Key -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-get-item-key">Get Item Key</Label>
                <Tabs :model-value="selectedKey" @update:model-value="setKeyFromControl">
                  <TabsList id="selection-get-item-key">
                    <TabsTrigger
                      v-for="keyMode in keyOptions"
                      :key="keyMode"
                      :value="keyMode"
                      class="capitalize"
                    >
                      {{ keyMode }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Keyboard -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-keyboard">Keyboard</Label>
                <Tabs :model-value="selectedKeyboard" @update:model-value="setKeyboardFromControl">
                  <TabsList id="selection-keyboard">
                    <TabsTrigger
                      v-for="keyboard in booleanOptions"
                      :key="keyboard"
                      :value="keyboard"
                      class="capitalize"
                    >
                      {{ keyboard }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Calculate Column Count -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-column-count">Calculate Column Count</Label>
                <Input
                  id="selection-column-count"
                  type="number"
                  min="1"
                  class="w-20"
                  :model-value="columnCount"
                  @update:model-value="setColumnCount"
                />
              </div>

              <!-- Marquee -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-marquee">Marquee</Label>
                <Tabs :model-value="selectedMarquee" @update:model-value="setMarqueeFromControl">
                  <TabsList id="selection-marquee">
                    <TabsTrigger
                      v-for="marquee in booleanOptions"
                      :key="marquee"
                      :value="marquee"
                      class="capitalize"
                    >
                      {{ marquee }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Item Selector -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-item-selector">Item Selector</Label>
                <Tabs :model-value="selectedItemSelector" @update:model-value="setItemSelectorFromControl">
                  <TabsList id="selection-item-selector">
                    <TabsTrigger
                      v-for="itemSelector in itemSelectorOptions"
                      :key="itemSelector"
                      :value="itemSelector"
                      class="capitalize"
                    >
                      {{ itemSelector }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Collect Indices In Rect -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="selection-hit-test">Collect Indices In Rect</Label>
                <Tabs :model-value="selectedCollector" @update:model-value="setCollectorFromControl">
                  <TabsList id="selection-hit-test">
                    <TabsTrigger
                      v-for="collector in collectorOptions"
                      :key="collector"
                      :value="collector"
                      class="capitalize"
                    >
                      {{ collector }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </CardContent>
          </Card>

          <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-foreground-muted">
            <span>selected: {{ sState?.selectedCount }}</span>
            <span>focused: {{ sState?.focused }}</span>
            <span v-if="sState?.marqueeing">marqueeing</span>
            <span>in DOM: {{ items.length }}</span>
            <span v-if="selectionError">error: {{ selectionError.message }}</span>
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
