<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
} from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import CodeEditor from '@/components/CodeEditor.vue'
import { Button } from 'workspace-packages/ui/button'
import {
  ChevronDown,
  FileCode2,
  FolderOpen,
  PanelLeft,
  Play,
  RotateCw,
  Square,
  Terminal,
  Globe,
} from '@lucide/vue'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from 'workspace-packages/ui/resizable'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from 'workspace-packages/ui/collapsible'
import { ScrollArea } from 'workspace-packages/ui/scroll-area'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import { Input } from 'workspace-packages/ui/input'
import { Card } from 'workspace-packages/ui/card'
import { Tree } from 'workspace-packages/ui/tree'
import {
  Capsule,
  type CapsuleInput,
  type CapsuleProgress,
  type ProjectFile,
} from '../../../capsule'
import { Progress } from 'workspace-packages/ui/progress'
import { Spinner } from 'workspace-packages/ui/spinner'
import { fileText, projectFileTree } from '@/lib/project'
import { defaultEnvironment, environments, getEnvironment } from '../../../capsule/environments'
import { canRun, createProject, editorLanguage } from '../../../capsule/environment'
import { connectPreview, type PreviewConnection } from '../../../capsule/preview'
import type { CapsulePreview } from '../../../capsule/types'
import { validateFiles } from '../../../capsule/project'
import { projectStorage } from '@/lib/project-storage'

defineOptions({ name: 'EditorPage' })

let capsule: Capsule | undefined
let mounted = true
const environment = shallowRef(defaultEnvironment)
const selectedEnvironmentId = ref(defaultEnvironment.id)
const desktopQuery = window.matchMedia?.('(min-width: 1024px)')
const desktopLayout = ref(desktopQuery?.matches ?? true)
const filesOpen = ref(desktopLayout.value)
const terminalOpen = ref(true)
const supportsPreview = computed(() =>
  Object.values(environment.value.actions ?? {}).some((action) => action.preview),
)
function updateLayout(event: MediaQueryListEvent) {
  desktopLayout.value = event.matches
}
const preferenceLoaded = ref(false)
const switching = ref(false)
let activePreference: string | undefined
const attempt = ref(0)
const preparation = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle')
const editorReady = ref(false)
const runtimeReady = ref(false)
const projectReady = ref(false)
const restoreFailed = ref(false)
const progress = ref<CapsuleProgress>({ phase: 'preparing' })
const ready = computed(() => preparation.value === 'ready')
const percentage = computed(() => {
  if (runtimeReady.value) return null
  const current = progress.value
  if (current.phase !== 'downloading' || current.totalBytes === null || current.percent === null)
    return null
  return Number.isFinite(current.percent)
    ? Math.floor(Math.max(0, Math.min(100, current.percent)))
    : null
})
const preparationLabel = computed(() => {
  if (runtimeReady.value)
    return projectReady.value ? 'Preparing your editor' : 'Restoring your project'
  if (progress.value.phase === 'downloading') return `Downloading ${environment.value.name}`
  if (progress.value.phase === 'starting') return `Starting ${environment.value.name}`
  return 'Preparing your environment'
})

function revealWhenReady() {
  if (
    mounted &&
    preparation.value === 'loading' &&
    projectReady.value &&
    (editorReady.value || selectedText.value === undefined) &&
    runtimeReady.value
  ) {
    preparation.value = 'ready'
    status.value = 'Ready'
  }
}

function editorLoaded() {
  if (preparation.value !== 'loading') return
  editorReady.value = true
  revealWhenReady()
}

function preparationFailed() {
  if (!mounted || preparation.value !== 'loading') return
  preparation.value = 'failed'
  capsule?.dispose()
}

