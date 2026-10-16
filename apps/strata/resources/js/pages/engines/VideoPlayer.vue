<script setup lang="ts">
import type {VideoCaption, VideoConfig, VideoSource} from 'workspace-packages/ui-engines/video'
import {VideoPlayer} from 'workspace-packages/ui/video-player'
import {computed, ref} from 'vue'
import exampleArtwork from '@assets/img-1080x1080.png?url'
import exampleCaptionsEn from '@assets/captions-en.vtt?url'
import exampleCaptionsEs from '@assets/captions-es.vtt?url'
import exampleThumbnails from '@assets/video-thumbs.vtt?url'
import exampleVideo from '@assets/video.mp4'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import {Card, CardContent} from 'workspace-packages/ui/card'
import {Input} from 'workspace-packages/ui/input'
import {Label} from 'workspace-packages/ui/label'
import {Tabs, TabsList, TabsTrigger} from 'workspace-packages/ui/tabs'

const booleanOptions = ['true', 'false'] as const
const videoId = ref('video-player-bunny')
const sourceSrc = ref(exampleVideo)
const sourceType = ref('video/mp4')
const posterSrc = ref('')
const thumbnailsSrc = ref(exampleThumbnails)
const thumbnailScale = ref(0.7)
const selectedCaptions = ref<(typeof booleanOptions)[number]>('true')
const captionEnSrc = ref(exampleCaptionsEn)
const captionEsSrc = ref(exampleCaptionsEs)
const selectedAutoplay = ref<(typeof booleanOptions)[number]>('false')
const selectedAutoplayMuted = ref<(typeof booleanOptions)[number]>('false')
const selectedLoop = ref<(typeof booleanOptions)[number]>('false')
const selectedKeyboardShortcuts = ref<(typeof booleanOptions)[number]>('true')
const keyboardSeekStep = ref(10)
const keyboardVolumeStep = ref(0.05)
const selectedTouchGestures = ref<(typeof booleanOptions)[number]>('true')
const mediaSessionTitle = ref('Big Buck Bunny')
const mediaSessionArtist = ref('Blender Foundation')
const mediaSessionAlbum = ref('Open Movie')
const artworkSrc = ref(exampleArtwork)
const artworkSizes = ref('1080x1080')
const artworkType = ref('image/png')
const selectedWatchProgress = ref<(typeof booleanOptions)[number]>('false')
const watchProgressSaveInterval = ref(1000)
const selectedPersistSettings = ref<(typeof booleanOptions)[number]>('false')

const videoSources = computed<VideoSource[]>(() => [
  {
    src: sourceSrc.value || exampleVideo,
    type: sourceType.value || undefined,
  },
])
const videoCaptions = computed<VideoCaption[]>(() => {
  if (selectedCaptions.value === 'false') return []

  return [
    {
      src: captionEnSrc.value || exampleCaptionsEn,
      language: 'en',
      label: 'English',
      kind: 'captions',
    },
    {
      src: captionEsSrc.value || exampleCaptionsEs,
      language: 'es',
      label: 'Spanish',
      kind: 'subtitles',
    },
  ]
})
const playerConfig = computed<Partial<VideoConfig>>(() => ({
  autoplay: selectedAutoplay.value === 'true',
  autoplayMuted: selectedAutoplayMuted.value === 'true',
  loop: selectedLoop.value === 'true',
  poster: posterSrc.value || undefined,
  thumbnails: thumbnailsSrc.value || undefined,
  thumbnailScale: thumbnailScale.value,
  captions: videoCaptions.value,
  keyboardShortcuts: selectedKeyboardShortcuts.value === 'true',
  keyboardSeekStep: keyboardSeekStep.value,
  keyboardVolumeStep: keyboardVolumeStep.value,
  touchGestures: selectedTouchGestures.value === 'true',
  mediaSession: {
    title: mediaSessionTitle.value,
    artist: mediaSessionArtist.value,
    album: mediaSessionAlbum.value,
    artwork: [
      {
        src: artworkSrc.value || exampleArtwork,
        sizes: artworkSizes.value || undefined,
        type: artworkType.value || undefined,
      },
    ],
  },
  watchProgress: selectedWatchProgress.value === 'true',
  watchProgressSaveInterval: watchProgressSaveInterval.value,
  persistSettings: selectedPersistSettings.value === 'true',
}))

