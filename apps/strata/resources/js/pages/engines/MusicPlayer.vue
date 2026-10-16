<script setup lang="ts">
import { MusicPlayer } from 'workspace-packages/ui/music-player'
import type { AudioConfig } from 'workspace-packages/ui-engines/audio'
import { computed, ref } from 'vue'
import exampleArtwork from '@assets/img-1080x1080.png?url'
import exampleAudio from '@assets/music.mp3?url'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
import { Card, CardContent } from "workspace-packages/ui/card"
import { Input } from 'workspace-packages/ui/input'
import { Label } from 'workspace-packages/ui/label'
import { Tabs, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs'

const exampleSources = [
  {src: exampleAudio, type: 'audio/mpeg'},
]

const exampleArtworkItems = [
  {src: exampleArtwork, sizes: '1080x1080', type: 'image/png'},
]

const booleanOptions = ['true', 'false'] as const
const audioId = ref('music-player-stroll')
const sourceSrc = ref(exampleAudio)
const sourceType = ref('audio/mpeg')
const selectedAutoplay = ref<(typeof booleanOptions)[number]>('false')
const selectedLoop = ref<(typeof booleanOptions)[number]>('false')
const selectedKeyboardShortcuts = ref<(typeof booleanOptions)[number]>('true')
const keyboardSeekStep = ref(5)
const keyboardVolumeStep = ref(0.05)
const mediaSessionTitle = ref('Stroll')
const mediaSessionArtist = ref('massobeats')
const mediaSessionAlbum = ref('RF Beats')
const artworkSrc = ref(exampleArtwork)
const artworkSizes = ref('1080x1080')
const artworkType = ref('image/png')
const selectedPitchShift = ref<(typeof booleanOptions)[number]>('false')
const selectedWatchProgress = ref<(typeof booleanOptions)[number]>('false')
const watchProgressSaveInterval = ref(1000)
const selectedPersistSettings = ref<(typeof booleanOptions)[number]>('false')
const fullPlayerConfig = computed<Partial<AudioConfig>>(() => ({
  audioId: audioId.value,
  autoplay: selectedAutoplay.value === 'true',
  loop: selectedLoop.value === 'true',
  sources: [
    {
      src: sourceSrc.value,
      type: sourceType.value || undefined,
    },
  ],
  keyboardShortcuts: selectedKeyboardShortcuts.value === 'true',
  keyboardSeekStep: keyboardSeekStep.value,
  keyboardVolumeStep: keyboardVolumeStep.value,
  mediaSession: {
    title: mediaSessionTitle.value,
    artist: mediaSessionArtist.value,
    album: mediaSessionAlbum.value,
    artwork: [
      {
        src: artworkSrc.value,
        sizes: artworkSizes.value || undefined,
        type: artworkType.value || undefined,
      },
    ],
  },
  pitchShift: selectedPitchShift.value === 'true',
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

function setLoopFromControl(value: unknown) {
  selectedLoop.value = parseBooleanOption(value, selectedLoop.value)
}

function setKeyboardShortcutsFromControl(value: unknown) {
  selectedKeyboardShortcuts.value = parseBooleanOption(value, selectedKeyboardShortcuts.value)
}

function setPitchShiftFromControl(value: unknown) {
  selectedPitchShift.value = parseBooleanOption(value, selectedPitchShift.value)
}

function setWatchProgressFromControl(value: unknown) {
  selectedWatchProgress.value = parseBooleanOption(value, selectedWatchProgress.value)
}

function setPersistSettingsFromControl(value: unknown) {
  selectedPersistSettings.value = parseBooleanOption(value, selectedPersistSettings.value)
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
    <ComponentHeaderTitle>Music Player</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Transport, seek, volume, speed, and pitch — in three sizes via the <code>size</code> prop.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Full -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Full</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <Card class="w-full p-4">
          <MusicPlayer
              size="full"
              title="Stroll"
              artist="massobeats"
              album="RF Beats"
              :sources="exampleSources"
              :artwork="exampleArtworkItems"
              :config="fullPlayerConfig"
          />
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Params -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Params</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <Card>
          <CardContent>

            <!-- Audio Id -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-audio-id">Audio Id</Label>
              <Input
                  id="music-player-audio-id"
                  class="w-80"
                  :model-value="audioId"
                  @update:model-value="audioId = String($event)"
              />
            </div>

            <!-- Source -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-source-src">Source</Label>
              <div class="flex items-center gap-2">
                <Input
                    id="music-player-source-src"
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
              <Label for="music-player-autoplay">Autoplay</Label>
              <Tabs :model-value="selectedAutoplay" @update:model-value="setAutoplayFromControl">
                <TabsList id="music-player-autoplay">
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
              <Label for="music-player-loop">Loop</Label>
              <Tabs :model-value="selectedLoop" @update:model-value="setLoopFromControl">
                <TabsList id="music-player-loop">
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
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-keyboard-shortcuts">Keyboard Shortcuts</Label>
              <Tabs
                  :model-value="selectedKeyboardShortcuts"
                  @update:model-value="setKeyboardShortcutsFromControl"
              >
                <TabsList id="music-player-keyboard-shortcuts">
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
              <Label for="music-player-keyboard-seek-step">Keyboard Seek Step</Label>
              <Input
                  id="music-player-keyboard-seek-step"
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
              <Label for="music-player-keyboard-volume-step">Keyboard Volume Step</Label>
              <Input
                  id="music-player-keyboard-volume-step"
                  type="number"
                  min="0.01"
                  max="1"
                  step="0.01"
                  class="w-24"
                  :model-value="keyboardVolumeStep"
                  @update:model-value="setKeyboardVolumeStep"
              />
            </div>

            <!-- Media Session -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-media-title">Media Session</Label>
              <div class="grid grid-cols-3 gap-2">
                <Input
                    id="music-player-media-title"
                    class="w-40"
                    :model-value="mediaSessionTitle"
                    @update:model-value="mediaSessionTitle = String($event)"
                />
                <Input
                    aria-label="Media session artist"
                    class="w-40"
                    :model-value="mediaSessionArtist"
                    @update:model-value="mediaSessionArtist = String($event)"
                />
                <Input
                    aria-label="Media session album"
                    class="w-40"
                    :model-value="mediaSessionAlbum"
                    @update:model-value="mediaSessionAlbum = String($event)"
                />
              </div>
            </div>

            <!-- Media Session Artwork -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-artwork-src">Media Session Artwork</Label>
              <div class="grid grid-cols-[minmax(0,1fr)_8rem_8rem] gap-2">
                <Input
                    id="music-player-artwork-src"
                    class="w-80"
                    :model-value="artworkSrc"
                    @update:model-value="artworkSrc = String($event)"
                />
                <Input
                    aria-label="Artwork sizes"
                    :model-value="artworkSizes"
                    @update:model-value="artworkSizes = String($event)"
                />
                <Input
                    aria-label="Artwork type"
                    :model-value="artworkType"
                    @update:model-value="artworkType = String($event)"
                />
              </div>
            </div>

            <!-- Pitch Shift -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-pitch-shift">Pitch Shift</Label>
              <Tabs :model-value="selectedPitchShift" @update:model-value="setPitchShiftFromControl">
                <TabsList id="music-player-pitch-shift">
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

            <!-- Watch Progress -->
            <div class="flex items-center gap-2 justify-between">
              <Label for="music-player-watch-progress">Watch Progress</Label>
              <Tabs
                  :model-value="selectedWatchProgress"
                  @update:model-value="setWatchProgressFromControl"
              >
                <TabsList id="music-player-watch-progress">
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
              <Label for="music-player-watch-progress-save-interval">Watch Progress Save Interval</Label>
              <Input
                  id="music-player-watch-progress-save-interval"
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
              <Label for="music-player-persist-settings">Persist Settings</Label>
              <Tabs
                  :model-value="selectedPersistSettings"
                  @update:model-value="setPersistSettingsFromControl"
              >
                <TabsList id="music-player-persist-settings">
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

    <!-- Compact -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Compact</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <Card class="w-fit p-4">
          <MusicPlayer
              size="compact"
              title="Stroll"
              artist="massobeats"
              album="RF Beats"
              :sources="exampleSources"
              :artwork="exampleArtworkItems"
          />
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Square -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Square</ComponentItemSectionTitle>
      <ComponentItemSectionExample variant="bare">
        <Card class="w-fit p-4">
          <MusicPlayer
              size="square"
              title="Stroll"
              artist="massobeats"
              album="RF Beats"
              :sources="exampleSources"
              :artwork="exampleArtworkItems"
          />
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
