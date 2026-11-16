import { expect, it, vi } from 'vitest'
import { defineComponent, onMounted } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { Capsule, CapsuleInput, RunResult } from '../../capsule'
import type { SavedProject } from '../lib/project-storage'
import Editor from '../pages/Editor/index.vue'

const runtime = vi.hoisted(() => ({
  construct: vi.fn<(id: string) => void>(),
  initialize: vi.fn<Capsule['initialize']>().mockResolvedValue(0),
  run: vi.fn<Capsule['run']>(),
  dispose: vi.fn<Capsule['dispose']>(),
  sync: vi.fn<Capsule['sync']>().mockResolvedValue(undefined),
  fetchPreview: vi.fn<Capsule['fetchPreview']>(),
  stop: vi.fn<Capsule['stop']>(),
}))
vi.mock('../../capsule', () => ({
  Capsule: class {
    constructor(id: string) {
      runtime.construct(id)
    }
    initialize = runtime.initialize
    run = runtime.run
    dispose = runtime.dispose
    sync = runtime.sync
    fetchPreview = runtime.fetchPreview
    stop = runtime.stop
  },
}))
const storage = vi.hoisted(() => ({
  loadActiveEnvironment: vi.fn<() => Promise<string | undefined>>().mockResolvedValue(undefined),
  activate: vi.fn<(id: string) => Promise<void>>().mockResolvedValue(undefined),
  load: vi.fn<(key: string) => Promise<SavedProject | undefined>>(),
  save: vi
    .fn<(project: SavedProject, key: string, environmentId: string) => Promise<void>>()
    .mockResolvedValue(undefined),
}))
vi.mock('../lib/project-storage', () => ({ projectStorage: storage }))
vi.mock('vue-router', () => ({
  onBeforeRouteLeave: vi.fn<typeof import('vue-router').onBeforeRouteLeave>(),
}))
const CodeEditor = defineComponent({
  props: ['modelValue', 'language', 'readOnly'],
  emits: ['ready', 'update:modelValue'],
  setup(_props, { emit }) {
    onMounted(() => emit('ready'))
  },
  template:
    '<textarea :value="modelValue" :readonly="readOnly" @input="$emit(\'update:modelValue\', $event.target.value)" />',
})
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((accept, decline) => {
    resolve = accept
    reject = decline
  })
  return { promise, resolve, reject }
}
function project(path: string, text: string): SavedProject {
  return {
    version: 1,
    selectedPath: path,
    files: [{ path, content: new TextEncoder().encode(text) }],
  }
}

it('finishes saves before switching, discards obsolete runtime callbacks and preserves each workspace', async () => {
  const saved = new Map<string, SavedProject>([
    ['current', project('main.py', 'print("legacy work")')],
  ])
  storage.load.mockImplementation(async (key) => saved.get(key))
  storage.save.mockImplementation(async (value, key) => {
    saved.set(key, {
      version: 1,
      selectedPath: value.selectedPath,
      files: value.files.map((file) => ({ path: file.path, content: file.content.slice() })),
    })
  })
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('print("legacy work")')
  const editSave = deferred<void>()
  storage.save.mockImplementationOnce((value, key) => {
    saved.set(key, {
      version: 1,
      selectedPath: value.selectedPath,
      files: value.files.map((file) => ({ path: file.path, content: file.content.slice() })),
    })
    return editSave.promise
  })
  await wrapper.get('textarea').setValue('print("edited Python")')
  const execution = deferred<RunResult>()
  runtime.run.mockReturnValueOnce(execution.promise)
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Run')!
    .trigger('click')
  const [, oldOutput, oldInput] = runtime.run.mock.lastCall!
  const input = deferred<void>()
  oldInput?.(() => input.promise)
  await flushPromises()
  await wrapper.get('#program-input').setValue('old answer')
  await wrapper.get('form[aria-label="Program input"]').trigger('submit')
  const disposed = runtime.dispose.mock.calls.length
  await wrapper.get('select').setValue('php')
  await flushPromises()
  expect(wrapper.text()).toContain('Finishing saves…')
  expect(runtime.dispose.mock.calls).toHaveLength(disposed)
  editSave.resolve()
  await flushPromises()
  expect(runtime.dispose.mock.calls).toHaveLength(disposed + 1)
  expect(runtime.construct).toHaveBeenLastCalledWith('php')
  expect(wrapper.findComponent(CodeEditor).props('language')).toBe('php')
  expect(wrapper.get('textarea').element.value).toContain('<?php')
  oldOutput?.({ stream: 'stdout', text: 'obsolete output' })
  oldInput?.(vi.fn<CapsuleInput>().mockResolvedValue(undefined))
  input.reject(new Error('old input failed'))
  execution.resolve({
    files: project('wrong.py', 'wrong').files,
    initializationMs: 0,
    executionMs: 0,
  })
  await flushPromises()
  expect(wrapper.get('pre').text()).toBe('')
  expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  expect(wrapper.get('#program-input').attributes()).toHaveProperty('disabled')
  await wrapper.get('textarea').setValue('<?php echo "edited PHP";')
  await flushPromises()
  await wrapper.get('select').setValue('python')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('print("edited Python")')
  expect(new TextDecoder().decode(saved.get('environment:php')!.files[0]!.content)).toBe(
    '<?php echo "edited PHP";',
  )
  expect(saved.get('current')!.files.map((file) => file.path)).toEqual(['main.py'])
  expect(storage.activate).toHaveBeenLastCalledWith('python')
  wrapper.unmount()
})

