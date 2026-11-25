<script setup lang="ts">
import {onMounted, onUnmounted, ref} from 'vue'
import {Play, Trash2} from '@lucide/vue'
import {Button} from 'workspace-packages/ui/button'
import {Grid, GridItem, GridItemContent, GridItemLabel} from 'workspace-packages/ui/grid'
import {getReferenceOriginal, getVideo} from '@repositories/comfyui-repository'

type Reference = {name: string; tick: number; thumbnail: string}
type HistoryRun = {id: string; prompt: string; created: number; duration: number; quality: number; thumbnail?: string; references?: Reference[]}

const props = defineProps<{run: HistoryRun; selected: boolean; showReferences: boolean}>()
const emit = defineEmits<{play: [id: string]; delete: [id: string]}>()
const fallback = ref('')
const referenceError = ref('')
let mounted = true

onMounted(async () => {
  if (props.run.thumbnail) return
  const blob = await getVideo(props.run.id)
  if (mounted && blob) fallback.value = URL.createObjectURL(blob)
})
onUnmounted(() => {
  mounted = false
  if (fallback.value) URL.revokeObjectURL(fallback.value)
})

async function downloadReference(reference: Reference, index: number) {
  referenceError.value = ''
  try {
    const url = await getReferenceOriginal(props.run.id, index)
    if (!url) throw new Error('This reference file is no longer available.')
    const link = document.createElement('a')
    link.href = url
    link.download = reference.name
    link.click()
  } catch (error) {
    referenceError.value = error instanceof Error ? error.message : 'Could not open this reference file.'
  }
}
</script>

<template>
  <article class="grid min-w-0 content-start gap-2">
    <div class="relative">
      <GridItem interactive class="aspect-square" :selected="selected" :aria-label="'Play ' + (run.prompt || 'MiniMax H3 video') + ' from ' + new Date(run.created).toLocaleString()" @click="emit('play', run.id)">
        <GridItemContent aspect="square" class="bg-black">
          <img v-if="run.thumbnail" :src="run.thumbnail" alt="" loading="lazy" class="size-full object-contain">
          <video v-else-if="fallback" :src="fallback" muted playsinline preload="auto" class="size-full object-contain"/>
          <span class="absolute right-2 top-2 flex items-center gap-1 rounded bg-black/75 px-2 py-1 text-xs text-white"><Play class="size-3"/>{{ run.duration }}s</span>
        </GridItemContent>
        <GridItemLabel variant="overlay">
          <p class="truncate font-semibold">{{ run.prompt || 'MiniMax H3' }}</p>
          <p class="mt-1">{{ new Date(run.created).toLocaleString() }} · {{ run.quality }} MP</p>
        </GridItemLabel>
      </GridItem>
      <Button variant="destructive" size="icon-sm" class="absolute left-2 top-2" title="Delete locally and from Comfy Cloud" aria-label="Delete this generation locally and from Comfy Cloud" @click="emit('delete', run.id)"><Trash2/></Button>
    </div>

    <Grid v-if="showReferences && run.references?.length" role="group" aria-label="Reference files in timeline order" item-size="3rem" gap="sm" class="flex overflow-x-auto pb-1">
      <GridItem v-for="(reference, index) in run.references" :key="index" interactive class="size-12 shrink-0 rounded-md" :title="reference.name" :aria-label="'Download reference ' + (index + 1) + ': ' + reference.name" @click="downloadReference(reference, index)">
        <GridItemContent aspect="square" class="bg-black">
          <img :src="reference.thumbnail" :alt="reference.name" loading="lazy" class="size-full object-contain">
        </GridItemContent>
      </GridItem>
    </Grid>
    <p v-if="referenceError" role="alert" class="text-xs text-destructive">{{ referenceError }}</p>
  </article>
</template>