async function prepare() {
  if (!mounted || preparation.value === 'loading' || ready.value) return
  const id = ++attempt.value
  preparation.value = 'loading'
  editorReady.value = false
  runtimeReady.value = false
  progress.value = { phase: 'preparing' }
  restoreFailed.value = false
  try {
    if (!preferenceLoaded.value) {
      try {
        activePreference = await projectStorage.loadActiveEnvironment()
        if (!mounted || id !== attempt.value) return
        if (activePreference) {
          try {
            environment.value = getEnvironment(activePreference)
          } catch {
            environment.value = defaultEnvironment
          }
        }
        selectedEnvironmentId.value = environment.value.id
        preferenceLoaded.value = true
      } catch (error) {
        if (mounted && id === attempt.value) restoreFailed.value = true
        throw error
      }
    }
    capsule = new Capsule(environment.value.id)
    await Promise.all([
      capsule
        .initialize((event) => {
          if (mounted && id === attempt.value && preparation.value === 'loading')
            progress.value = event
        })
        .then(() => {
          if (mounted && id === attempt.value) runtimeReady.value = true
        }),
      restoreProject(id),
    ])
    if (!mounted || id !== attempt.value || preparation.value !== 'loading') return
    runtimeReady.value = true
    revealWhenReady()
  } catch {
    if (id === attempt.value) preparationFailed()
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', preventUnsavedExit)
  desktopQuery?.addEventListener('change', updateLayout)
  void prepare()
})
const files = ref<ProjectFile[]>([])
const selectedPath = ref('')
const selectedFile = computed(() => files.value.find((file) => file.path === selectedPath.value))
const fileTree = computed(() => projectFileTree(files.value))
const selectedText = computed(() => fileText(selectedFile.value))
const language = computed(() => editorLanguage(environment.value, selectedPath.value))
const running = ref(false)
const activeAction = ref<string>()
const editable = computed(
  () =>
    !running.value ||
    !!(activeAction.value && environment.value.actions?.[activeAction.value]?.editable),
)
const syncError = ref('')
const previewUrl = ref('')
const previewError = ref('')
const previewPort = ref<number>()
let previewConnection: PreviewConnection | undefined
let previewController: AbortController | undefined
const previewRevision = ref(0)
let pendingSync: ProjectFile[] | undefined
let syncing = false
const liveEdits = new Set<string>()
const newPath = ref('')
const fileError = ref('')
let stopRequested = false
const status = ref('Preparing…')
const output = ref('')
const outputPanel = useTemplateRef<HTMLElement>('outputPanel')
const sendInput = shallowRef<CapsuleInput | null>(null)
const answer = ref('')
const sending = ref(false)
const inputError = ref('')
let runId = 0
const saveState = ref<'saved' | 'saving' | 'failed'>('saved')
let saveId = 0
let lastSave: Promise<boolean> = Promise.resolve(true)

async function restoreProject(id: number) {
  if (projectReady.value) return
  try {
    const saved = await projectStorage.load(environment.value.workspaceKey)
    if (!mounted || id !== attempt.value || preparation.value !== 'loading') return
    files.value = saved?.files ?? createProject(environment.value)
    selectedPath.value = saved?.selectedPath ?? environment.value.template.selectedPath
    projectReady.value = true
    if (!saved) saveProject()
    else if (activePreference !== environment.value.id)
      trackSave(projectStorage.activate(environment.value.id))
  } catch (error) {
    if (mounted && id === attempt.value) restoreFailed.value = true
    throw error
  }
}

function saveProject() {
  if (!projectReady.value) return
  trackSave(
    projectStorage.save(
      { version: 1, files: files.value, selectedPath: selectedPath.value },
      environment.value.workspaceKey,
      environment.value.id,
    ),
  )
}

function trackSave(pending: Promise<void>) {
  const id = ++saveId
  const environmentId = environment.value.id
  saveState.value = 'saving'
  lastSave = pending.then(
    () => {
      if (id === saveId) {
        saveState.value = 'saved'
        activePreference = environmentId
      }
      return true
    },
    () => {
      if (id === saveId) saveState.value = 'failed'
      return false
    },
  )
}

async function flushSaves(): Promise<boolean> {
  if (saveState.value === 'failed') return false
  for (;;) {
    const pending = lastSave
    const saved = await pending
    if (pending === lastSave) return saved
  }
}