it('restores the last selected PHP workspace and its selection without loading the legacy Python record', async () => {
  storage.loadActiveEnvironment.mockResolvedValueOnce('php')
  storage.load.mockResolvedValueOnce({
    version: 1,
    selectedPath: 'generated.txt',
    files: [
      ...project('main.php', '<?php echo "saved";').files,
      { path: 'generated.txt', content: new TextEncoder().encode('saved output') },
      { path: 'raw.bin', content: new Uint8Array([0, 255]) },
    ],
  })
  const loads = storage.load.mock.calls.length
  const saves = storage.save.mock.calls.length
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.get('select').element.value).toBe('php')
  expect(wrapper.get('textarea').element.value).toBe('saved output')
  expect(storage.load.mock.calls.slice(loads)).toEqual([['environment:php']])
  expect(storage.save.mock.calls).toHaveLength(saves)
  wrapper.unmount()
})

it('keeps unsaved Python work and rolls back the selector when saving fails', async () => {
  storage.load.mockResolvedValueOnce(project('main.py', 'print("safe")'))
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  storage.save.mockRejectedValueOnce(new Error('quota'))
  await wrapper.get('textarea').setValue('print("unsaved")')
  await flushPromises()
  const clients = runtime.construct.mock.calls.length
  await wrapper.get('select').setValue('php')
  await flushPromises()
  expect(wrapper.get('select').element.value).toBe('python')
  expect(wrapper.get('textarea').element.value).toBe('print("unsaved")')
  expect(wrapper.get('[role="alert"]').text()).toContain('Changes aren’t saved')
  expect(runtime.construct.mock.calls).toHaveLength(clients)
  wrapper.unmount()
})

it('cancels preparation on another selection and ignores its late progress and project read', async () => {
  storage.load.mockResolvedValueOnce(project('main.py', 'print("Python")'))
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  const initialization = deferred<number>()
  const loading = deferred<SavedProject>()
  runtime.initialize.mockReturnValueOnce(initialization.promise)
  storage.load.mockReturnValueOnce(loading.promise)
  await wrapper.get('select').setValue('php')
  await flushPromises()
  const progress = runtime.initialize.mock.lastCall![0]!
  storage.load.mockResolvedValueOnce(project('main.py', 'print("Python")'))
  await wrapper.get('select').setValue('python')
  await flushPromises()
  const saves = storage.save.mock.calls.length
  progress({ phase: 'downloading', downloadedBytes: 99, totalBytes: 100, percent: 99 })
  loading.resolve(project('main.php', '<?php echo "late";'))
  initialization.resolve(100)
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('print("Python")')
  expect(wrapper.text()).not.toContain('99%')
  expect(storage.save.mock.calls).toHaveLength(saves)
  wrapper.unmount()
})

it('shows failed PHP restoration without replacing files and lets the student return to Python', async () => {
  storage.load.mockResolvedValueOnce(project('main.py', 'print("preserved")'))
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  storage.load.mockRejectedValueOnce(new Error('read failed'))
  const saves = storage.save.mock.calls.length
  await wrapper.get('select').setValue('php')
  await flushPromises()
  expect(wrapper.text()).toContain('Your saved project has not been replaced')
  expect(storage.save.mock.calls).toHaveLength(saves)
  storage.load.mockResolvedValueOnce(project('main.py', 'print("preserved")'))
  await wrapper.get('select').setValue('python')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('print("preserved")')
  wrapper.unmount()
})

