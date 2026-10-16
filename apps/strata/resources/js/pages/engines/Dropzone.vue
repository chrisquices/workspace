<script setup lang="ts">
import type {ComponentPublicInstance} from "vue"
import type {DropzoneEngine, DropzoneError} from "workspace-packages/ui-engines/dropzone"
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef} from "vue"
import {File as FileIcon, Image as ImageIcon, Upload, X} from "@lucide/vue"
import {createDropzone} from "workspace-packages/ui-engines/dropzone"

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
import {Grid, GridItem, GridItemContent, GridItemLabel} from "workspace-packages/ui/grid"
import {Input} from "workspace-packages/ui/input"
import {Label} from "workspace-packages/ui/label"
import {Tabs, TabsList, TabsTrigger} from "workspace-packages/ui/tabs"
import {TruncateMiddle} from "workspace-packages/ui/truncate-middle"

type CardRef = ComponentPublicInstance & { element?: HTMLElement | null }

const booleanOptions = ["true", "false"] as const
const acceptValue = ref(".jpg, .jpeg, .png, .webp, .gif, .mp4, .mov")
const excludeValue = ref(".txt")
const minSize = ref(0)
const maxSize = ref(25 * 1024 * 1024)
const maxFiles = ref(12)
const maxTotalSize = ref(0)
const selectedMultiple = ref<(typeof booleanOptions)[number]>("true")
const selectedOpenOnClick = ref<(typeof booleanOptions)[number]>("true")
const selectedDisabled = ref<(typeof booleanOptions)[number]>("false")
const selectedDedupe = ref<(typeof booleanOptions)[number]>("true")
const selectedVideoPreview = ref<(typeof booleanOptions)[number]>("true")

const dropzoneTarget = ref<CardRef | null>(null)
const engine = shallowRef<DropzoneEngine | null>(null)
const thumbnails = shallowRef(new Map<File, string | null>())
const videoPreviews = shallowRef(new Map<File, string | null>())
const errors = ref<DropzoneError[]>([])

const state = computed(() => engine.value?.getState())
const files = computed(() => state.value?.files.map(function (entry) { return entry.file }) ?? [])
const acceptedTypes = computed(() => parseExtensionList(acceptValue.value) ?? [])

onMounted(() => {
  createDropzoneEngine()
})

onBeforeUnmount(() => {
  engine.value?.destroy()
})

function createDropzoneEngine() {
  const element = dropzoneTarget.value?.element

  if (!element) return

  engine.value?.destroy()
  thumbnails.value = new Map()
  videoPreviews.value = new Map()

  engine.value = createDropzone({
    element: element,
    config: {
      accept: parseExtensionList(acceptValue.value),
      exclude: parseExtensionList(excludeValue.value),
      minSize: optionalPositiveNumber(minSize.value),
      maxSize: optionalPositiveNumber(maxSize.value),
      maxFiles: optionalPositiveInteger(maxFiles.value),
      maxTotalSize: optionalPositiveNumber(maxTotalSize.value),
      multiple: selectedMultiple.value === "true",
      openOnClick: selectedOpenOnClick.value === "true",
      disabled: selectedDisabled.value === "true",
      dedupe: selectedDedupe.value === "true",
      videoPreview: selectedVideoPreview.value === "true",
      onChange() {
        triggerRef(engine)
        syncPreviews()
      },
      onError(error) {
        errors.value = [error, ...errors.value].slice(0, 3)
      },
    },
  })
}

function syncPreviews() {
  const dropzone = engine.value
  if (!dropzone) return

  const nextThumbnails = new Map<File, string | null>()
  const nextVideoPreviews = new Map<File, string | null>()

  for (const file of files.value) {
    if (selectedVideoPreview.value === "true" && file.type.startsWith("video/")) {
      nextVideoPreviews.set(file, videoPreviews.value.get(file) ?? dropzone.createVideoPreview(file))
      continue
    }

    nextThumbnails.set(file, thumbnails.value.get(file) ?? null)

    if (!thumbnails.value.has(file)) {
      dropzone.createThumbnail(file).then((url) => {
        if (!files.value.includes(file)) return

        const updatedThumbnails = new Map(thumbnails.value)
        updatedThumbnails.set(file, url)
        thumbnails.value = updatedThumbnails
      })
    }
  }

  thumbnails.value = nextThumbnails
  videoPreviews.value = nextVideoPreviews
}

function formatBytes(bytes: number) {
  const units = ["B", "KB", "MB", "GB", "TB"]
  let size = bytes
  let unit = 0

  while (size >= 1024 && unit < units.length - 1) {
    size = size / 1024
    unit++
  }

  return `${Math.round(size * 10) / 10} ${units[unit]}`
}

