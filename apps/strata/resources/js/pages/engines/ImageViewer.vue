<script setup lang="ts">
import type {ImageEngine, ImageError, ImageFitMode, ImagePanBounds} from "workspace-packages/ui-engines/image"
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef} from "vue"
import {
  Expand,
  FlipHorizontal,
  FlipVertical,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Undo2,
} from "@lucide/vue"
import {createImage} from "workspace-packages/ui-engines/image"
import exampleImage from "@assets/img-1920x1080.png"

import ComponentContent from "@/components/catalog/ComponentContent.vue"
import ComponentHeader from "@/components/catalog/ComponentHeader.vue"
import ComponentHeaderTitle from "@/components/catalog/ComponentHeaderTitle.vue"
import ComponentHeaderDescription from "@/components/catalog/ComponentHeaderDescription.vue"
import ComponentItemSection from "@/components/catalog/ComponentItemSection.vue"
import ComponentItemSectionTitle from "@/components/catalog/ComponentItemSectionTitle.vue"
import ComponentItemSectionExample from "@/components/catalog/ComponentItemSectionExample.vue"
import {Badge} from "workspace-packages/ui/badge"
import {Button} from "workspace-packages/ui/button"
import {Card, CardContent} from "workspace-packages/ui/card"
import {Input} from "workspace-packages/ui/input"
import {Kbd, KbdGroup} from "workspace-packages/ui/kbd"
import {Label} from "workspace-packages/ui/label"
import {Tabs, TabsList, TabsTrigger} from "workspace-packages/ui/tabs"

const fitModeOptions: ImageFitMode[] = ["contain", "cover", "actual"]
const minZoomOptions = ["fit", "custom"] as const
const panBoundsOptions: ImagePanBounds[] = ["contain", "free"]
const booleanOptions = ["true", "false"] as const
const imageSource = ref(exampleImage)
const selectedFitMode = ref<ImageFitMode>("contain")
const selectedMinZoom = ref<(typeof minZoomOptions)[number]>("fit")
const minZoom = ref(0.25)
const maxZoom = ref(8)
const zoomStep = ref(1.25)
const selectedPanBounds = ref<ImagePanBounds>("contain")
const rotationStep = ref(90)
const selectedWheelZoom = ref<(typeof booleanOptions)[number]>("true")
const selectedDragPan = ref<(typeof booleanOptions)[number]>("true")
const selectedPinchZoom = ref<(typeof booleanOptions)[number]>("true")
const selectedDoubleClickZoom = ref<(typeof booleanOptions)[number]>("true")
const selectedKeyboardShortcuts = ref<(typeof booleanOptions)[number]>("true")
const viewport = ref<HTMLElement | null>(null)
const image = ref<HTMLImageElement | null>(null)
const engine = shallowRef<ImageEngine | null>(null)
const latestError = ref<ImageError | null>(null)

const state = computed(() => engine.value?.getState())
const shortcuts = computed(() => engine.value?.listKeyboardShortcuts() ?? [])

onMounted(() => {
  createImageEngine()
})

onBeforeUnmount(() => {
  engine.value?.destroy()
})

function createImageEngine() {
  if (!viewport.value || !image.value) return

  engine.value?.destroy()

  engine.value = createImage({
    element: image.value,
    config: {
      viewport: viewport.value,
      src: imageSource.value || undefined,
      fitMode: selectedFitMode.value,
      minZoom: selectedMinZoom.value === "fit" ? "fit" : minZoom.value,
      maxZoom: maxZoom.value,
      zoomStep: zoomStep.value,
      panBounds: selectedPanBounds.value,
      rotationStep: rotationStep.value,
      wheelZoom: selectedWheelZoom.value === "true",
      dragPan: selectedDragPan.value === "true",
      pinchZoom: selectedPinchZoom.value === "true",
      doubleClickZoom: selectedDoubleClickZoom.value === "true",
      keyboardShortcuts: selectedKeyboardShortcuts.value === "true",
      onChange() {
        triggerRef(engine)
      },
      onError(error) {
        latestError.value = error
      },
    },
  })
}