it('does not seed or replace projects when reading the last environment fails', async () => {
  storage.loadActiveEnvironment.mockRejectedValueOnce(new Error('storage denied'))
  const saves = storage.save.mock.calls.length
  const loads = storage.load.mock.calls.length
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.text()).toContain('We couldn’t restore your project')
  expect(storage.load.mock.calls).toHaveLength(loads)
  expect(storage.save.mock.calls).toHaveLength(saves)
  storage.load.mockResolvedValueOnce(project('main.py', 'print("legacy")'))
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Retry')!
    .trigger('click')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('print("legacy")')
  wrapper.unmount()
})

it('saves JavaScript separately, adds files and forwards edits made during server startup', async () => {
  storage.loadActiveEnvironment.mockResolvedValueOnce('javascript')
  storage.load.mockResolvedValueOnce(undefined)
  storage.save.mockResolvedValue(undefined)
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  const button = (name: string) =>
    wrapper.findAll('button').find((button) => button.text() === name)!
  expect(wrapper.get('select').element.value).toBe('javascript')
  await wrapper.get('input[aria-label="New file path"]').setValue('../outside.js')
  await button('Add').trigger('submit')
  await flushPromises()
  expect(wrapper.text()).toContain('Invalid project path')
  await wrapper.get('input[aria-label="New file path"]').setValue('helper.js')
  await button('Add').trigger('submit')
  await flushPromises()
  expect(storage.save.mock.lastCall?.[1]).toBe('environment:javascript')
  expect(wrapper.get('textarea').element.value).toBe('')
  const execution = deferred<RunResult>()
  runtime.run.mockReturnValueOnce(execution.promise)
  await button('Start server').trigger('click')
  const [request, , input] = runtime.run.mock.lastCall!
  expect(request.action).toBe('serve')
  expect(wrapper.get('textarea').attributes('readonly')).toBeUndefined()
  const syncs = runtime.sync.mock.calls.length
  await wrapper.get('textarea').setValue('export default "edited during startup"')
  expect(runtime.sync.mock.calls.length).toBe(syncs)
  input?.(async () => {})
  await flushPromises()
  expect(
    new TextDecoder().decode(
      runtime.sync.mock.lastCall?.[0].find((file) => file.path === 'helper.js')?.content,
    ),
  ).toBe('export default "edited during startup"')
  execution.resolve({ files: request.files, initializationMs: 0, executionMs: 1 })
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('export default "edited during startup"')
  expect(storage.save.mock.lastCall?.[2]).toBe('javascript')
  wrapper.unmount()
})

it('opens and saves the Vue Button example without replacing existing language projects', async () => {
  const originals = new Map<string, SavedProject>([
    ['current', project('main.py', 'print("saved Python")')],
    ['environment:php', project('main.php', '<?php echo "saved PHP";')],
    ['environment:javascript', project('main.cjs', 'console.log("saved JavaScript")')],
  ])
  const saved = new Map(originals)
  storage.loadActiveEnvironment.mockResolvedValueOnce('javascript')
  storage.load.mockImplementation(async (key) => saved.get(key))
  storage.save.mockImplementation(async (value, key) => {
    saved.set(key, {
      ...value,
      files: value.files.map((file) => ({ path: file.path, content: file.content.slice() })),
    })
  })
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  await wrapper.get('select').setValue('vue-button')
  await flushPromises()
  expect(wrapper.get('select').find('option[value="vue-button"]').text()).toBe('Vue Button example')
  expect(wrapper.get('textarea').element.value).toContain('workspace-packages/ui/button')
  expect(wrapper.text()).toContain('Install packages')
  expect(wrapper.text()).toContain('Start server')
  await wrapper
    .get('textarea')
    .setValue(wrapper.get('textarea').element.value + '\n<!-- saved example edit -->')
  await flushPromises()
  await wrapper.get('select').setValue('javascript')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('console.log("saved JavaScript")')
  await wrapper.get('select').setValue('vue-button')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toContain('saved example edit')
  expect(saved.get('environment:vue-button')!.selectedPath).toBe('App.vue')
  for (const [key, value] of originals) expect(saved.get(key)).toEqual(value)
  expect(runtime.construct).toHaveBeenLastCalledWith('vue-button')
  wrapper.unmount()
})
