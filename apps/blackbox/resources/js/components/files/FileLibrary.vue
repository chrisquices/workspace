<script setup lang="ts">
import {onMounted, onUnmounted, ref} from 'vue'
import {Copy, File as FileIcon, Plus, Trash2} from '@lucide/vue'
import {toast} from 'vue-sonner'
import {Button} from 'workspace-packages/ui/button'
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger} from 'workspace-packages/ui/context-menu'
import {Field, FieldLabel} from 'workspace-packages/ui/field'
import type {StoredFile} from '@repositories/files-repository'
import {deleteFile, listFiles, saveFile} from '@repositories/files-repository'
import {copyFile, dragFile, isImage} from '@services/file-service'

interface LibraryFile extends StoredFile {
  url: string
  previewUrl?: string
  previewFailed: boolean
}

const fileInput = ref<HTMLInputElement | null>(null)
const files = ref<LibraryFile[]>([])
const loading = ref(true)
const saving = ref(false)
const loadError = ref(false)
const dragDepth = ref(0)
const draggingFile = ref(false)
const deleting = ref(new Set<string>())
let mounted = true

function createEntry(record: StoredFile): LibraryFile {
  const url = URL.createObjectURL(record.file)

  return {
    ...record,
    url,
    previewUrl: isImage(record.file) ? url : undefined,
    previewFailed: false,
  }
}

function releaseEntry(entry: LibraryFile) {
  URL.revokeObjectURL(entry.url)
}

async function loadFiles() {
  loading.value = true
  loadError.value = false

  try {
    const records = await listFiles()

    if (mounted) {
      files.value.forEach(releaseEntry)
      files.value = records.map(createEntry)
    }
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

async function addFiles(selectedFiles: File[]) {
  if (loading.value || saving.value || loadError.value) {
    toast.error('Wait for file storage to be ready, then add your files again.')

    return
  }

  saving.value = true

  try {
    // Store one original at a time without a count, size, type or duplicate filter.
    for (const file of selectedFiles) {
      const record = await saveFile(file)

      if (mounted) {
        files.value.push(createEntry(record))
      }
    }
  } catch {
    toast.error('Could not save all files. Saved files are shown; check available storage and retry the remaining files.')
  } finally {
    saving.value = false
  }
}

function selectFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const selectedFiles = Array.from(input.files ?? [])
  input.value = ''
  void addFiles(selectedFiles)
}

function enterDropzone(event: DragEvent) {
  if (!draggingFile.value && event.dataTransfer?.types.includes('Files')) {
    dragDepth.value += 1
  }
}

function leaveDropzone() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function dropFiles(event: DragEvent) {
  dragDepth.value = 0

  if (!draggingFile.value) {
    void addFiles(Array.from(event.dataTransfer?.files ?? []))
  }
}

function startDrag(event: DragEvent, entry: LibraryFile) {
  draggingFile.value = true
  dragDepth.value = 0
  dragFile(event, entry.file, entry.url)
}

async function copyEntry(entry: LibraryFile) {
  try {
    await copyFile(entry.file)
    toast.success('Copied to clipboard')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not copy this file. Try dragging it instead.')
  }
}

async function removeEntry(entry: LibraryFile) {
  deleting.value.add(entry.id)

  try {
    await deleteFile(entry.id)
    files.value = files.value.filter((file) => file.id !== entry.id)
    releaseEntry(entry)
  } catch {
    toast.error('Could not delete this file. Please try again.')
  } finally {
    deleting.value.delete(entry.id)
  }
}

onMounted(loadFiles)
onUnmounted(() => {
  mounted = false
  files.value.forEach(releaseEntry)
})
</script>

<template>

  <!-- Files -->
  <Field>
    <div class="flex items-center justify-between gap-2">
      <FieldLabel for="chatgpt-automate-files">Files</FieldLabel>

      <!-- Add files -->
      <Button type="button" variant="outline" size="sm" :disabled="loading || saving || loadError" :loading="saving" @click="fileInput?.click()">
        <Plus class="size-4"/>
        Add files
      </Button>
    </div>
    <input id="chatgpt-automate-files" ref="fileInput" type="file" multiple class="hidden" @change="selectFiles">
    <div
      class="min-w-0 rounded-md border border-dashed p-3 transition-colors"
      :class="dragDepth > 0 ? 'border-ring bg-accent/20' : 'border-border'"
      :aria-busy="loading || saving"
      @dragenter.prevent="enterDropzone"
      @dragover.prevent
      @dragleave.prevent="leaveDropzone"
      @drop.prevent.stop="dropFiles"
    >
      <p v-if="loading" role="status" class="py-4 text-center text-sm text-foreground-muted">Loading files…</p>
      <div v-else-if="loadError" class="grid justify-items-center gap-2 py-2">
        <p role="alert" class="text-center text-sm text-foreground-muted">Could not load your saved files.</p>

        <!-- Retry -->
        <Button type="button" variant="outline" size="sm" @click="loadFiles">Retry</Button>
      </div>
      <p v-else-if="!files.length" class="py-4 text-center text-sm text-foreground-muted">Drop files here or add them above.</p>
      <div v-else class="grid max-h-64 grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2 overflow-y-auto">
        <ContextMenu v-for="entry in files" :key="entry.id">
          <ContextMenuTrigger as-child>
            <button
              type="button"
              draggable="true"
              :aria-label="`File: ${entry.file.name}`"
              :title="entry.file.name"
              :disabled="deleting.has(entry.id)"
              class="min-w-0 cursor-grab overflow-hidden rounded-md border border-border bg-background text-left outline-none hover:bg-accent/20 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:opacity-50"
              @dragstart="startDrag($event, entry)"
              @dragend="draggingFile = false"
            >
              <div class="flex aspect-square items-center justify-center overflow-hidden bg-accent/10">
                <img v-if="entry.previewUrl && !entry.previewFailed" :src="entry.previewUrl" :alt="entry.file.name" loading="lazy" draggable="false" class="size-full object-contain" @error="entry.previewFailed = true">
                <FileIcon v-else class="size-8 text-foreground-muted" aria-hidden="true"/>
              </div>
              <span class="block truncate px-2 py-1.5 text-xs">{{ entry.file.name }}</span>
            </button>
          </ContextMenuTrigger>
          <ContextMenuContent class="w-36">

            <!-- Copy -->
            <ContextMenuItem :disabled="deleting.has(entry.id)" @select="copyEntry(entry)">
              <Copy/>
              Copy
            </ContextMenuItem>

            <!-- Delete -->
            <ContextMenuItem variant="destructive" :disabled="deleting.has(entry.id)" @select="removeEntry(entry)">
              <Trash2/>
              Delete
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      </div>
    </div>
    <p class="text-xs text-foreground-muted">Saved on this device. Drag into ChatGPT, or right-click to copy or delete.</p>
  </Field>
</template>