async function switchEnvironment(value: unknown) {
  if (
    typeof value !== 'string' ||
    !preferenceLoaded.value ||
    switching.value ||
    value === environment.value.id
  )
    return
  const next = environments.find((candidate) => candidate.id === value)
  if (!next) return
  switching.value = true
  const saved = await flushSaves()
  if (!mounted) return
  if (!saved) {
    selectedEnvironmentId.value = environment.value.id
    switching.value = false
    return
  }
  closePreview()
  pendingSync = undefined
  attempt.value++
  runId++
  capsule?.dispose()
  capsule = undefined
  environment.value = next
  selectedEnvironmentId.value = next.id
  projectReady.value = false
  preparation.value = 'idle'
  files.value = []
  selectedPath.value = ''
  running.value = false
  output.value = ''
  sendInput.value = null
  answer.value = ''
  syncError.value = ''
  previewError.value = ''
  syncing = false
  newPath.value = ''
  fileError.value = ''
  inputError.value = ''
  sending.value = false
  saveState.value = 'saved'
  status.value = 'Preparing…'
  switching.value = false
  void prepare()
}

function preventUnsavedExit(event: BeforeUnloadEvent) {
  if (saveState.value === 'saved') return
  event.preventDefault()
  event.returnValue = ''
}

onBeforeRouteLeave(flushSaves)

async function submitInput() {
  if (!sendInput.value || sending.value || !running.value) return
  const id = runId
  const line = answer.value
  sending.value = true
  inputError.value = ''
  try {
    await sendInput.value(line)
    if (mounted && id === runId && answer.value === line) answer.value = ''
  } catch (error) {
    if (mounted && id === runId)
      inputError.value = error instanceof Error ? error.message : 'Your answer could not be sent.'
  } finally {
    if (mounted && id === runId) sending.value = false
  }
}

function selectFile(node: { id: string }) {
  if (selectedPath.value !== node.id && files.value.some((file) => file.path === node.id)) {
    selectedPath.value = node.id
    saveProject()
  }
}

function updateCode(value: string) {
  if (
    editable.value &&
    !switching.value &&
    selectedFile.value &&
    selectedText.value !== undefined
  ) {
    selectedFile.value.content = new TextEncoder().encode(value)
    saveProject()
    if (running.value) {
      liveEdits.add(selectedPath.value)
      queueSync()
    }
  }
}

function snapshot() {
  return files.value.map((file) => ({ path: file.path, content: file.content.slice() }))
}

function addFile() {
  if (!ready.value || !editable.value || switching.value || !newPath.value) return
  try {
    const file = { path: newPath.value, content: new Uint8Array() }
    validateFiles([...files.value, file])
    if (file.path.split('/').some((part) => environment.value.transientDirectories?.includes(part)))
      throw new Error('Choose a source file outside dependency and build directories.')
    files.value.push(file)
    selectedPath.value = file.path
    newPath.value = ''
    fileError.value = ''
    saveProject()
    if (running.value) {
      liveEdits.add(file.path)
      queueSync()
    }
  } catch (error) {
    fileError.value = error instanceof Error ? error.message : 'Could not add this file.'
  }
}

function queueSync() {
  pendingSync = snapshot()
  if (!syncing && sendInput.value) void synchronize()
}

async function synchronize() {
  const id = runId
  const session = capsule!
  syncing = true
  try {
    while (pendingSync && mounted && id === runId && running.value) {
      const current = pendingSync
      pendingSync = undefined
      await session.sync(current)
      if (mounted && id === runId) syncError.value = ''
    }
  } catch {
    if (mounted && id === runId)
      syncError.value =
        'Your files are saved, but the server could not receive the latest edits. Stop and start it again.'
  } finally {
    if (id === runId) syncing = false
  }
}

function closePreview() {
  previewController?.abort()
  previewConnection?.close()
  previewController = undefined
  previewConnection = undefined
  previewUrl.value = ''
  previewPort.value = undefined
}