function setFitMode(mode: ImageFitMode) {
  selectedFitMode.value = mode
  engine.value?.setFitMode(mode)
}

function toggleFullscreen() {
  engine.value?.toggleFullscreen()
}

function setSource(value: string | number) {
  imageSource.value = String(value)
  createImageEngine()
}

function setFitModeFromControl(value: unknown) {
  if (!fitModeOptions.includes(value as ImageFitMode)) return

  selectedFitMode.value = value as ImageFitMode
  createImageEngine()
}

function setMinZoomModeFromControl(value: unknown) {
  if (!minZoomOptions.includes(value as (typeof minZoomOptions)[number])) return

  selectedMinZoom.value = value as (typeof minZoomOptions)[number]
  createImageEngine()
}

function setMinZoom(value: string | number) {
  const number = toPositiveNumber(value, minZoom.value)

  minZoom.value = Math.min(number, maxZoom.value)
  createImageEngine()
}

function setMaxZoom(value: string | number) {
  maxZoom.value = Math.max(toPositiveNumber(value, maxZoom.value), minZoom.value)
  createImageEngine()
}

function setZoomStep(value: string | number) {
  zoomStep.value = Math.max(toPositiveNumber(value, zoomStep.value), 1.01)
  createImageEngine()
}

function setPanBoundsFromControl(value: unknown) {
  if (!panBoundsOptions.includes(value as ImagePanBounds)) return

  selectedPanBounds.value = value as ImagePanBounds
  createImageEngine()
}

function setRotationStep(value: string | number) {
  rotationStep.value = toPositiveNumber(value, rotationStep.value)
  createImageEngine()
}

function setWheelZoomFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedWheelZoom.value = value as (typeof booleanOptions)[number]
  createImageEngine()
}

function setDragPanFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedDragPan.value = value as (typeof booleanOptions)[number]
  createImageEngine()
}

function setPinchZoomFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedPinchZoom.value = value as (typeof booleanOptions)[number]
  createImageEngine()
}

function setDoubleClickZoomFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedDoubleClickZoom.value = value as (typeof booleanOptions)[number]
  createImageEngine()
}

function setKeyboardShortcutsFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedKeyboardShortcuts.value = value as (typeof booleanOptions)[number]
  engine.value?.setKeyboardShortcuts(selectedKeyboardShortcuts.value === "true")
}

