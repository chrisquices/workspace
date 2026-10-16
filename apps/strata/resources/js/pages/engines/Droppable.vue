<script setup lang="ts">
import type {DroppableEngine, DroppableError} from "workspace-packages/ui-engines/droppable"
import {File as FileIcon} from "@lucide/vue"
import {computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, triggerRef} from "vue"
import {createDroppable} from "workspace-packages/ui-engines/droppable"

import ComponentContent from "@/components/catalog/ComponentContent.vue"
import ComponentHeader from "@/components/catalog/ComponentHeader.vue"
import ComponentHeaderDescription from "@/components/catalog/ComponentHeaderDescription.vue"
import ComponentHeaderTitle from "@/components/catalog/ComponentHeaderTitle.vue"
import ComponentItemSection from "@/components/catalog/ComponentItemSection.vue"
import ComponentItemSectionExample from "@/components/catalog/ComponentItemSectionExample.vue"
import {Card, CardContent} from "workspace-packages/ui/card"
import {Input} from "workspace-packages/ui/input"
import {Label} from "workspace-packages/ui/label"
import {Tabs, TabsList, TabsTrigger} from "workspace-packages/ui/tabs"

interface Lane {
  id: string
  name: string
  items: number[]
}

interface NestedTarget {
  id: string
  name: string
  items: number[]
}

interface DragPayload {
  itemId: number
  sourceLaneId: string
}

type DropTarget = Lane | NestedTarget

const lanes = reactive<Lane[]>([
  {id: "inbox", name: "Inbox", items: [1, 2, 3, 4, 5, 6, 7, 8]},
  {id: "review", name: "Review", items: []},
  {id: "archive", name: "Archive", items: []},
])
const priorityTarget: NestedTarget = {
  id: "review-priority",
  name: "Review priority",
  items: [],
}

const payloadModeOptions = ["all items", "inbox only"] as const
const canDropOptions = ["different box", "any box", "archive only"] as const
const dropActionOptions = ["move item", "record only"] as const

const selectedPayloadMode = ref<(typeof payloadModeOptions)[number]>("all items")
const selectedCanDrop = ref<(typeof canDropOptions)[number]>("different box")
const selectedDropAction = ref<(typeof dropActionOptions)[number]>("move item")
const dragThreshold = ref(4)

const boardElement = ref<HTMLElement | null>(null)
const droppable = shallowRef<DroppableEngine<DragPayload, DropTarget> | null>(null)
const changeCount = ref(0)
const lastDrop = ref("none")
const errors = ref<DroppableError[]>([])

onMounted(() => {
  createBoardEngine()
})

onBeforeUnmount(() => {
  droppable.value?.destroy()
})

const state = computed(() => droppable.value?.getState())
const draggedItemLabel = computed(() => {
  if (!state.value?.payload) return null

  return `Item ${state.value.payload.itemId}`
})

function createBoardEngine() {
  if (!boardElement.value) return

  droppable.value?.destroy()

  droppable.value = createDroppable<DragPayload, DropTarget>({
    element: boardElement.value,
    config: {
      dragThreshold: dragThreshold.value,
      getPayload(event) {
        return resolveDragPayload(event)
      },
      canDrop(payload, target) {
        return canDropOnTarget(payload, target)
      },
      onDrop(payload, target) {
        handleDrop(payload, target)
      },
      onChange() {
        changeCount.value += 1
        triggerRef(droppable)
      },
      onError(error) {
        errors.value = [error, ...errors.value].slice(0, 3)
      },
    },
  })

  registerDropTargets()
}

function registerDropTargets() {
  if (!boardElement.value || !droppable.value) return

  boardElement.value.querySelectorAll<HTMLElement>(".drop-lane").forEach(function (element) {
    const lane = lanes.find(function (candidate) {
      return candidate.id === element.dataset.laneId
    })

    if (lane) {
      droppable.value?.registerTarget(element, lane)
    }
  })

  const priorityElement = boardElement.value.querySelector<HTMLElement>(".priority-drop-target")

  if (priorityElement) {
    droppable.value.registerTarget(priorityElement, priorityTarget)
  }
}

