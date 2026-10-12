<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Input } from 'workspace-packages/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
import { demo } from './demo-store'
import { workspaceFor } from './mock-work'
import {
  ChevronDown,
  FileCode2,
  Globe,
  PanelLeft,
  Play,
  RotateCw,
  Square,
  Terminal,
} from '@lucide/vue'
import CodeEditor from '@/components/CodeEditor.vue'
import { Button } from 'workspace-packages/ui/button'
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
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import { Tree } from 'workspace-packages/ui/tree'
import { ScrollArea } from 'workspace-packages/ui/scroll-area'
import { services as serviceOptions } from './session-demo'

const props = withDefaults(defineProps<{ services?: string[]; visible?: boolean }>(), {
  services: () => ['vue', 'python'],
  visible: true,
})
const selectedService = ref(props.services[0] ?? 'vue')
const route = useRoute()
const files = ref(workspaceFor(String(route.query.sessionId ?? 'reactive')))
const fileAction = ref('')
const fileName = ref('')
const fileError = ref('')
const editorKey = ref(0)
const command = ref('')
const fileDialog = computed({
  get: () => !!fileAction.value,
  set: (value: boolean) => {
    if (!value) fileAction.value = ''
  },
})
function openFileAction(action: string) {
  fileAction.value = action
  fileName.value = action === 'new' ? '' : selectedPath.value
  fileError.value = ''
}
function saveFile() {
  if (fileAction.value === 'delete') {
    files.value[selectedService.value] = currentFiles.value.filter(
      (item) => item.path !== selectedPath.value,
    )
    selectedPath.value = currentFiles.value[0]?.path ?? ''
    fileAction.value = ''
    return
  }
  const name = fileName.value.trim()
  if (
    !name ||
    name.includes('..') ||
    name.startsWith('/') ||
    currentFiles.value.some(
      (item) => item.path === name && (fileAction.value === 'new' || name !== selectedPath.value),
    )
  ) {
    fileError.value = 'Choose a unique relative filename, such as src/main.js.'
    return
  }
  if (fileAction.value === 'rename' && file.value) file.value.path = name
  else {
    const languages: Record<string, string> = {
      py: 'python',
      js: 'javascript',
      ts: 'typescript',
      json: 'json',
      css: 'css',
      html: 'html',
      vue: 'html',
      svelte: 'html',
      php: 'php',
      md: 'markdown',
    }
    currentFiles.value.push({
      path: name,
      language: languages[name.split('.').pop() ?? ''] ?? 'plaintext',
      code: '',
    })
  }
  selectedPath.value = name
  fileAction.value = ''
}
function retryEditor() {
  editorFailed.value = false
  editorKey.value++
}
function sendCommand() {
  if (!command.value.trim()) return
  output.value += `\n$ ${command.value}\nPreview only — commands are not executed.`
  command.value = ''
}
function download() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(files.value, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'pragma-workspace.json'
  link.click()
  URL.revokeObjectURL(url)
}
const selectedPath = ref(files.value[selectedService.value]?.[0]?.path ?? '')
const currentFiles = computed(() => files.value[selectedService.value] ?? [])
const file = computed(() => currentFiles.value.find((item) => item.path === selectedPath.value))
const tree = computed(() => currentFiles.value.map((item) => ({ id: item.path, label: item.path })))
const available = computed(() =>
  serviceOptions.filter((service) => props.services.includes(service.id)),
)
const filesOpen = ref(true)
const terminalOpen = ref(true)
const running = ref(false)
const count = ref(0)
const output = ref('Workspace ready.\nRun your project to see example output here.')
const editorFailed = ref(false)
const desktopQuery = window.matchMedia?.('(min-width: 1024px)')
const desktop = ref(desktopQuery?.matches ?? true)
function resize(event: MediaQueryListEvent) {
  desktop.value = event.matches
}
desktopQuery?.addEventListener('change', resize)
onBeforeUnmount(() => desktopQuery?.removeEventListener('change', resize))
watch(selectedService, () => {
  selectedPath.value = currentFiles.value[0]?.path ?? ''
  running.value = false
  output.value = 'Workspace ready.\nRun your project to see example output here.'
})
function run() {
  running.value = true
  terminalOpen.value = true
  output.value = ['vue', 'svelte'].includes(selectedService.value)
    ? '$ npm run dev\n\n  Example server ready in 248 ms\n  Preview available →\n\nDemo output — code is not executed in this mockup.'
    : '$ run ' +
      selectedPath.value +
      '\n\nHello, Pragma!\n\nDemo output — code is not executed in this mockup.'
}
function stop() {
  running.value = false
  output.value += '\nProcess stopped.'
}
</script>