function toPositiveNumber(value: string | number, fallback: number) {
  const number = Number(value)

  return Number.isFinite(number) && number > 0 ? number : fallback
}
</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Image Viewer</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A headless image viewer for zooming, panning, fitting, rotation, flipping, fullscreen, and retry.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>
    <ComponentItemSection>
      <ComponentItemSectionTitle>Image JS</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <div class="space-y-4">

          <!-- Image Viewport -->
          <Card class="relative h-96 p-0">
            <div
                ref="viewport"
                tabindex="0"
                class="absolute inset-0 overflow-hidden"
            >
              <img
                  ref="image"
                  alt=""
                  draggable="false"
                  class="absolute left-1/2 top-1/2 max-w-none select-none"
                  :style="{ transform: `translate(-50%, -50%) ${state?.transform ?? ''}`, transformOrigin: 'center center' }"
              >

              <div v-if="state?.loading"
                   class="absolute inset-0 flex items-center justify-center bg-overlay/60 text-sm text-foreground">
                Loading
              </div>

              <div v-if="state?.error" class="absolute inset-0 flex items-center justify-center bg-overlay/80">
                <div class="flex flex-col items-center gap-3 text-center">
                  <div class="flex size-12 items-center justify-center rounded-full border bg-surface text-foreground">
                    <Expand class="size-5"/>
                  </div>
                  <div class="space-y-1">
                    <p class="font-medium text-foreground">{{ state.error }}</p>
                    <p v-if="latestError" class="text-sm text-foreground-muted">{{ latestError.id }}</p>
                  </div>
                  <Button variant="secondary" size="sm" @click="engine?.retry()">Retry</Button>
                </div>
              </div>
            </div>

            <!-- Action Toolbar -->
            <div class="bg-surface/80 pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 p-2">
              <div class="pointer-events-auto flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="icon-sm" :disabled="!state?.canZoomOut" aria-label="Zoom out"
                        @click="engine?.zoomOut()">
                  <Minus/>
                </Button>
                <Badge variant="secondary">{{ state?.zoomPercent ?? 0 }}%</Badge>
                <Button variant="secondary" size="icon-sm" :disabled="!state?.canZoomIn" aria-label="Zoom in"
                        @click="engine?.zoomIn()">
                  <Plus/>
                </Button>

                <Button variant="ghost" size="sm" :data-active="state?.fitMode === 'contain'"
                        @click="setFitMode('contain')">
                  Fit
                </Button>
                <Button variant="ghost" size="sm" :data-active="state?.fitMode === 'cover'"
                        @click="setFitMode('cover')">
                  Fill
                </Button>
                <Button variant="ghost" size="sm" :data-active="state?.fitMode === 'actual'"
                        @click="setFitMode('actual')">
                  1:1
                </Button>
              </div>

              <div class="pointer-events-auto flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="icon-sm" aria-label="Rotate counter-clockwise"
                        @click="engine?.rotateCounterClockwise()">
                  <RotateCcw/>
                </Button>
                <Button variant="secondary" size="icon-sm" aria-label="Rotate clockwise"
                        @click="engine?.rotateClockwise()">
                  <RotateCw/>
                </Button>
                <Button variant="secondary" size="icon-sm" aria-label="Flip horizontal"
                        @click="engine?.toggleFlipHorizontal()">
                  <FlipHorizontal/>
                </Button>
                <Button variant="secondary" size="icon-sm" aria-label="Flip vertical"
                        @click="engine?.toggleFlipVertical()">
                  <FlipVertical/>
                </Button>
                <Button variant="secondary" size="icon-sm" aria-label="Reset view" @click="engine?.reset()">
                  <Undo2/>
                </Button>
                <Button
                    variant="secondary"
                    size="icon-sm"
                    :disabled="!state?.fullscreenSupported"
                    aria-label="Toggle fullscreen"
                    @click="toggleFullscreen"
                >
                  <Maximize/>
                </Button>
              </div>
            </div>
          </Card>

          <!-- Params -->
          <Card>
            <CardContent>

              <!-- Src -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-src">Src</Label>
                <Input
                    id="image-viewer-src"
                    class="w-80"
                    :model-value="imageSource"
                    @update:model-value="setSource"
                />
              </div>

              <!-- Fit Mode -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-fit-mode">Fit Mode</Label>
                <Tabs :model-value="selectedFitMode" @update:model-value="setFitModeFromControl">
                  <TabsList id="image-viewer-fit-mode">
                    <TabsTrigger
                        v-for="fitMode in fitModeOptions"
                        :key="fitMode"
                        :value="fitMode"
                        class="capitalize"
                    >
                      {{ fitMode }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Min Zoom -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-min-zoom">Min Zoom</Label>
                <div class="flex items-center gap-2">
                  <Tabs :model-value="selectedMinZoom" @update:model-value="setMinZoomModeFromControl">
                    <TabsList>
                      <TabsTrigger
                          v-for="option in minZoomOptions"
                          :key="option"
                          :value="option"
                          class="capitalize"
                      >
                        {{ option }}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Input
                      id="image-viewer-min-zoom"
                      type="number"
                      min="0.01"
                      step="0.01"
                      class="w-24"
                      :disabled="selectedMinZoom === 'fit'"
                      :model-value="minZoom"
                      @update:model-value="setMinZoom"
                  />
                </div>
              </div>

              <!-- Max Zoom -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-max-zoom">Max Zoom</Label>
                <Input
                    id="image-viewer-max-zoom"
                    type="number"
                    min="0.01"
                    step="0.01"
                    class="w-24"
                    :model-value="maxZoom"
                    @update:model-value="setMaxZoom"
                />
              </div>

              <!-- Zoom Step -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-zoom-step">Zoom Step</Label>
                <Input
                    id="image-viewer-zoom-step"
                    type="number"
                    min="1.01"
                    step="0.01"
                    class="w-24"
                    :model-value="zoomStep"
                    @update:model-value="setZoomStep"
                />
              </div>

              <!-- Pan Bounds -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-pan-bounds">Pan Bounds</Label>
                <Tabs :model-value="selectedPanBounds" @update:model-value="setPanBoundsFromControl">
                  <TabsList id="image-viewer-pan-bounds">
                    <TabsTrigger
                        v-for="panBounds in panBoundsOptions"
                        :key="panBounds"
                        :value="panBounds"
                        class="capitalize"
                    >
                      {{ panBounds }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Rotation Step -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-rotation-step">Rotation Step</Label>
                <Input
                    id="image-viewer-rotation-step"
                    type="number"
                    min="1"
                    step="1"
                    class="w-24"
                    :model-value="rotationStep"
                    @update:model-value="setRotationStep"
                />
              </div>

              <!-- Wheel Zoom -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-wheel-zoom">Wheel Zoom</Label>
                <Tabs :model-value="selectedWheelZoom" @update:model-value="setWheelZoomFromControl">
                  <TabsList id="image-viewer-wheel-zoom">
                    <TabsTrigger
                        v-for="option in booleanOptions"
                        :key="option"
                        :value="option"
                        class="capitalize"
                    >
                      {{ option }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Drag Pan -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-drag-pan">Drag Pan</Label>
                <Tabs :model-value="selectedDragPan" @update:model-value="setDragPanFromControl">
                  <TabsList id="image-viewer-drag-pan">
                    <TabsTrigger
                        v-for="option in booleanOptions"
                        :key="option"
                        :value="option"
                        class="capitalize"
                    >
                      {{ option }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Pinch Zoom -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-pinch-zoom">Pinch Zoom</Label>
                <Tabs :model-value="selectedPinchZoom" @update:model-value="setPinchZoomFromControl">
                  <TabsList id="image-viewer-pinch-zoom">
                    <TabsTrigger
                        v-for="option in booleanOptions"
                        :key="option"
                        :value="option"
                        class="capitalize"
                    >
                      {{ option }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Double Click Zoom -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="image-viewer-double-click-zoom">Double Click Zoom</Label>
                <Tabs :model-value="selectedDoubleClickZoom" @update:model-value="setDoubleClickZoomFromControl">
                  <TabsList id="image-viewer-double-click-zoom">
                    <TabsTrigger
                        v-for="option in booleanOptions"
                        :key="option"
                        :value="option"
                        class="capitalize"
                    >
                      {{ option }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Keyboard Shortcuts -->
              <div class="flex items-start gap-2 justify-between">
                <div class="space-y-2">
                  <Label for="image-viewer-keyboard-shortcuts">Keyboard Shortcuts</Label>
                  <div class="grid gap-1.5">
                    <div
                        v-for="shortcut in shortcuts"
                        :key="shortcut.id"
                        class="flex items-center gap-2 text-sm text-foreground-muted"
                    >
                      <KbdGroup>
                        <Kbd
                            v-for="key in shortcut.keys"
                            :key="key"
                        >
                          {{ key }}
                        </Kbd>
                      </KbdGroup>
                      <span>{{ shortcut.message }}</span>
                    </div>
                  </div>
                </div>
                <Tabs :model-value="selectedKeyboardShortcuts" @update:model-value="setKeyboardShortcutsFromControl">
                  <TabsList id="image-viewer-keyboard-shortcuts">
                    <TabsTrigger
                        v-for="option in booleanOptions"
                        :key="option"
                        :value="option"
                        class="capitalize"
                    >
                      {{ option }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </CardContent>
          </Card>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