async function showPreview(event: CapsulePreview) {
  if (!event) {
    closePreview()
    return
  }
  if ('error' in event) {
    previewError.value = event.error
    return
  }
  if (event.port === previewPort.value && previewUrl.value) return
  closePreview()
  const id = runId
  const session = capsule!
  previewPort.value = event.port
  const controller = new AbortController()
  previewController = controller
  previewError.value = ''
  try {
    const connection = await connectPreview(
      (request) => session.fetchPreview(event.port, request),
      controller.signal,
    )
    if (!mounted || id !== runId || controller.signal.aborted) {
      connection.close()
      return
    }
    previewConnection = connection
    previewUrl.value = connection.url
  } catch (error) {
    if (mounted && id === runId && !controller.signal.aborted)
      previewError.value = error instanceof Error ? error.message : 'The preview could not open.'
  }
}

function appendOutput(text: string) {
  output.value = (output.value + text).slice(-100_000)
  void nextTick(() => {
    if (outputPanel.value) outputPanel.value.scrollTop = outputPanel.value.scrollHeight
  })
}

async function run(action?: string) {
  if (
    !ready.value ||
    switching.value ||
    running.value ||
    (!action && !canRun(environment.value, selectedPath.value))
  )
    return
  terminalOpen.value = true
  running.value = true
  activeAction.value = action
  closePreview()
  previewError.value = ''
  syncError.value = ''
  syncing = false
  pendingSync = undefined
  liveEdits.clear()
  const id = ++runId
  sendInput.value = null
  sending.value = false
  inputError.value = ''
  stopRequested = false
  status.value = 'Running…'
  output.value = ''
  try {
    const result = await capsule!.run(
      { files: snapshot(), entrypoint: selectedPath.value, ...(action ? { action } : {}) },
      ({ text }) => {
        if (mounted && id === runId) appendOutput(text)
      },
      (send) => {
        if (mounted && id === runId) {
          sendInput.value = send
          if (send && pendingSync && !syncing) void synchronize()
        }
      },
      (event) => {
        if (mounted && id === runId) void showPreview(event)
      },
    )
    if (!mounted || id !== runId) return
    files.value = [
      ...result.files.filter((file) => !liveEdits.has(file.path)),
      ...files.value.filter((file) => liveEdits.has(file.path)),
    ]
    if (!selectedFile.value) selectedPath.value = files.value[0]?.path ?? ''
    saveProject()
    status.value = result.error ? 'Failed' : 'Finished'
  } catch (error) {
    if (!mounted || id !== runId) return
    appendOutput(`${error instanceof Error ? error.message : String(error)}\n`)
    status.value = stopRequested ? 'Stopped' : 'Failed'
  } finally {
    if (mounted && id === runId) {
      running.value = false
      sendInput.value = null
      pendingSync = undefined
      syncing = false
      closePreview()
    }
  }
}

function stop() {
  closePreview()
  stopRequested = true
  sendInput.value = null
  capsule?.stop()
}

onBeforeUnmount(() => {
  mounted = false
  closePreview()
  runId++
  attempt.value++
  window.removeEventListener('beforeunload', preventUnsavedExit)
  desktopQuery?.removeEventListener('change', updateLayout)
  capsule?.dispose()
})
</script>