function parseBooleanOption(value: unknown, fallback: (typeof booleanOptions)[number]) {
  if (!booleanOptions.includes(value as (typeof booleanOptions)[number])) return fallback

  return value as (typeof booleanOptions)[number]
}

function setAutoplayFromControl(value: unknown) {
  selectedAutoplay.value = parseBooleanOption(value, selectedAutoplay.value)
}

function setAutoplayMutedFromControl(value: unknown) {
  selectedAutoplayMuted.value = parseBooleanOption(value, selectedAutoplayMuted.value)
}

function setLoopFromControl(value: unknown) {
  selectedLoop.value = parseBooleanOption(value, selectedLoop.value)
}

function setCaptionsFromControl(value: unknown) {
  selectedCaptions.value = parseBooleanOption(value, selectedCaptions.value)
}

function setKeyboardShortcutsFromControl(value: unknown) {
  selectedKeyboardShortcuts.value = parseBooleanOption(value, selectedKeyboardShortcuts.value)
}

function setTouchGesturesFromControl(value: unknown) {
  selectedTouchGestures.value = parseBooleanOption(value, selectedTouchGestures.value)
}

function setWatchProgressFromControl(value: unknown) {
  selectedWatchProgress.value = parseBooleanOption(value, selectedWatchProgress.value)
}

function setPersistSettingsFromControl(value: unknown) {
  selectedPersistSettings.value = parseBooleanOption(value, selectedPersistSettings.value)
}

function setThumbnailScale(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return

  thumbnailScale.value = number
}

function setKeyboardSeekStep(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return

  keyboardSeekStep.value = number
}

function setKeyboardVolumeStep(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return

  keyboardVolumeStep.value = Math.min(number, 1)
}

function setWatchProgressSaveInterval(value: string | number) {
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) return

  watchProgressSaveInterval.value = number
}
</script>