function resolveDragPayload(event: PointerEvent) {
  if (!(event.target instanceof Element)) return null

  const item = event.target.closest<HTMLElement>(".drop-item")
  if (!item) return null

  const itemId = Number(item.dataset.itemId)
  const sourceLaneId = item.dataset.laneId

  if (!Number.isInteger(itemId) || !sourceLaneId) return null
  if (selectedPayloadMode.value === "inbox only" && sourceLaneId !== "inbox") return null

  return {
    itemId,
    sourceLaneId,
  }
}

function canDropOnTarget(payload: DragPayload, target: DropTarget) {
  if (selectedCanDrop.value === "any box") return true
  if (selectedCanDrop.value === "archive only") return target.id === "archive"

  return payload.sourceLaneId !== target.id
}

function handleDrop(payload: DragPayload, target: DropTarget) {
  lastDrop.value = `Item ${payload.itemId} -> ${target.name}`

  if (selectedDropAction.value === "record only") return

  moveItem(payload, target)
}

function moveItem(payload: DragPayload, target: DropTarget) {
  const sourceTarget = findDropTarget(payload.sourceLaneId)

  if (!sourceTarget || sourceTarget.id === target.id) return

  const itemIndex = sourceTarget.items.indexOf(payload.itemId)
  if (itemIndex === -1) return

  sourceTarget.items.splice(itemIndex, 1)
  target.items.push(payload.itemId)
}

function findDropTarget(targetId: string) {
  if (priorityTarget.id === targetId) {
    return priorityTarget
  }

  return lanes.find(function (lane) {
    return lane.id === targetId
  }) ?? null
}

function setCanDropFromControl(value: unknown) {
  if (!canDropOptions.includes(value as (typeof canDropOptions)[number])) return

  selectedCanDrop.value = value as (typeof canDropOptions)[number]
  createBoardEngine()
}

function setDragThreshold(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) return

  dragThreshold.value = number
  createBoardEngine()
}

function isTargetActive(targetId: string) {
  return state.value?.activeTarget?.id === targetId
}

function laneClass(lane: Lane) {
  if (!isTargetActive(lane.id)) {
    return "border-border bg-surface"
  }

  return state.value?.canDropHere
      ? "border-primary bg-primary/10"
      : "border-destructive bg-destructive/10"
}

function priorityTargetClass() {
  if (!isTargetActive(priorityTarget.id)) {
    return "border-border bg-surface-muted/60 text-foreground-muted"
  }

  return state.value?.canDropHere
      ? "border-primary bg-primary/10 text-foreground"
      : "border-destructive bg-destructive/10 text-foreground"
}

