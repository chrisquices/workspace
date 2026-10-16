<script setup lang="ts">
import type {ComponentPublicInstance} from "vue"
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef} from "vue"
import {
  createVirtualizer,
  type VirtualizerEngine,
  type VirtualizerState,
  type VirtualizerStrategy,
} from "workspace-packages/ui-engines/virtualize"
import exampleImage from "@assets/img-1920x1080.png"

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

type CardRef = ComponentPublicInstance & { element?: HTMLElement | null }
type VirtualizerKey = number | string
type VirtualizerError = { id: string, message: string }

const strategyOptions: VirtualizerStrategy[] = ["auto", "css", "virtual"]
const keyOptions = ["index", "label"] as const
const itemCount = ref(10000)
const selectedStrategy = ref<VirtualizerStrategy>("auto")
const selectedKey = ref<(typeof keyOptions)[number]>("index")
const threshold = ref(1500)
const overscan = ref(3)
const scrollContainer = ref<CardRef | null>(null)
const gridElement = ref<HTMLElement | null>(null)
const virtualizer = shallowRef<VirtualizerEngine | null>(null)
const virtualizerError = ref<VirtualizerError | null>(null)

onMounted(() => {
  createGridVirtualizer()
})

onBeforeUnmount(() => {
  virtualizer.value?.destroy()
})

const state = computed<VirtualizerState | null>(() => virtualizer.value?.getState() ?? null)
const visibleRange = computed(() => {
  if (!state.value?.range) return "all"

  return `${state.value.range.startIndex} - ${state.value.range.endIndex}`
})

function createGridVirtualizer() {
  if (!scrollContainer.value?.element || !gridElement.value) return

  virtualizer.value?.destroy()
  virtualizerError.value = null

  virtualizer.value = createVirtualizer({
    element: gridElement.value,
    config: {
      scrollElement: scrollContainer.value.element,
      count: itemCount.value,
      getItemKey(index) {
        return resolveItemKey(index)
      },
      strategy: selectedStrategy.value,
      threshold: threshold.value,
      overscan: overscan.value,
      onChange() {
        triggerRef(virtualizer)
      },
      onError(error) {
        virtualizerError.value = error
      },
    },
  })
}

function resolveItemKey(index: number): VirtualizerKey {
  if (selectedKey.value === "label") return `item-${index}`

  return index
}

function setCount(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number)) return

  itemCount.value = Math.max(0, Math.floor(number))
  createGridVirtualizer()
}

function setThreshold(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number)) return

  threshold.value = Math.max(0, Math.floor(number))
  createGridVirtualizer()
}

function setOverscan(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number)) return

  overscan.value = Math.max(0, Math.floor(number))
  createGridVirtualizer()
}

function setStrategyFromControl(value: unknown) {
  if (!strategyOptions.includes(value as VirtualizerStrategy)) return

  selectedStrategy.value = value as VirtualizerStrategy
  createGridVirtualizer()
}

function setKeyFromControl(value: unknown) {
  if (!keyOptions.includes(value as (typeof keyOptions)[number])) return

  selectedKey.value = value as (typeof keyOptions)[number]
  createGridVirtualizer()
}

function formatCount(value: number | undefined) {
  return (value ?? 0).toLocaleString()
}
</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Virtualize</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A headless virtualizer for long lists and responsive grids.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Grid -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Grid</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <div class="flex w-full max-w-3xl flex-col gap-3">
          <Card ref="scrollContainer" class="h-96 overflow-y-auto p-0">
            <div
              ref="gridElement"
              class="grid gap-3 p-3"
              style="grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));"
              :style="state?.containerStyle"
            >
              <div
                v-for="item in state?.items"
                :key="item.key"
                :style="item.style"
                class="relative flex aspect-square items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted text-sm tabular-nums text-foreground"
              >
                <img :src="exampleImage" alt="" draggable="false" class="size-full object-cover" />
                <span class="absolute right-1 bottom-1 rounded bg-overlay/70 px-1.5 py-0.5 text-xs font-medium tabular-nums text-foreground">
                  {{ item.index }}
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <CardContent>

              <!-- Count -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="virtualize-count">Count</Label>
                <Input
                  id="virtualize-count"
                  type="number"
                  min="0"
                  class="w-24"
                  :model-value="itemCount"
                  @update:model-value="setCount"
                />
              </div>

              <!-- Get Item Key -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="virtualize-get-item-key">Get Item Key</Label>
                <Tabs :model-value="selectedKey" @update:model-value="setKeyFromControl">
                  <TabsList id="virtualize-get-item-key">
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

              <!-- Strategy -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="virtualize-strategy">Strategy</Label>
                <Tabs :model-value="selectedStrategy" @update:model-value="setStrategyFromControl">
                  <TabsList id="virtualize-strategy">
                    <TabsTrigger
                      v-for="strategy in strategyOptions"
                      :key="strategy"
                      :value="strategy"
                      class="capitalize"
                    >
                      {{ strategy }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Threshold -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="virtualize-threshold">Threshold</Label>
                <Input
                  id="virtualize-threshold"
                  type="number"
                  min="0"
                  class="w-24"
                  :model-value="threshold"
                  @update:model-value="setThreshold"
                />
              </div>

              <!-- Overscan -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="virtualize-overscan">Overscan</Label>
                <Input
                  id="virtualize-overscan"
                  type="number"
                  min="0"
                  class="w-24"
                  :model-value="overscan"
                  @update:model-value="setOverscan"
                />
              </div>
            </CardContent>
          </Card>

          <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-foreground-muted">
            <span>strategy: {{ state?.strategy }}</span>
            <span>rendered: {{ formatCount(state?.items.length) }}</span>
            <span>count: {{ formatCount(state?.count) }}</span>
            <span>range: {{ visibleRange }}</span>
            <span>columns: {{ state?.columns }}</span>
            <span>cell: {{ state?.cellWidth }} x {{ state?.cellHeight }}</span>
            <span v-if="virtualizerError">error: {{ virtualizerError.message }}</span>
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
