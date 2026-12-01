<script setup lang="ts">
import SiteSettingsPopover from '@components/SiteSettingsPopover.vue'
import {useSiteSettings} from '@composables/useSiteSettings'
import {computed, onActivated, onDeactivated, onMounted, onUnmounted, ref} from 'vue'
import {CircleAlert, Clapperboard, Download, KeyRound, Trash2, Video} from '@lucide/vue'
import {Button} from 'workspace-packages/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog'
import {Field, FieldLabel} from 'workspace-packages/ui/field'
import {Grid} from 'workspace-packages/ui/grid'
import {Input} from 'workspace-packages/ui/input'
import {NativeSelect, NativeSelectOption} from 'workspace-packages/ui/native-select'
import {Slider} from 'workspace-packages/ui/slider'
import {Textarea} from 'workspace-packages/ui/textarea'
import {VideoPlayer} from 'workspace-packages/ui/video-player'
import HistoryVideo from '@components/comfyui/HistoryVideo.vue'
import FrameEditor from '@components/comfyui/FrameEditor.vue'
import DownloadErrorTooltip from '@components/media/DownloadErrorTooltip.vue'
import {useDownloadAction} from '@composables/useDownloadAction'
import {KEY_COMFY_API, KEY_COMFY_RUN_PREFIX} from '@/config/storage-keys'
import {getVideo, listRuns, migrateComfyHistory, requestRunDeletion} from '@repositories/comfyui-repository'
import {prepareRun, processRun} from '@services/comfy-cloud-service'
import {saveMediaFile} from '@services/media-download-service'
import {frameAtStep, maxClipFrames, minimumFrames, resolutions} from '@services/minimax-workflow'

// region --- Display settings -----------------------------------------------------------------------------------------
const displaySettings = useSiteSettings('comfyui')
// endregion

// region --- Cloud credentials ----------------------------------------------------------------------------------------
const keyDialog = ref(false)
const apiKey = ref('')
const keyDraft = ref('')
const keyError = ref('')

const requestedGeneration = ref<{id?: string} | null>(null)

function openKey(request: {id?: string} | null = null) {
  requestedGeneration.value = request
  keyDraft.value = apiKey.value
  keyError.value = ''
  keyDialog.value = true
}

async function saveKey() {
  try {
    const value = keyDraft.value.trim()
    if (requestedGeneration.value && !value) return
    await chrome.storage.local.setAccessLevel({accessLevel: 'TRUSTED_CONTEXTS'})
    if (value) await chrome.storage.local.set({[KEY_COMFY_API]: value})
    else await chrome.storage.local.remove(KEY_COMFY_API)
    localStorage.removeItem(KEY_COMFY_API)
    apiKey.value = value
    keyDialog.value = false
    if (requestedGeneration.value) {
      const {id} = requestedGeneration.value
      requestedGeneration.value = null
      void generate(id)
    }
  } catch {
    keyError.value = 'Could not save the API key on this device.'
  }
}
// endregion

// region --- Generation settings --------------------------------------------------------------------------------------
const frames = ref<{id: string; file: File; step: number; preview: string}[]>([])
const duration = ref(6)
const quality = ref(0.6)
const prompt = ref('')
const clips = computed(() => Math.max(0, frames.value.length - 1))
const clipLengths = computed(() => frames.value.slice(1).map((frame, index) =>
  frameAtStep(frame.step) - frameAtStep(frames.value[index].step)))
const ready = computed(() => clips.value > 0 && clipLengths.value.every(length => length >= minimumFrames))
const stretched = computed(() => clipLengths.value.some(length => length > maxClipFrames))
// endregion

// region --- Generation history ---------------------------------------------------------------------------------------
const history = ref<Awaited<ReturnType<typeof listRuns>>>([])
const videos = computed(() => history.value.filter(run => run.status === 'complete'))
const unfinished = computed(() => history.value.filter(run => run.status !== 'complete'))
const player = ref<HTMLElement>()
let historyVersion = 0
const selected = ref('')
const preview = ref('')
const error = ref('')
const visible = ref(true)
const videoDownload = useDownloadAction<string>()
const videoSources = computed(() => [{src: preview.value, type: 'video/mp4'}])
onActivated(() => { visible.value = true })
onDeactivated(() => { visible.value = false })
let previewVersion = 0

async function refresh() {
  const version = ++historyVersion
  const runs = await listRuns()
  if (version !== historyVersion) return
  history.value = runs.filter(run => run.status === 'deleting' || !run.expiresAt || run.expiresAt > Date.now())
  if (selected.value && !videos.value.some(run => run.id === selected.value)) {
    previewVersion++
    URL.revokeObjectURL(preview.value)
    preview.value = ''
    selected.value = ''
  }
}

async function view(id: string, fromHistory = false) {
  const version = ++previewVersion
  try {
    const blob = await getVideo(id)
    if (version !== previewVersion) return
    if (!videos.value.some(run => run.id === id)) return
    if (!blob) throw new Error('The local video is unavailable.')
    error.value = ''
    if (preview.value) URL.revokeObjectURL(preview.value)
    preview.value = URL.createObjectURL(blob)
    selected.value = id
    if (fromHistory) player.value?.scrollIntoView({block: 'center'})
  } catch (failure) {
    if (version === previewVersion) error.value = failure instanceof Error ? failure.message : 'Could not open the video.'
  }
}

