<script setup lang="ts">
import type {DraggableAxis, DraggableEngine, DraggableResizeSide} from "workspace-packages/ui-engines/draggable"
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef} from "vue"
import {createDraggable} from "workspace-packages/ui-engines/draggable"

import ComponentContent from "@/components/catalog/ComponentContent.vue"
import ComponentHeader from "@/components/catalog/ComponentHeader.vue"
import ComponentHeaderDescription from "@/components/catalog/ComponentHeaderDescription.vue"
import ComponentHeaderTitle from "@/components/catalog/ComponentHeaderTitle.vue"
import ComponentItemSection from "@/components/catalog/ComponentItemSection.vue"
import ComponentItemSectionExample from "@/components/catalog/ComponentItemSectionExample.vue"
import {Card, CardContent} from "workspace-packages/ui/card"
import {Checkbox} from "workspace-packages/ui/checkbox"
import {Input} from "workspace-packages/ui/input"
import {Label} from "workspace-packages/ui/label"
import {Tabs, TabsList, TabsTrigger} from "workspace-packages/ui/tabs"

const boxElement = ref<HTMLElement | null>(null)
const engine = shallowRef<DraggableEngine | null>(null)
const allResizeHandles: DraggableResizeSide[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"]
const axisOptions: DraggableAxis[] = ["both", "x", "y"]
const resizableOptions = ["true", "false"] as const
const handleOptions = ["whole panel", "handle only"] as const
const boundsOptions = ["none", "parent", "viewport"] as const
const disabledOptions = ["false", "true"] as const
const aspectRatioOptions = ["free", "auto", "1:1", "16:9"] as const
const selectedAxis = ref<DraggableAxis>("both")
const selectedResizable = ref<(typeof resizableOptions)[number]>("true")
const selectedHandle = ref<(typeof handleOptions)[number]>("whole panel")
const selectedBounds = ref<(typeof boundsOptions)[number]>("parent")
const selectedDisabled = ref<(typeof disabledOptions)[number]>("false")
const selectedAspectRatio = ref<(typeof aspectRatioOptions)[number]>("free")
const threshold = ref(5)
const minWidth = ref(260)
const minHeight = ref(180)
const maxWidth = ref(620)
const maxHeight = ref(400)
const resizeEdgeSize = ref(12)
const selectedResizeHandles = ref<DraggableResizeSide[]>(allResizeHandles)

onMounted(() => {
  createPanelEngine()
})

onBeforeUnmount(() => {
  engine.value?.destroy()
})

const state = computed(() => engine.value?.getState())

function createPanelEngine() {
  if (!boxElement.value) return

  engine.value?.destroy()

  engine.value = createDraggable({
    element: boxElement.value,
    config: {
      handle: selectedHandle.value === "handle only" ? "[data-draggable-handle]" : null,
      axis: selectedAxis.value,
      bounds: selectedBounds.value,
      threshold: threshold.value,
      disabled: selectedDisabled.value === "true",
      resizable: selectedResizable.value === "true",
      minWidth: minWidth.value,
      minHeight: minHeight.value,
      maxWidth: maxWidth.value,
      maxHeight: maxHeight.value,
      aspectRatio: resolveAspectRatio(),
      resizeEdgeSize: resizeEdgeSize.value,
      resizeHandles: selectedResizeHandles.value,
      onChange() {
        triggerRef(engine)
      },
    },
  })
}

function setAxis(axis: DraggableAxis) {
  selectedAxis.value = axis
  createPanelEngine()
}

function setAxisFromControl(value: unknown) {
  if (!axisOptions.includes(value as DraggableAxis)) return

  setAxis(value as DraggableAxis)
}

function setResizableFromControl(value: unknown) {
  if (!resizableOptions.includes(value as (typeof resizableOptions)[number])) return

  selectedResizable.value = value as (typeof resizableOptions)[number]
  createPanelEngine()
}

function setHandleFromControl(value: unknown) {
  if (!handleOptions.includes(value as (typeof handleOptions)[number])) return

  selectedHandle.value = value as (typeof handleOptions)[number]
  createPanelEngine()
}

function setBoundsFromControl(value: unknown) {
  if (!boundsOptions.includes(value as (typeof boundsOptions)[number])) return

  selectedBounds.value = value as (typeof boundsOptions)[number]
  createPanelEngine()
}

function setDisabledFromControl(value: unknown) {
  if (!disabledOptions.includes(value as (typeof disabledOptions)[number])) return

  selectedDisabled.value = value as (typeof disabledOptions)[number]
  createPanelEngine()
}

function setAspectRatioFromControl(value: unknown) {
  if (!aspectRatioOptions.includes(value as (typeof aspectRatioOptions)[number])) return

  selectedAspectRatio.value = value as (typeof aspectRatioOptions)[number]
  createPanelEngine()
  syncAspectRatioPanelSize()
}

function setThreshold(value: string | number) {
  const number = toPositiveNumber(value)
  if (number === null) return

  threshold.value = number
  createPanelEngine()
}

function resolveAspectRatio() {
  if (selectedAspectRatio.value === "auto") return "auto"
  if (selectedAspectRatio.value === "1:1") return 1
  if (selectedAspectRatio.value === "16:9") return 16 / 9

  return null
}

function resolveAspectRatioPanelSize(ratio: number) {
  if (!boxElement.value) return null

  const rect = boxElement.value.getBoundingClientRect()
  let nextWidth = rect.width
  let nextHeight = nextWidth / ratio

  if (nextHeight > rect.height) {
    nextHeight = rect.height
    nextWidth = nextHeight * ratio
  }

  const minimumWidth = Math.max(minWidth.value, minHeight.value * ratio)
  const maximumWidth = Math.min(maxWidth.value, maxHeight.value * ratio)
  const width = Math.min(Math.max(nextWidth, minimumWidth), maximumWidth)

  return {
    width,
    height: width / ratio,
  }
}

function syncAspectRatioPanelSize() {
  const aspectRatio = resolveAspectRatio()
  if (typeof aspectRatio !== "number") return

  const panelSize = resolveAspectRatioPanelSize(aspectRatio)
  if (panelSize === null) return

  engine.value?.setSize(panelSize.width, panelSize.height)
}

function toPositiveNumber(value: string | number) {
  const number = Number(value)

  return Number.isFinite(number) && number >= 0 ? number : null
}

function setMinWidth(value: string | number) {
  const number = toPositiveNumber(value)
  if (number === null) return

  minWidth.value = Math.min(number, maxWidth.value)
  createPanelEngine()
}

function setMinHeight(value: string | number) {
  const number = toPositiveNumber(value)
  if (number === null) return

  minHeight.value = Math.min(number, maxHeight.value)
  createPanelEngine()
}

function setMaxWidth(value: string | number) {
  const number = toPositiveNumber(value)
  if (number === null) return

  maxWidth.value = Math.max(number, minWidth.value)
  createPanelEngine()
}

function setMaxHeight(value: string | number) {
  const number = toPositiveNumber(value)
  if (number === null) return

  maxHeight.value = Math.max(number, minHeight.value)
  createPanelEngine()
}

function setResizeEdgeSize(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return

  resizeEdgeSize.value = number
  createPanelEngine()
}

function toggleResizeHandle(side: DraggableResizeSide) {
  if (selectedResizeHandles.value.includes(side)) {
    selectedResizeHandles.value = selectedResizeHandles.value.filter(function (selectedSide) {
      return selectedSide !== side
    })
  } else {
    selectedResizeHandles.value = [...selectedResizeHandles.value, side]
  }

  createPanelEngine()
}

</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Draggable</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A headless drag engine driven through createDraggable. Grab an element, move it, resize it, and keep it within
      bounds.
    </ComponentHeaderDescription>

    <ComponentContent>
      <ComponentItemSection>
        <ComponentItemSectionExample variant="bare">

          <Card class="relative h-96 p-0">

            <!-- Draggable Window -->
            <div
                ref="boxElement"
                class="absolute flex h-44 w-72 touch-none select-none flex-col overflow-hidden rounded-md border border-border bg-surface shadow-lg will-change-transform"
                :style="{
                transform: state?.transform,
                width: state?.width ? `${state.width}px` : undefined,
                height: state?.height ? `${state.height}px` : undefined,
                cursor: state?.cursor || (state?.dragging ? 'grabbing' : 'grab'),
              }"
            >
              <div class="relative flex min-h-0 flex-1 flex-col ring-1 ring-border/70">
                <div
                    data-draggable-handle
                    class="relative z-10 flex h-11 items-center justify-between border-b border-border bg-background px-3"
                >
                  <div class="flex items-center gap-2">
                    <span class="size-2 rounded-full bg-destructive/70" />
                    <span class="size-2 rounded-full bg-warning/70" />
                    <span class="size-2 rounded-full bg-success/70" />
                  </div>
                  <span class="text-xs font-medium text-foreground-muted">Draggable window</span>
                </div>

                <div class="min-h-0 flex-1 bg-surface-muted/30" />

                <div class="pointer-events-none absolute left-1 top-1 size-3 border-l border-t border-primary/60" />
                <div class="pointer-events-none absolute right-1 top-1 size-3 border-r border-t border-primary/60" />
                <div class="pointer-events-none absolute bottom-1 left-1 size-3 border-b border-l border-primary/60" />
                <div class="pointer-events-none absolute bottom-1 right-1 size-3 border-b border-r border-primary/60" />
              </div>
            </div>
          </Card>

          <Card>
            <CardContent>

              <!-- Axis -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-axis">Axis</Label>
                <Tabs :model-value="selectedAxis" @update:model-value="setAxisFromControl">
                  <TabsList id="draggable-axis">
                    <TabsTrigger
                        v-for="axis in axisOptions"
                        :key="axis"
                        :value="axis"
                        class="capitalize"
                    >
                      {{ axis }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Handle -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-handle">Handle</Label>
                <Tabs :model-value="selectedHandle" @update:model-value="setHandleFromControl">
                  <TabsList id="draggable-handle">
                    <TabsTrigger
                        v-for="handle in handleOptions"
                        :key="handle"
                        :value="handle"
                        class="capitalize"
                    >
                      {{ handle }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Bounds -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-bounds">Bounds</Label>
                <Tabs :model-value="selectedBounds" @update:model-value="setBoundsFromControl">
                  <TabsList id="draggable-bounds">
                    <TabsTrigger
                        v-for="bounds in boundsOptions"
                        :key="bounds"
                        :value="bounds"
                        class="capitalize"
                    >
                      {{ bounds }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Threshold -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-threshold">Threshold</Label>
                <Input
                    id="draggable-threshold"
                    type="number"
                    min="0"
                    class="w-20"
                    :model-value="threshold"
                    @update:model-value="setThreshold"
                />
              </div>

              <!-- Disabled -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-disabled">Disabled</Label>
                <Tabs :model-value="selectedDisabled" @update:model-value="setDisabledFromControl">
                  <TabsList id="draggable-disabled">
                    <TabsTrigger
                        v-for="disabled in disabledOptions"
                        :key="disabled"
                        :value="disabled"
                        class="capitalize"
                    >
                      {{ disabled }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Resizable -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-resizable">Resizable</Label>
                <Tabs :model-value="selectedResizable" @update:model-value="setResizableFromControl">
                  <TabsList id="draggable-resizable">
                    <TabsTrigger
                        v-for="resizable in resizableOptions"
                        :key="resizable"
                        :value="resizable"
                        class="capitalize"
                    >
                      {{ resizable }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Aspect Ratio -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-aspect-ratio">Aspect Ratio</Label>
                <Tabs :model-value="selectedAspectRatio" @update:model-value="setAspectRatioFromControl">
                  <TabsList id="draggable-aspect-ratio">
                    <TabsTrigger
                        v-for="aspectRatio in aspectRatioOptions"
                        :key="aspectRatio"
                        :value="aspectRatio"
                        class="capitalize"
                    >
                      {{ aspectRatio }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Min. Width & Height -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-min-width">Min. Width & Height</Label>
                <div class="flex items-center gap-2">
                  <Input
                      id="draggable-min-width"
                      type="number"
                      min="0"
                      class="w-20"
                      :model-value="minWidth"
                      @update:model-value="setMinWidth"
                  />
                  <span class="text-sm text-foreground-muted">x</span>
                  <Input
                      id="draggable-min-height"
                      type="number"
                      min="0"
                      class="w-20"
                      :model-value="minHeight"
                      @update:model-value="setMinHeight"
                  />
                </div>
              </div>

              <!-- Max. Width & Height -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-max-width">Max. Width & Height</Label>
                <div class="flex items-center gap-2">
                  <Input
                      id="draggable-max-width"
                      type="number"
                      min="0"
                      class="w-20"
                      :model-value="maxWidth"
                      @update:model-value="setMaxWidth"
                  />
                  <span class="text-sm text-foreground-muted">x</span>
                  <Input
                      id="draggable-max-height"
                      type="number"
                      min="0"
                      class="w-20"
                      :model-value="maxHeight"
                      @update:model-value="setMaxHeight"
                  />
                </div>
              </div>

              <!-- Resize Edge Size -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="draggable-resize-edge-size">Resize Edge Size</Label>
                <Input
                    id="draggable-resize-edge-size"
                    type="number"
                    min="1"
                    class="w-20"
                    :model-value="resizeEdgeSize"
                    @update:model-value="setResizeEdgeSize"
                />
              </div>

              <!-- Resize Handles -->
              <div class="flex items-center gap-2 justify-between">
                <Label>Resize Handles</Label>
                <div class="grid grid-cols-4 gap-2">
                  <Label
                      v-for="side in allResizeHandles"
                      :key="side"
                      class="flex cursor-pointer items-center gap-1.5 text-sm"
                  >
                    <Checkbox
                        :model-value="selectedResizeHandles.includes(side)"
                        @update:model-value="toggleResizeHandle(side)"
                    />
                    {{ side }}
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>

        </ComponentItemSectionExample>
      </ComponentItemSection>
    </ComponentContent>

  </ComponentHeader>

</template>