function itemClass(item: number) {
  return state.value?.dragging && state.value.payload?.itemId === item
      ? "border-primary bg-foreground/1"
      : ""
}
</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Droppable</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Drag cards between registered drop targets. The engine resolves payloads, hit-tests targets, validates drops,
      and hands accepted drops back to the consumer.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>
    <ComponentItemSection>
      <ComponentItemSectionExample variant="bare">
        <div class="flex w-full max-w-5xl flex-col gap-4">

          <!-- Drop Board -->
          <div ref="boardElement" class="grid select-none gap-4 md:grid-cols-3">

            <!-- Drag Preview -->
            <div
                v-if="state?.dragging && state.point && draggedItemLabel"
                class="pointer-events-none fixed z-50 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-start justify-between rounded-md border border-primary bg-surface-muted p-3 text-foreground shadow-lg"
                :style="{
                    left: `${state.point.x}px`,
                    top: `${state.point.y}px`,
                  }"
            >
              <FileIcon class="size-4 shrink-0 text-foreground-muted" aria-hidden="true"/>
              <span class="text-sm">{{ draggedItemLabel }}</span>
            </div>

            <!-- Drop Lanes -->
            <div
                v-for="lane in lanes"
                :key="lane.id"
                :data-lane-id="lane.id"
                class="drop-lane flex h-96 flex-col rounded-md border p-4 transition-colors"
                :class="laneClass(lane)"
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-foreground">{{ lane.name }}</span>
                <div class="flex items-center gap-2">
                      <span
                          v-if="isTargetActive(lane.id)"
                          class="text-xs"
                          :class="state?.canDropHere ? 'text-primary' : 'text-destructive'"
                      >
                        {{ state?.canDropHere ? "Drop allowed" : "Drop rejected" }}
                      </span>
                  <span class="text-xs tabular-nums text-foreground-muted">{{ lane.items.length }}</span>
                </div>
              </div>

              <!-- Priority Target -->
              <div
                  v-if="lane.id === 'review'"
                  class="priority-drop-target mt-4 rounded-md border border-dashed p-3 transition-colors"
                  :class="priorityTargetClass()"
              >
                <div class="flex items-center justify-between">
                  <span class="text-sm font-medium">{{ priorityTarget.name }}</span>
                  <span class="text-xs tabular-nums">{{ priorityTarget.items.length }}</span>
                </div>

                <!-- Priority Items -->
                <div v-if="priorityTarget.items.length > 0" class="mt-3 grid grid-cols-3 gap-3">
                  <div
                      v-for="item in priorityTarget.items"
                      :key="item"
                      :data-item-id="item"
                      :data-lane-id="priorityTarget.id"
                      class="drop-item flex aspect-square cursor-grab flex-col items-start justify-between rounded-md border border-border bg-surface-muted p-3 text-foreground transition-colors active:cursor-grabbing"
                      :class="itemClass(item)"
                      @pointerdown.prevent
                  >
                    <FileIcon class="size-4 shrink-0 text-foreground-muted" aria-hidden="true"/>
                    <span class="text-sm">Item {{ item }}</span>
                  </div>
                </div>

                <div
                    v-else
                    class="mt-3 flex min-h-20 items-center justify-center rounded-md border border-dashed border-border px-3 text-sm"
                >
                  Drop priority items here
                </div>
              </div>

              <!-- Lane Items -->
              <div v-if="lane.items.length > 0" class="mt-4 grid flex-1 grid-cols-3 content-start gap-3">
                <div
                    v-for="item in lane.items"
                    :key="item"
                    :data-item-id="item"
                    :data-lane-id="lane.id"
                    class="drop-item flex aspect-square cursor-grab flex-col items-start justify-between rounded-md border border-border bg-surface-muted p-3 text-foreground transition-colors active:cursor-grabbing"
                    :class="itemClass(item)"
                    @pointerdown.prevent
                >
                  <FileIcon class="size-4 shrink-0 text-foreground-muted" aria-hidden="true"/>
                  <span class="text-sm">Item {{ item }}</span>
                </div>
              </div>

              <!-- Empty Lane -->
              <div
                  v-else
                  class="mt-4 flex flex-1 items-center justify-center rounded-md border border-dashed border-border bg-surface-muted/60 px-3 text-sm text-foreground-muted"
              >
                Drop items here
              </div>
            </div>
          </div>

          <Card>
            <CardContent>

              <!-- Can Drop -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="droppable-can-drop">Can Drop</Label>
                <Tabs :model-value="selectedCanDrop" @update:model-value="setCanDropFromControl">
                  <TabsList id="droppable-can-drop">
                    <TabsTrigger
                        v-for="canDrop in canDropOptions"
                        :key="canDrop"
                        :value="canDrop"
                        class="capitalize"
                    >
                      {{ canDrop }}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <!-- Drag Threshold -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="droppable-drag-threshold">Drag Threshold</Label>
                <Input
                    id="droppable-drag-threshold"
                    type="number"
                    min="0"
                    class="w-20"
                    :model-value="dragThreshold"
                    @update:model-value="setDragThreshold"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