function saveSelectedVideo() {
  const id = selected.value
  if (!id) return

  return videoDownload.run(id, async () => {
    const blob = await getVideo(id)
    if (!blob?.size) throw new Error('The saved video file is unavailable.')

    const url = URL.createObjectURL(blob)
    try {
      await saveMediaFile(url, `MiniMax-H3-${id}.mp4`)
    } finally {
      URL.revokeObjectURL(url)
    }
  })
}

async function deleteGeneration(id: string) {
  try {
    await requestRunDeletion(id)
    error.value = ''
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : 'Could not delete this generation.'
  }
}

function historyChanged(changes: Record<string, chrome.storage.StorageChange>, area: string) {
  if (area === 'local' && KEY_COMFY_API in changes) apiKey.value = changes[KEY_COMFY_API].newValue ?? ''
  if (area === 'local' && Object.keys(changes).some(key => key.startsWith(KEY_COMFY_RUN_PREFIX))) {
    void refresh().catch(failure => { error.value = failure.message })
  }
}

onMounted(async () => {
  chrome.storage.onChanged.addListener(historyChanged)
  try {
    await chrome.storage.local.setAccessLevel({accessLevel: 'TRUSTED_CONTEXTS'})
    const saved = await chrome.storage.local.get(KEY_COMFY_API)
    const legacyKey = localStorage.getItem(KEY_COMFY_API)
    apiKey.value = saved[KEY_COMFY_API] ?? legacyKey ?? ''
    if (legacyKey) {
      if (!saved[KEY_COMFY_API]) await chrome.storage.local.set({[KEY_COMFY_API]: legacyKey})
      localStorage.removeItem(KEY_COMFY_API)
    }
    await migrateComfyHistory()
    await refresh()
    if (videos.value.length) await view(videos.value[0].id)
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : 'Could not load video history.'
  }
})
onUnmounted(() => {
  historyVersion++
  previewVersion++
  chrome.storage.onChanged.removeListener(historyChanged)
  if (preview.value) URL.revokeObjectURL(preview.value)
})
// endregion

// region --- Cloud generation -----------------------------------------------------------------------------------------
const busy = ref(false)
const activeRun = ref('')
const status = ref('')
const controller = new AbortController()
onUnmounted(() => controller.abort())

async function generate(id?: string) {
  if (busy.value) return
  if (!apiKey.value) return openKey({id})
  busy.value = true
  error.value = ''
  const key = apiKey.value
  const progress = (message: string) => { status.value = message }
  try {
    const runId = id ?? await prepareRun({
      frames: frames.value.map(frame => ({file: frame.file, tick: frameAtStep(frame.step)})),
      prompt: prompt.value, duration: duration.value, quality: quality.value,
    }, key, controller.signal, progress)
    activeRun.value = runId
    await refresh()
    await processRun(runId, key, controller.signal, progress)
    await refresh()
    if (!controller.signal.aborted) await view(runId)
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : 'Generation could not be completed.'
  } finally {
    void refresh().catch(failure => { error.value = failure.message })
    busy.value = false
    activeRun.value = ''
    status.value = ''
  }
}
// endregion
</script>