function parseExtensionList(value: string) {
  const extensions = value
      .split(/[,\s]+/)
      .map(function (extension) {
        return extension.trim()
      })
      .filter(Boolean)
      .map(function (extension) {
        return extension.startsWith(".") ? extension : `.${extension}`
      })

  return extensions.length > 0 ? extensions : undefined
}

function optionalPositiveNumber(value: number) {
  return Number.isFinite(value) && value > 0 ? value : undefined
}

function optionalPositiveInteger(value: number) {
  return Number.isInteger(value) && value > 0 ? value : undefined
}

function fileKind(file: File) {
  if (file.type.startsWith("image/")) return "Image"
  if (file.type.startsWith("video/")) return "Video"
  return file.type || "File"
}

function loopVideoPreview(event: Event) {
  const video = event.currentTarget as HTMLVideoElement

  if (video.currentTime < 5) return

  video.currentTime = 0
  video.play().then(undefined, function () {})
}

function setAccept(value: string | number) {
  acceptValue.value = String(value)
  createDropzoneEngine()
}

function setExclude(value: string | number) {
  excludeValue.value = String(value)
  createDropzoneEngine()
}

function setMinSize(value: string | number) {
  const number = toNonNegativeNumber(value, minSize.value)

  minSize.value = number

  if (maxSize.value > 0 && number > maxSize.value) {
    maxSize.value = number
  }

  createDropzoneEngine()
}

function setMaxSize(value: string | number) {
  maxSize.value = Math.max(toNonNegativeNumber(value, maxSize.value), minSize.value)
  createDropzoneEngine()
}

function setMaxFiles(value: string | number) {
  maxFiles.value = Math.max(Math.trunc(toNonNegativeNumber(value, maxFiles.value)), 1)
  createDropzoneEngine()
}

function setMaxTotalSize(value: string | number) {
  maxTotalSize.value = toNonNegativeNumber(value, maxTotalSize.value)
  createDropzoneEngine()
}

function setMultipleFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedMultiple.value = value as (typeof booleanOptions)[number]
  createDropzoneEngine()
}

function setOpenOnClickFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedOpenOnClick.value = value as (typeof booleanOptions)[number]
  createDropzoneEngine()
}

function setDisabledFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedDisabled.value = value as (typeof booleanOptions)[number]
  createDropzoneEngine()
}

function setDedupeFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedDedupe.value = value as (typeof booleanOptions)[number]
  createDropzoneEngine()
}

function setVideoPreviewFromControl(value: unknown) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return

  selectedVideoPreview.value = value as (typeof booleanOptions)[number]
  createDropzoneEngine()
}

