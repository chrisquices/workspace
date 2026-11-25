<script setup lang="ts">
import {computed, onUnmounted, ref, watch} from 'vue'
import {ImagePlus} from '@lucide/vue'
import {useDropzone} from 'workspace-packages/ui-engines/dropzone/vue'
import {Grid} from 'workspace-packages/ui/grid'
import {Button} from 'workspace-packages/ui/button'
import {adjacentStep, timelineStepsPerSecond} from '@services/minimax-workflow'
import FrameCard from './FrameCard.vue'
import FrameTimeline from './FrameTimeline.vue'

type Frame = {id: string; file: File; step: number; preview: string}
const props = defineProps<{duration: number}>()
const frames = defineModel<Frame[]>({required: true})

// region --- Frame intake ---------------------------------------------------------------------------------------------
const root = ref<HTMLElement | null>(null)
const {engine, state, error, openFilePicker} = useDropzone({
  element: root,
  config: {files: {accept: ['.jpg', '.jpeg', '.png', '.webp'], multiple: {enabled: true}}, picker: {openOnClick: {enabled: false}}},
})
const total = computed(() => props.duration * timelineStepsPerSecond)
const latestSteps = computed(() => {
  const latest = Array<number>(frames.value.length).fill(total.value)
  for (let i = latest.length - 2; i >= 0; i--) latest[i] = adjacentStep(latest[i + 1], -1)
  return latest
})
const fits = computed(() => !latestSteps.value.length || latestSteps.value[0] >= 0)

watch(() => state.value?.files, entries => {
  if (!entries) return
  const files = new Set(entries.map(entry => entry.file))
  const existing = frames.value.filter(frame => files.has(frame.file))
  const known = new Set(existing.map(frame => frame.file))
  const added = entries.filter(entry => !known.has(entry.file))
  if (!added.length && existing.length === frames.value.length) return
  frames.value.filter(frame => !files.has(frame.file)).forEach(frame => URL.revokeObjectURL(frame.preview))
  const next = existing.concat(added.map(({file}) => ({id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), step: total.value})))
  if (next.length) next[0].step = 0
  if (added.length && next.length > 1) {
    // Split the last interval on append, preserving earlier edits where space permits.
    const anchor = Math.max(0, existing.length - 2)
    const start = next[anchor].step
    for (let i = anchor + 1; i < next.length; i++) {
      next[i].step = start + Math.round((total.value - start) * (i - anchor) / (next.length - 1 - anchor))
    }
  }
  frames.value = next
  fitTimeline()
})
onUnmounted(() => frames.value.forEach(frame => URL.revokeObjectURL(frame.preview)))
// endregion

// region --- Timeline placement ---------------------------------------------------------------------------------------
function fitTimeline() {
  const sequence = frames.value
  if (sequence.length < 2) return
  sequence[0].step = 0
  sequence[sequence.length - 1].step = total.value
  for (let i = 1; i < sequence.length - 1; i++) {
    sequence[i].step = fits.value
      ? Math.min(latestSteps.value[i], Math.max(adjacentStep(sequence[i - 1].step, 1), sequence[i].step))
      : Math.round(i * total.value / (sequence.length - 1))
  }
}

watch(() => props.duration, (duration, previous) => {
  frames.value.forEach(frame => { frame.step = Math.round(frame.step * duration / previous) })
  fitTimeline()
})

function role(index: number) {
  if (index === 0) return 'First frame'
  return index === frames.value.length - 1 ? 'Last frame' : 'Intermediate frame'
}

function moveFrame(index: number, destination: number, steps = frames.value.map(frame => frame.step)) {
  const sequence = [...frames.value]
  const [frame] = sequence.splice(index, 1)
  sequence.splice(destination, 0, frame)
  frames.value = sequence.map((item, i) => ({...item, step: steps[i]}))
}
// endregion
</script>

<template>
  <section class="grid gap-4">
    <h2 class="text-lg font-semibold">Keyframes</h2>
    <div ref="root" class="grid gap-4 rounded-xl border border-dashed border-border p-4" :class="{'bg-accent': state?.draggingOver}">
      <Grid v-if="frames.length" item-size="8rem" gap="sm">
        <FrameCard v-for="(frame, index) in frames" :key="frame.id" :name="frame.file.name" :preview="frame.preview" :role="role(index)" :index="index" :count="frames.length" @move="moveFrame(index, $event)" @remove="engine?.removeFile(frame.file)"/>
      </Grid>
      <div class="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" @click="openFilePicker"><ImagePlus/> Add images</Button>
        <span class="text-sm text-foreground-muted">{{ frames.length === 0 ? 'Drop images in playback order, starting with the first frame.' : frames.length === 1 ? 'Add the last frame to enable generation.' : 'Add more images to extend the sequence.' }}</span>
      </div>
    </div>
    <p v-if="error" role="alert" class="text-sm text-destructive">{{ error.message }}</p>
    <p v-if="!fits" role="alert" class="text-sm text-destructive">Increase the duration or remove frames. Each interval needs at least five video frames.</p>
    <FrameTimeline v-if="frames.length > 1 && fits" :frames="frames" :duration="duration" @move="moveFrame" @retime="(index, step) => frames[index].step = step"/>
  </section>
</template>