<template>
  <main class="mx-auto grid max-w-7xl gap-8 px-5 py-8 text-foreground sm:px-10 sm:py-12">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <div class="grid gap-1">
        <span class="text-sm text-foreground-muted">ComfyUI</span>
        <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">MiniMax H3 <span class="font-normal text-foreground-muted">Image to video</span></h1>
      </div>
      <div class="flex gap-2">
        <SiteSettingsPopover :rows="displaySettings"/>
        <Button variant="outline" @click="openKey()"><KeyRound/> API key</Button>
      </div>
    </header>

    <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(17rem,2fr)]">
      <div class="grid min-w-0 gap-6 rounded-xl border border-border bg-card p-4 sm:p-6">
        <FrameEditor v-model="frames" :duration="duration"/>
        <Field orientation="vertical">
          <FieldLabel for="comfy-prompt">Prompt</FieldLabel>
          <Textarea id="comfy-prompt" v-model="prompt" rows="3" placeholder="Describe the motion, camera, and sound between keyframes."/>
        </Field>
        <div class="grid items-start gap-5 sm:grid-cols-2">
          <Field orientation="vertical">
            <FieldLabel for="comfy-resolution">Resolution</FieldLabel>
            <NativeSelect id="comfy-resolution" v-model="quality">
              <NativeSelectOption v-for="[mp, label] in resolutions" :key="mp" :value="mp">{{ label }}p · {{ mp }} MP</NativeSelectOption>
            </NativeSelect>
          </Field>
          <Field orientation="vertical">
            <FieldLabel for="comfy-duration-thumb" id="comfy-duration">Duration · {{ duration }}s</FieldLabel>
            <Slider class="my-3" :model-value="[duration]" :min="1" :max="30" :step="1" :thumb-attrs="{id: 'comfy-duration-thumb', 'aria-labelledby': 'comfy-duration', 'aria-valuetext': duration + ' seconds'}" @update:model-value="v => { if (v?.length) duration = v[0] }"/>
          </Field>
        </div>
        <p v-if="stretched" class="text-sm text-foreground-muted">Intervals over 14.38s stretch the generated motion and audio to fit. Add an intermediate image for another generation.</p>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <span class="text-sm text-foreground-muted">{{ clips }} cloud {{ clips === 1 ? 'job' : 'jobs' }} · {{ duration }}s video</span>
          <Button variant="primary" :disabled="!ready || busy" :loading="busy" @click="generate()"><Clapperboard/> Generate video</Button>
        </div>
        <p v-if="status" role="status" class="text-sm">{{ status }}</p>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
      </div>

      <section ref="player" class="grid min-w-0 gap-3">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold">Video</h2>
          <DownloadErrorTooltip v-if="preview" :message="videoDownload.errors.get(selected)">
            <Button type="button" variant="ghost" size="sm" :loading="videoDownload.pending.has(selected)" @click="saveSelectedVideo">
              <CircleAlert v-if="videoDownload.errors.has(selected)" aria-hidden="true"/>
              <Download v-else aria-hidden="true"/>
              Save MP4
            </Button>
          </DownloadErrorTooltip>
        </div>
        <span role="status" class="sr-only">{{ videoDownload.errors.get(selected) }}</span>
        <VideoPlayer v-if="visible && preview" :key="selected" :player-id="'comfy-' + selected" title="MiniMax H3" :sources="videoSources"/>
        <div v-else class="grid aspect-video place-content-center justify-items-center gap-2 rounded-xl border border-border bg-surface text-sm text-foreground-muted"><Video class="size-6"/> Your generated video appears here.</div>
      </section>
    </div>

    <section v-if="displaySettings.showHistory.setting.value" aria-labelledby="comfy-history" class="grid gap-4 border-t border-border pt-6">
      <header class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="comfy-history" class="text-lg font-semibold">History</h2>
        <p class="text-xs text-foreground-muted">Videos and their Comfy Cloud assets are scheduled for deletion after 48 hours.</p>
      </header>
      <Grid v-if="videos.length" item-size="lg">
        <HistoryVideo v-for="run in videos" :key="run.id" :run="run" :show-references="displaySettings.showReferences.setting.value" :selected="selected === run.id" @play="id => view(id, true)" @delete="deleteGeneration"/>
      </Grid>
      <p v-else class="text-sm text-foreground-muted">Finished videos appear here.</p>

      <ul v-if="unfinished.length" class="divide-y divide-border">
        <li v-for="run in unfinished" :key="run.id" class="flex items-center justify-between gap-4 py-3">
          <div class="min-w-0">
            <p v-if="run.status === 'deleting'" class="text-sm font-medium">Cloud deletion pending · {{ new Date(run.created).toLocaleString() }}</p>
            <p v-else class="truncate text-sm font-medium">{{ run.prompt || 'MiniMax H3' }} · {{ run.duration }}s · {{ run.quality }} MP</p>
            <p class="text-xs text-foreground-muted">{{ activeRun === run.id ? status : run.error || (run.status === 'deleting' ? 'Removing cloud assets…' : run.clips.some(clip => clip.submitting) ? 'Check Comfy Cloud for the submitted job.' : 'Resume to finish this video.') }}</p>
          </div>
          <Button v-if="run.status !== 'deleting' && activeRun !== run.id" variant="ghost" size="icon-sm" title="Delete locally and from Comfy Cloud" aria-label="Delete this generation locally and from Comfy Cloud" @click="deleteGeneration(run.id)"><Trash2/></Button>
          <Button v-if="run.status === 'deleting' && run.error" variant="outline" size="sm" @click="deleteGeneration(run.id)">Retry deletion</Button>
          <Button v-if="run.status === 'pending' && activeRun !== run.id && !run.clips.some(clip => clip.submitting)" variant="outline" size="sm" :disabled="busy" @click="generate(run.id)">Resume</Button>
        </li>
      </ul>
    </section>

    <Dialog v-model:open="keyDialog">
      <DialogContent class="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>ComfyUI API key</DialogTitle>
          <DialogDescription>Use your Comfy Cloud key. Blackbox saves it on this device.</DialogDescription>
        </DialogHeader>
        <form class="grid gap-4" @submit.prevent="saveKey">
          <Field orientation="vertical"><FieldLabel for="comfy-api-key">API key</FieldLabel><Input id="comfy-api-key" v-model="keyDraft" type="password" autocomplete="off" spellcheck="false"/></Field>
          <p v-if="keyError" role="alert" class="text-sm text-destructive">{{ keyError }}</p>
          <Button type="submit" class="justify-self-end" :disabled="!!requestedGeneration && !keyDraft.trim()">
            {{ requestedGeneration ? (requestedGeneration.id ? 'Save and resume' : 'Save and generate') : 'Save key' }}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  </main>
</template>