<template>
  <ComponentHeader>
    <ComponentHeaderTitle>Video Player</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Seek, volume, captions, and settings built from the shared theme tokens.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Player -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Player</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <div class="w-full max-w-3xl">
          <VideoPlayer
            :player-id="videoId || 'video-player-bunny'"
            :sources="videoSources"
            :config="playerConfig"
          />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Params -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Params</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <Card class="w-full max-w-3xl">
          <CardContent>

            <!-- Video Id -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-video-id">Video Id</Label>
              <Input
                id="video-player-video-id"
                class="w-80"
                :model-value="videoId"
                @update:model-value="videoId = String($event)"
              />
            </div>

            <!-- Source -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-source-src">Source</Label>
              <div class="flex items-center gap-2">
                <Input
                  id="video-player-source-src"
                  class="w-80"
                  :model-value="sourceSrc"
                  @update:model-value="sourceSrc = String($event)"
                />
                <Input
                  aria-label="Source type"
                  class="w-36"
                  :model-value="sourceType"
                  @update:model-value="sourceType = String($event)"
                />
              </div>
            </div>

            <!-- Autoplay -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-autoplay">Autoplay</Label>
              <Tabs :model-value="selectedAutoplay" @update:model-value="setAutoplayFromControl">
                <TabsList id="video-player-autoplay">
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

            <!-- Autoplay Muted -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-autoplay-muted">Autoplay Muted</Label>
              <Tabs :model-value="selectedAutoplayMuted" @update:model-value="setAutoplayMutedFromControl">
                <TabsList id="video-player-autoplay-muted">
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

            <!-- Loop -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-loop">Loop</Label>
              <Tabs :model-value="selectedLoop" @update:model-value="setLoopFromControl">
                <TabsList id="video-player-loop">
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

            <!-- Poster -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-poster">Poster</Label>
              <Input
                id="video-player-poster"
                class="w-80"
                :model-value="posterSrc"
                @update:model-value="posterSrc = String($event)"
              />
            </div>

            <!-- Thumbnails -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-thumbnails">Thumbnails</Label>
              <div class="flex items-center gap-2">
                <Input
                  id="video-player-thumbnails"
                  class="w-80"
                  :model-value="thumbnailsSrc"
                  @update:model-value="thumbnailsSrc = String($event)"
                />
                <Input
                  aria-label="Thumbnail scale"
                  type="number"
                  min="0.1"
                  step="0.1"
                  class="w-24"
                  :model-value="thumbnailScale"
                  @update:model-value="setThumbnailScale"
                />
              </div>
            </div>

            <!-- Captions -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-captions">Captions</Label>
              <Tabs :model-value="selectedCaptions" @update:model-value="setCaptionsFromControl">
                <TabsList id="video-player-captions">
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

            <!-- Caption Sources -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-caption-en">Caption Sources</Label>
              <div class="grid w-[30rem] grid-cols-2 gap-2">
                <Input
                  id="video-player-caption-en"
                  :model-value="captionEnSrc"
                  @update:model-value="captionEnSrc = String($event)"
                />
                <Input
                  aria-label="Spanish caption source"
                  :model-value="captionEsSrc"
                  @update:model-value="captionEsSrc = String($event)"
                />
              </div>
            </div>

            <!-- Keyboard Shortcuts -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-keyboard-shortcuts">Keyboard Shortcuts</Label>
              <Tabs
                :model-value="selectedKeyboardShortcuts"
                @update:model-value="setKeyboardShortcutsFromControl"
              >
                <TabsList id="video-player-keyboard-shortcuts">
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

            <!-- Keyboard Seek Step -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-keyboard-seek-step">Keyboard Seek Step</Label>
              <Input
                id="video-player-keyboard-seek-step"
                type="number"
                min="0.01"
                step="1"
                class="w-24"
                :model-value="keyboardSeekStep"
                @update:model-value="setKeyboardSeekStep"
              />
            </div>

            <!-- Keyboard Volume Step -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-keyboard-volume-step">Keyboard Volume Step</Label>
              <Input
                id="video-player-keyboard-volume-step"
                type="number"
                min="0.01"
                max="1"
                step="0.01"
                class="w-24"
                :model-value="keyboardVolumeStep"
                @update:model-value="setKeyboardVolumeStep"
              />
            </div>

            <!-- Touch Gestures -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-touch-gestures">Touch Gestures</Label>
              <Tabs :model-value="selectedTouchGestures" @update:model-value="setTouchGesturesFromControl">
                <TabsList id="video-player-touch-gestures">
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

            <!-- Media Session -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-media-title">Media Session</Label>
              <div class="grid w-[30rem] grid-cols-3 gap-2">
                <Input
                  id="video-player-media-title"
                  :model-value="mediaSessionTitle"
                  @update:model-value="mediaSessionTitle = String($event)"
                />
                <Input
                  aria-label="Media session artist"
                  :model-value="mediaSessionArtist"
                  @update:model-value="mediaSessionArtist = String($event)"
                />
                <Input
                  aria-label="Media session album"
                  :model-value="mediaSessionAlbum"
                  @update:model-value="mediaSessionAlbum = String($event)"
                />
              </div>
            </div>

            <!-- Media Session Artwork -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-artwork-src">Media Session Artwork</Label>
              <div class="flex items-center gap-2">
                <Input
                  id="video-player-artwork-src"
                  class="w-64"
                  :model-value="artworkSrc"
                  @update:model-value="artworkSrc = String($event)"
                />
                <Input
                  aria-label="Artwork sizes"
                  class="w-28"
                  :model-value="artworkSizes"
                  @update:model-value="artworkSizes = String($event)"
                />
                <Input
                  aria-label="Artwork type"
                  class="w-28"
                  :model-value="artworkType"
                  @update:model-value="artworkType = String($event)"
                />
              </div>
            </div>

            <!-- Watch Progress -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-watch-progress">Watch Progress</Label>
              <Tabs
                :model-value="selectedWatchProgress"
                @update:model-value="setWatchProgressFromControl"
              >
                <TabsList id="video-player-watch-progress">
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

            <!-- Watch Progress Save Interval -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-watch-progress-save-interval">Watch Progress Save Interval</Label>
              <Input
                id="video-player-watch-progress-save-interval"
                type="number"
                min="0"
                step="100"
                class="w-24"
                :model-value="watchProgressSaveInterval"
                @update:model-value="setWatchProgressSaveInterval"
              />
            </div>

            <!-- Persist Settings -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="video-player-persist-settings">Persist Settings</Label>
              <Tabs
                :model-value="selectedPersistSettings"
                @update:model-value="setPersistSettingsFromControl"
              >
                <TabsList id="video-player-persist-settings">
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
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