<template>
  <section
    class="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-surface"
    aria-label="Editor workspace"
  >
    <header class="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      <NativeSelect v-model="selectedService" aria-label="Workspace environment" class="h-8 text-xs"
        ><NativeSelectOption v-for="service in available" :key="service.id" :value="service.id">{{
          service.name
        }}</NativeSelectOption></NativeSelect
      >
      <Button size="sm" variant="ghost" :aria-expanded="filesOpen" @click="filesOpen = !filesOpen"
        ><PanelLeft /> Files</Button
      >
      <Button size="sm" variant="ghost" @click="download">Export files</Button>
      <span class="ml-auto hidden text-xs text-muted-foreground sm:block"
        >Local demo workspace</span
      >
      <Button v-if="!running" size="sm" @click="run"><Play /> Run</Button
      ><Button v-else size="sm" variant="outline" @click="stop"><Square /> Stop</Button>
    </header>
    <ResizablePanelGroup direction="horizontal" class="min-h-0 flex-1">
      <ResizablePanel v-if="filesOpen" :default-size="18" :min-size="12" :max-size="32" :order="0">
        <aside class="flex h-full flex-col">
          <p
            class="flex h-10 shrink-0 items-center border-b border-border px-3 text-xs font-medium"
          >
            Project files
          </p>
          <div class="flex flex-wrap gap-1 p-2">
            <Button size="xs" variant="ghost" @click="openFileAction('new')">New</Button
            ><Button size="xs" variant="ghost" :disabled="!file" @click="openFileAction('rename')"
              >Rename</Button
            ><Button size="xs" variant="ghost" :disabled="!file" @click="openFileAction('delete')"
              >Delete</Button
            >
          </div>
          <ScrollArea class="min-h-0 flex-1 p-2"
            ><Tree
              :data="tree"
              :selected-id="selectedPath"
              aria-label="Demo project files"
              @activate="selectedPath = $event.id"
          /></ScrollArea>
        </aside>
      </ResizablePanel>
      <ResizableHandle v-if="filesOpen" aria-label="Resize project files" />
      <ResizablePanel :default-size="82" :min-size="40" :order="1">
        <div class="flex h-full min-h-0 flex-col">
          <ResizablePanelGroup
            :direction="desktop ? 'horizontal' : 'vertical'"
            class="min-h-0 flex-1"
          >
            <ResizablePanel :default-size="65" :min-size="30" :order="0">
              <div class="flex h-full min-h-0 flex-col">
                <div
                  class="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 text-xs"
                >
                  <FileCode2 class="size-3.5 text-muted-foreground" />{{ selectedPath
                  }}<span class="ml-auto size-1.5 rounded-full bg-primary" aria-label="Demo file" />
                </div>
                <div class="min-h-0 flex-1 py-3">
                  <CodeEditor
                    v-if="file && !editorFailed"
                    :key="editorKey"
                    :options="{
                      fontSize: Number(demo.editorPreferences.fontSize),
                      tabSize: Number(demo.editorPreferences.tabSize),
                      wordWrap: demo.editorPreferences.wordWrap ? 'on' : 'off',
                      minimap: { enabled: demo.editorPreferences.minimap },
                    }"
                    v-model="file.code"
                    :language="file.language"
                    :visible="visible"
                    @failed="editorFailed = true"
                  />
                  <div v-if="!file" class="p-8 text-center text-sm text-muted-foreground">
                    No files yet.
                    <Button variant="outline" @click="openFileAction('new')">Create a file</Button>
                  </div>
                  <p v-if="editorFailed" role="alert" class="px-4 text-xs text-destructive">
                    The code editor could not load.
                    <Button size="sm" variant="outline" @click="retryEditor">Retry editor</Button>
                  </p>
                </div>
              </div>
            </ResizablePanel>
            <ResizableHandle aria-label="Resize preview" />
            <ResizablePanel :default-size="35" :min-size="25" :order="1">
              <section class="flex h-full min-h-0 flex-col" aria-label="Demo preview">
                <div
                  class="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 text-xs"
                >
                  <Globe class="size-3.5 text-muted-foreground" />Preview<Button
                    size="icon-xs"
                    variant="ghost"
                    class="ml-auto"
                    aria-label="Reset demo preview"
                    @click="count = 0"
                    ><RotateCw
                  /></Button>
                </div>
                <div
                  v-if="['vue', 'svelte'].includes(selectedService)"
                  class="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-auto bg-background/40 p-5 text-center"
                >
                  <span
                    class="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs text-primary"
                    >MY FIRST COMPONENT</span
                  >
                  <p class="text-sm text-muted-foreground">Small steps, big ideas.</p>
                  <span class="text-6xl font-light tabular-nums">{{ count }}</span
                  ><Button variant="outline" @click="count++">Add one</Button>
                  <p class="max-w-48 text-xs leading-relaxed text-muted-foreground">
                    Example preview. Try the button.
                  </p>
                </div>
                <div
                  v-else
                  class="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center text-muted-foreground"
                >
                  <Terminal class="size-7" />
                  <p class="text-sm">This exercise runs in the terminal.</p>
                  <p class="text-xs">Use Run to see example output.</p>
                </div>
              </section>
            </ResizablePanel>
          </ResizablePanelGroup>
          <Collapsible v-model:open="terminalOpen" class="shrink-0 border-t border-border">
            <div class="flex h-9 items-center gap-2 px-2">
              <CollapsibleTrigger as-child
                ><Button variant="ghost" size="xs"
                  ><Terminal /> Terminal<ChevronDown
                    :class="{ '-rotate-90': !terminalOpen }" /></Button></CollapsibleTrigger
              ><Button size="xs" variant="ghost" class="ml-auto" @click="output = ''">Clear</Button
              ><span class="pr-2 text-xs text-muted-foreground">{{
                running ? 'Demo running' : 'Ready'
              }}</span>
            </div>
            <div v-show="terminalOpen">
              <CollapsibleContent force-mount>
                <pre
                  class="h-32 overflow-auto whitespace-pre-wrap bg-background/30 px-4 py-2 font-mono text-xs leading-relaxed text-muted-foreground"
                  aria-label="Demo terminal output"
                  >{{ output }}</pre>
                <form class="flex gap-2 border-t border-border p-2" @submit.prevent="sendCommand">
                  <Input
                    v-model="command"
                    aria-label="Demo terminal command"
                    placeholder="Type a command (preview only)"
                  /><Button type="submit" variant="outline" size="sm">Enter</Button>
                </form>
              </CollapsibleContent>
            </div>
          </Collapsible>
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
    <footer
      class="flex h-7 shrink-0 items-center justify-between border-t border-border px-3 text-[11px] text-muted-foreground"
    >
      <span>Saved in preview · resets on reload</span><span>{{ file?.language }}</span>
    </footer>
    <Dialog v-model:open="fileDialog"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>{{
            fileAction === 'new'
              ? 'Create a file'
              : fileAction === 'rename'
                ? 'Rename file'
                : 'Delete file?'
          }}</DialogTitle
          ><DialogDescription>{{
            fileAction === 'delete'
              ? `Remove ${selectedPath} from this preview workspace? Submitted snapshots are preserved.`
              : 'Use a unique filename within this environment.'
          }}</DialogDescription></DialogHeader
        >
        <form class="space-y-4" @submit.prevent="saveFile">
          <Input
            v-if="fileAction !== 'delete'"
            v-model="fileName"
            aria-label="Filename"
            required
            placeholder="src/main.js"
          />
          <p v-if="fileError" role="alert" class="text-sm text-destructive">{{ fileError }}</p>
          <DialogFooter
            ><Button type="button" variant="outline" @click="fileDialog = false">Cancel</Button
            ><Button type="submit" :variant="fileAction === 'delete' ? 'destructive' : 'primary'">{{
              fileAction === 'delete' ? 'Delete file' : 'Save file'
            }}</Button></DialogFooter
          >
        </form></DialogContent
      ></Dialog
    >
  </section>
</template>