<template>
  <Card
    class="h-full min-h-0 w-full gap-0 overflow-hidden border border-border bg-surface p-0 shadow-sm"
  >
    <header
      class="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-3 py-2"
    >
      <h1 class="text-sm font-semibold tracking-tight">Escode</h1>
      <div class="flex min-w-0 items-center gap-2">
        <label for="environment" class="sr-only">Environment</label>
        <NativeSelect
          id="environment"
          v-model="selectedEnvironmentId"
          class="h-8 max-w-52 py-1 text-xs"
          :disabled="!preferenceLoaded || switching"
          :title="running ? 'Switching stops the current program.' : 'Environment'"
          @update:model-value="switchEnvironment(selectedEnvironmentId)"
        >
          <NativeSelectOption v-for="option in environments" :key="option.id" :value="option.id">{{
            option.name
          }}</NativeSelectOption>
        </NativeSelect>
      </div>
      <span v-if="switching" role="status" class="text-xs text-muted-foreground"
        >Finishing saves…</span
      >
      <div
        v-if="ready"
        class="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5"
        aria-label="Workspace controls"
      >
        <Button
          type="button"
          size="sm"
          variant="ghost"
          :aria-expanded="filesOpen"
          aria-controls="project-files"
          @click="filesOpen = !filesOpen"
        >
          <PanelLeft aria-hidden="true" /> Files
        </Button>
        <div class="mx-1 h-4 w-px bg-border" aria-hidden="true" />
        <Button
          v-for="(action, key) in environment.actions"
          :key="key"
          type="button"
          size="sm"
          :variant="action.preview ? 'primary' : 'outline'"
          :loading="running && activeAction === key"
          :disabled="!ready || running || switching"
          @click="run(String(key))"
          >{{ action.label }}</Button
        >
        <Button
          type="button"
          size="sm"
          :variant="supportsPreview ? 'outline' : 'primary'"
          :disabled="!ready || switching || running || !canRun(environment, selectedPath)"
          :title="
            canRun(environment, selectedPath)
              ? 'Run selected file'
              : 'Select a runnable file to run'
          "
          @click="run()"
        >
          <Play aria-hidden="true" /> Run
        </Button>
        <Button type="button" size="sm" variant="outline" :disabled="!running" @click="stop">
          <Square aria-hidden="true" /> Stop
        </Button>
      </div>
    </header>
    <div
      v-if="saveState === 'failed'"
      class="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-destructive/10 px-3 py-2 text-sm"
    >
      <p role="alert">Changes aren’t saved. Keep this page open and retry.</p>
      <Button type="button" size="sm" variant="outline" @click="saveProject">Retry saving</Button>
    </div>
    <div class="relative min-h-0 flex-1">
      <div v-if="!ready" class="absolute inset-0 flex items-center justify-center p-6">
        <Card
          class="w-full max-w-md gap-4 border border-border bg-surface p-8 text-center noise-texture solid-surface shadow-popover!"
        >
          <template v-if="preparation === 'failed'">
            <h1 class="text-lg font-medium">
              {{
                restoreFailed
                  ? 'We couldn’t restore your project'
                  : 'We couldn’t prepare your environment'
              }}
            </h1>
            <p role="alert" class="text-sm text-muted-foreground">
              {{
                restoreFailed
                  ? 'Your saved project has not been replaced. Check browser storage permissions, close other Escode tabs, and try again.'
                  : 'Please try again.'
              }}
            </p>
            <Button type="button" class="self-center" @click="prepare">Retry</Button>
          </template>
          <template v-else>
            <h1 class="text-lg font-medium">Preparing your {{ environment.name }} environment</h1>
            <div
              role="status"
              aria-live="polite"
              aria-busy="true"
              class="flex flex-col items-center gap-4"
            >
              <Spinner v-if="percentage === null" class="size-6" aria-hidden="true" />
              <p class="text-sm text-muted-foreground">
                {{ preparationLabel }}<span v-if="percentage !== null"> · {{ percentage }}%</span>
              </p>
              <Progress
                v-if="percentage !== null"
                :model-value="percentage"
                :aria-label="`${environment.name} download`"
              />
            </div>
          </template>
        </Card>
      </div>

      <ResizablePanelGroup
        v-if="attempt > 0 && projectReady && preparation !== 'failed'"
        direction="horizontal"
        :class="{ invisible: !ready }"
        :inert="ready ? undefined : true"
        :aria-hidden="!ready"
      >
        <ResizablePanel
          v-if="filesOpen"
          id="files-panel"
          :order="0"
          :default-size="22"
          :min-size="16"
          :max-size="45"
          class="min-w-0"
        >
          <aside
            id="project-files"
            class="flex h-full min-h-0 flex-col bg-background/30"
            aria-label="Project files panel"
          >
            <div
              class="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 text-xs font-medium"
            >
              <FolderOpen class="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate" :title="`${environment.name} project`"
                >{{ environment.name }} project</span
              >
              <span class="text-muted-foreground">{{ files.length }}</span>
            </div>
            <form class="flex shrink-0 gap-1.5 p-2" @submit.prevent="addFile">
              <Input
                v-model="newPath"
                aria-label="New file path"
                placeholder="New file path"
                class="h-8 min-w-0 text-xs"
                :disabled="!editable || switching"
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                :disabled="!editable || switching || !newPath"
                >Add</Button
              >
            </form>
            <p v-if="fileError" role="alert" class="px-3 pb-2 text-xs text-destructive">
              {{ fileError }}
            </p>
            <ScrollArea class="min-h-0 flex-1 px-1 pb-2">
              <Tree
                :data="fileTree"
                :selected-id="selectedPath"
                aria-label="Project files"
                @activate="selectFile"
              />
            </ScrollArea>
          </aside>
        </ResizablePanel>
        <ResizableHandle v-if="filesOpen" aria-label="Resize file sidebar" />
        <ResizablePanel id="workspace-panel" :order="1" :min-size="40" class="min-w-0">
          <div class="flex h-full min-h-0 flex-col">
            <ResizablePanelGroup
              :direction="desktopLayout ? 'horizontal' : 'vertical'"
              class="min-h-0 flex-1"
            >
              <ResizablePanel
                id="editor-panel"
                :order="0"
                :default-size="supportsPreview ? 55 : 100"
                :min-size="25"
                class="min-w-0"
              >
                <section class="flex h-full min-h-0 flex-col" aria-label="Source editor">
                  <div
                    class="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 text-xs"
                  >
                    <FileCode2 class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span class="min-w-0 flex-1 truncate font-medium" :title="selectedPath">{{
                      selectedPath || 'No file selected'
                    }}</span>
                    <span v-if="!editable" class="shrink-0 text-muted-foreground"
                      >Read only while running</span
                    >
                  </div>
                  <div class="min-h-0 min-w-0 flex-1 overflow-hidden py-3 pl-2">
                    <CodeEditor
                      v-if="selectedText !== undefined"
                      :key="`${attempt}:${selectedPath}`"
                      :model-value="selectedText"
                      :language="language"
                      :prepare-language="environment.prepareEditor"
                      :read-only="!editable || switching || !ready"
                      :visible="ready"
                      @ready="editorLoaded"
                      @failed="preparationFailed"
                      @update:model-value="updateCode"
                    />
                    <p v-else class="px-2 text-sm text-muted-foreground">
                      {{
                        selectedFile
                          ? 'This file cannot be displayed as text.'
                          : 'Select a file to edit.'
                      }}
                    </p>
                  </div>
                </section>
              </ResizablePanel>
              <ResizableHandle v-if="supportsPreview" aria-label="Resize preview" />
              <ResizablePanel
                v-if="supportsPreview"
                id="preview-panel"
                :order="1"
                :default-size="45"
                :min-size="25"
                class="min-w-0"
              >
                <section class="flex h-full min-h-0 flex-col" aria-label="Web preview">
                  <div
                    class="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3 text-xs"
                  >
                    <span class="flex items-center gap-2 font-medium"
                      ><Globe class="size-3.5 text-muted-foreground" aria-hidden="true" />
                      Preview</span
                    >
                    <Button
                      v-if="previewUrl"
                      type="button"
                      size="xs"
                      variant="ghost"
                      title="Reload after edits"
                      @click="previewRevision++"
                      ><RotateCw aria-hidden="true" /> Reload preview</Button
                    >
                    <Button
                      v-else-if="previewError && previewPort"
                      type="button"
                      size="xs"
                      variant="outline"
                      @click="showPreview({ port: previewPort })"
                      >Retry preview</Button
                    >
                  </div>
                  <div
                    v-if="previewError"
                    class="flex min-h-0 flex-1 items-center justify-center p-6"
                  >
                    <p role="alert" class="max-w-sm text-sm text-destructive">{{ previewError }}</p>
                  </div>
                  <iframe
                    v-else-if="previewUrl"
                    :key="previewRevision"
                    :src="previewUrl"
                    title="Project web preview"
                    sandbox="allow-scripts allow-same-origin allow-forms"
                    class="min-h-0 w-full flex-1 border-0 bg-white"
                  />
                  <div
                    v-else
                    class="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-background/20 p-6 text-center"
                  >
                    <Spinner
                      v-if="previewPort"
                      class="size-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Globe v-else class="size-7 text-muted-foreground/50" aria-hidden="true" />
                    <p class="text-sm font-medium">
                      {{ previewPort ? 'Opening preview…' : 'Your preview appears here' }}
                    </p>
                    <p
                      v-if="!previewPort"
                      class="max-w-56 text-xs leading-relaxed text-muted-foreground"
                    >
                      Start your server to preview the app. Reload the preview after editing.
                    </p>
                  </div>
                </section>
              </ResizablePanel>
            </ResizablePanelGroup>
            <Collapsible
              v-model:open="terminalOpen"
              class="shrink-0 border-t border-border bg-background/20"
            >
              <section aria-label="Program output">
                <div class="flex h-9 shrink-0 items-center gap-3 px-3">
                  <CollapsibleTrigger as-child>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      class="-ml-1"
                      :aria-label="terminalOpen ? 'Collapse terminal' : 'Expand terminal'"
                    >
                      <Terminal aria-hidden="true" /> Terminal
                      <ChevronDown
                        class="transition-transform motion-reduce:transition-none"
                        :class="{ '-rotate-90': !terminalOpen }"
                        aria-hidden="true"
                      />
                    </Button>
                  </CollapsibleTrigger>
                  <span
                    role="status"
                    class="ml-auto flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <Spinner v-if="running" class="size-3" aria-hidden="true" />{{ status }}
                  </span>
                </div>
                <div v-show="terminalOpen">
                  <CollapsibleContent
                    force-mount
                    class="h-[clamp(8rem,24vh,15rem)] motion-reduce:animate-none"
                  >
                    <div class="flex h-full min-h-0 flex-col">
                      <div class="relative min-h-0 flex-1">
                        <p
                          v-if="!output"
                          class="pointer-events-none absolute inset-x-0 top-2 px-3 font-mono text-xs text-muted-foreground"
                        >
                          {{
                            running
                              ? 'Waiting for output…'
                              : 'Run a file or command to see its output.'
                          }}
                        </p>
                        <pre
                          ref="outputPanel"
                          class="h-full overflow-auto whitespace-pre-wrap px-3 py-2 font-mono text-xs leading-relaxed"
                          aria-label="Output"
                          tabindex="0"
                          >{{ output }}</pre>
                      </div>
                      <form
                        class="flex shrink-0 items-center gap-2 border-t border-border px-3 py-2"
                        aria-label="Program input"
                        @submit.prevent="submitInput"
                      >
                        <label for="program-input" class="text-xs text-muted-foreground"
                          >Input</label
                        >
                        <Input
                          id="program-input"
                          v-model="answer"
                          aria-label="Program input"
                          autocomplete="off"
                          class="h-8 min-w-0 text-xs"
                          :disabled="!sendInput"
                          :placeholder="
                            sendInput
                              ? 'Type an answer, then press Enter'
                              : 'Input available while a program runs'
                          "
                        />
                        <Button type="submit" size="sm" :disabled="!sendInput || sending"
                          >Send</Button
                        >
                      </form>
                      <p v-if="inputError" role="alert" class="px-3 pb-2 text-xs text-destructive">
                        {{ inputError }}
                      </p>
                      <p v-if="syncError" role="alert" class="px-3 pb-2 text-xs text-destructive">
                        {{ syncError }}
                      </p>
                    </div>
                  </CollapsibleContent>
                </div>
              </section>
            </Collapsible>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
    <footer
      v-if="ready"
      class="flex h-7 shrink-0 items-center gap-3 border-t border-border bg-background/30 px-3 text-xs text-muted-foreground"
    >
      <span class="min-w-0 flex-1 truncate" aria-live="polite">{{
        saveState === 'saving'
          ? 'Saving…'
          : saveState === 'failed'
            ? 'Not saved'
            : 'Saved on this device'
      }}</span>
      <span v-if="selectedFile" class="truncate">{{
        language === 'plaintext' ? 'Plain text' : language
      }}</span>
      <span class="hidden sm:inline">{{ environment.name }}</span>
    </footer>
  </Card>
</template>