function toNonNegativeNumber(value: string | number, fallback: number) {
  const number = Number(value)

  return Number.isFinite(number) && number >= 0 ? number : fallback
}
</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Dropzone</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A headless dropzone for file picking, drag-and-drop, validation, dedupe, and engine-owned thumbnails.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>
    <ComponentItemSection>
      <ComponentItemSectionTitle>Dropzone JS</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <div class="space-y-4">

          <!-- Dropzone Target -->
          <Card
              ref="dropzoneTarget"
              role="button"
              tabindex="0"
              class="min-h-72 items-center justify-center gap-5 border-dashed p-8 text-center transition-colors"
              :aria-disabled="state?.disabled"
              :class="[
              state?.draggingOver ? 'border-primary bg-primary/10' : 'hover:bg-surface-muted/60',
              state?.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
            ]"
              @keydown.enter.prevent="engine?.openFilePicker()"
              @keydown.space.prevent="engine?.openFilePicker()"
          >
            <div class="flex size-14 items-center justify-center rounded-full border bg-surface-muted text-foreground">
              <Upload class="size-6"/>
            </div>

            <div class="space-y-1">
              <p class="font-medium text-foreground">
                {{
                  state?.disabled ? "File adding is disabled" : state?.draggingOver ? "Drop to add files" : "Drop files here or click to browse"
                }}
              </p>
              <p class="text-sm text-foreground-muted">
                Images and videos. Up to {{ maxFiles }} files, {{ formatBytes(maxSize) }} each.
              </p>
            </div>

            <div class="flex flex-wrap justify-center gap-2">
              <Badge variant="secondary">{{ state?.count ?? 0 }} files</Badge>
              <Badge variant="secondary">{{ formatBytes(state?.totalSize ?? 0) }}</Badge>
              <Badge variant="secondary">{{ acceptedTypes.join(" ") || "Any type" }}</Badge>
            </div>
          </Card>

          <!-- File Previews -->
          <Card v-if="files.length">
            <CardContent>
              <Grid item-size="8rem" gap="sm">
                <GridItem
                    v-for="file in files"
                    :key="`${file.name}-${file.size}-${file.lastModified}`"
                >
                  <GridItemContent aspect="square">
                    <video
                        v-if="videoPreviews.get(file)"
                        :src="videoPreviews.get(file) ?? undefined"
                        :aria-label="file.name"
                        class="size-full object-cover"
                        muted
                        autoplay
                        playsinline
                        preload="metadata"
                        @timeupdate="loopVideoPreview"
                    />
                    <img
                        v-else-if="thumbnails.get(file)"
                        :src="thumbnails.get(file) ?? undefined"
                        :alt="file.name"
                        class="size-full object-cover"
                        draggable="false"
                    >
                    <div v-else class="flex size-full items-center justify-center text-foreground-muted">
                      <ImageIcon v-if="file.type.startsWith('image/') || file.type.startsWith('video/')"
                                 class="size-8"/>
                      <FileIcon v-else class="size-8"/>
                    </div>
                  </GridItemContent>

                  <Button
                      variant="ghost"
                      size="icon-sm"
                      class="absolute right-2 top-2 bg-overlay/70 text-foreground hover:bg-overlay"
                      :aria-label="`Remove ${file.name}`"
                      @click="engine?.removeFile(file)"
                  >
                    <X/>
                  </Button>

                  <GridItemLabel>
                    <div class="min-w-0 space-y-1">
                      <TruncateMiddle class="block text-sm font-medium" :end-length="12">
                        {{ file.name }}
                      </TruncateMiddle>
                      <div class="flex items-center justify-between gap-3 text-xs text-foreground-muted">
                        <span>{{ fileKind(file) }}</span>
                        <span>{{ formatBytes(file.size) }}</span>
                      </div>
                    </div>
                  </GridItemLabel>
                </GridItem>
              </Grid>
            </CardContent>
          </Card>

          <!-- Recent Errors -->
          <Card v-if="errors.length">
            <CardContent>
              <div class="space-y-3">
                <div
                    v-for="error in errors"
                    :key="error.id"
                    class="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {{ error.message }}
                </div>
              </div>
            </CardContent>
          </Card>

          <!-- Params -->
          <Card>
            <CardContent>
              <!-- Accept -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-accept">Accept</Label>
                <Input
                    id="dropzone-accept"
                    class="w-80"
                    :model-value="acceptValue"
                    @update:model-value="setAccept"
                />
              </div>

              <!-- Exclude -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-exclude">Exclude</Label>
                <Input
                    id="dropzone-exclude"
                    class="w-80"
                    :model-value="excludeValue"
                    @update:model-value="setExclude"
                />
              </div>

              <!-- Min Size -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-min-size">Min Size</Label>
                <Input
                    id="dropzone-min-size"
                    type="number"
                    min="0"
                    class="w-32"
                    :model-value="minSize"
                    @update:model-value="setMinSize"
                />
              </div>

              <!-- Max Size -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-max-size">Max Size</Label>
                <Input
                    id="dropzone-max-size"
                    type="number"
                    min="0"
                    class="w-32"
                    :model-value="maxSize"
                    @update:model-value="setMaxSize"
                />
              </div>

              <!-- Max Files -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-max-files">Max Files</Label>
                <Input
                    id="dropzone-max-files"
                    type="number"
                    min="1"
                    class="w-32"
                    :model-value="maxFiles"
                    @update:model-value="setMaxFiles"
                />
              </div>

              <!-- Max Total Size -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-max-total-size">Max Total Size</Label>
                <Input
                    id="dropzone-max-total-size"
                    type="number"
                    min="0"
                    class="w-32"
                    :model-value="maxTotalSize"
                    @update:model-value="setMaxTotalSize"
                />
              </div>

              <!-- Multiple -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-multiple">Multiple</Label>
                <Tabs :model-value="selectedMultiple" @update:model-value="setMultipleFromControl">
                  <TabsList id="dropzone-multiple">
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

              <!-- Open On Click -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-open-on-click">Open On Click</Label>
                <Tabs :model-value="selectedOpenOnClick" @update:model-value="setOpenOnClickFromControl">
                  <TabsList id="dropzone-open-on-click">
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

              <!-- Disabled -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-disabled">Disabled</Label>
                <Tabs :model-value="selectedDisabled" @update:model-value="setDisabledFromControl">
                  <TabsList id="dropzone-disabled">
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

              <!-- Dedupe -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-dedupe">Dedupe</Label>
                <Tabs :model-value="selectedDedupe" @update:model-value="setDedupeFromControl">
                  <TabsList id="dropzone-dedupe">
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

              <!-- Video Preview -->
              <div class="flex items-center gap-2 justify-between">
                <Label for="dropzone-video-preview">Video Preview</Label>
                <Tabs :model-value="selectedVideoPreview" @update:model-value="setVideoPreviewFromControl">
                  <TabsList id="dropzone-video-preview">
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
