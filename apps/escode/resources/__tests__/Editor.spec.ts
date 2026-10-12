import { describe, it, expect, vi } from 'vitest'
import { defineComponent, onMounted } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { Capsule, CapsuleInput, CapsuleOutput, CapsuleRun, RunResult } from '../../capsule'
import Editor from '../pages/Editor/index.vue'

const storage = vi.hoisted(() => ({
  loadActiveEnvironment: vi.fn<() => Promise<string | undefined>>().mockResolvedValue(undefined),
  activate: vi.fn<(id: string) => Promise<void>>().mockResolvedValue(undefined),
  load: vi
    .fn<() => Promise<import('../lib/project-storage').SavedProject | undefined>>()
    .mockResolvedValue(undefined),
  save: vi
    .fn<(project: import('../lib/project-storage').SavedProject) => Promise<void>>()
    .mockResolvedValue(undefined),
}))
vi.mock('../lib/project-storage', () => ({ projectStorage: storage }))
vi.mock('vue-router', () => ({
  onBeforeRouteLeave: vi.fn<typeof import('vue-router').onBeforeRouteLeave>(),
}))

const runtime = vi.hoisted(() => ({
  initialize: vi.fn<Capsule['initialize']>(),
  run: vi.fn<Capsule['run']>(),
  stop: vi.fn<Capsule['stop']>(),
  dispose: vi.fn<Capsule['dispose']>(),
}))
vi.mock('../../capsule', () => ({
  Capsule: class {
    initialize = runtime.initialize
    run = runtime.run
    stop = runtime.stop
    dispose = runtime.dispose
  },
}))

const CodeEditor = defineComponent({
  props: ['modelValue', 'readOnly'],
  emits: ['update:modelValue', 'ready', 'failed'],
  setup(_props, { emit }) {
    onMounted(() => emit('ready'))
  },
  template:
    '<textarea :value="modelValue" :readonly="readOnly" @input="$emit(\'update:modelValue\', $event.target.value)" />',
})

describe('Editor execution', () => {
  it('runs edited code, streams output and opens generated project files', async () => {
    let finish!: (result: RunResult) => void
    runtime.run.mockImplementationOnce(
      (project: CapsuleRun, output?: (event: CapsuleOutput) => void) => {
        output?.({ stream: 'stdout', text: 'Reading input\n' })
        return new Promise<RunResult>((resolve) => {
          finish = resolve
        })
      },
    )
    runtime.initialize.mockResolvedValueOnce(0)
    const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
    await flushPromises()
    await wrapper.get('textarea').setValue('print("edited")')

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Run')!
      .trigger('click')

    const submitted = runtime.run.mock.calls[runtime.run.mock.calls.length - 1]![0] as CapsuleRun
    expect(submitted.entrypoint).toBe('main.py')
    expect(new TextDecoder().decode(submitted.files[0]!.content)).toBe('print("edited")')
    expect(submitted.files.map((file) => file.path)).toContain('input.txt')
    expect(wrapper.get('pre').text()).toBe('Reading input')
    expect(wrapper.get('textarea').attributes()).toHaveProperty('readonly')
    finish({
      files: [
        ...submitted.files,
        { path: 'generated.txt', content: new TextEncoder().encode('Generated content') },
      ],
      initializationMs: 100,
      executionMs: 2,
    })
    await flushPromises()
    await wrapper
      .findAll('[role="treeitem"]')
      .find((item) => item.text() === 'generated.txt')!
      .trigger('click')

    expect(wrapper.get('textarea').element.value).toBe('Generated content')
    expect(storage.save.mock.lastCall![0].selectedPath).toBe('generated.txt')
    expect(storage.save.mock.lastCall![0].files.map((file) => file.path)).toContain('generated.txt')
    expect(wrapper.get('[role="status"]').text()).toBe('Finished')
    expect(
      wrapper
        .findAll('button')
        .find((button) => button.text() === 'Run')!
        .attributes(),
    ).toHaveProperty('disabled')
    wrapper.unmount()
    expect(runtime.dispose).toHaveBeenCalled()
  })

  it('shows execution errors and keeps the project available for retry', async () => {
    runtime.run.mockRejectedValueOnce(new Error('Download failed'))
    runtime.initialize.mockResolvedValueOnce(0)
    const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Run')!
      .trigger('click')
    await flushPromises()

    expect(wrapper.get('pre').text()).toBe('Download failed')
    expect(wrapper.get('textarea').attributes()).not.toHaveProperty('readonly')
    expect(wrapper.get('textarea').element.value).toContain('Path("input.txt")')
    wrapper.unmount()
  })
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

it('keeps edits when hiding files and reopens the terminal when running from a collapsed workspace', async () => {
  runtime.initialize.mockResolvedValueOnce(0)
  const execution = deferred<RunResult>()
  runtime.run.mockImplementationOnce((_project, output, input) => {
    input?.(async () => {})
    output?.({ stream: 'stdout', text: 'Visible result\n' })
    return execution.promise
  })
  const wrapper = mount(Editor, { attachTo: document.body, global: { stubs: { CodeEditor } } })
  await flushPromises()
  await wrapper.get('textarea').setValue('print("Visible result")')
  const editor = wrapper.get('textarea').element

  await wrapper.get('button[aria-controls="project-files"]').trigger('click')
  expect(wrapper.find('[aria-label="Project files panel"]').exists()).toBe(false)
  expect(wrapper.get('textarea').element).toBe(editor)
  await wrapper.get('button[aria-controls="project-files"]').trigger('click')
  expect(wrapper.get('[role="treeitem"][data-selected]').text()).toBe('main.py')
  expect(wrapper.get('textarea').element.value).toBe('print("Visible result")')

  await wrapper.get('button[aria-label="Collapse terminal"]').trigger('click')
  expect(wrapper.get('pre').isVisible()).toBe(false)
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Run')!
    .trigger('click')
  await flushPromises()
  expect(wrapper.get('pre').isVisible()).toBe(true)
  expect(wrapper.get('pre').text()).toBe('Visible result')
  await wrapper.get('#program-input').setValue('draft input')
  await wrapper.get('button[aria-label="Collapse terminal"]').trigger('click')
  await wrapper.get('button[aria-label="Expand terminal"]').trigger('click')
  await flushPromises()
  expect(wrapper.get<HTMLInputElement>('#program-input').element.value).toBe('draft input')
  expect(wrapper.get('pre').text()).toBe('Visible result')

  execution.resolve({
    files: runtime.run.mock.lastCall![0].files,
    initializationMs: 0,
    executionMs: 1,
  })
  await flushPromises()
  wrapper.unmount()
})

const WaitingEditor = defineComponent({
  name: 'CodeEditor',
  props: ['modelValue', 'visible', 'readOnly'],
  emits: ['ready', 'failed'],
  template: '<textarea :value="modelValue" />',
})

it('prepares automatically, shows real download progress, and waits for both Python and the editor', async () => {
  const initialization = deferred<number>()
  runtime.initialize.mockReturnValueOnce(initialization.promise)
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor: WaitingEditor } } })
  await flushPromises()
  const editor = wrapper.findComponent(WaitingEditor)
  const progress = runtime.initialize.mock.calls[runtime.initialize.mock.calls.length - 1]![0]!

  expect(wrapper.text()).toContain('Preparing your Python environment')
  expect(editor.exists()).toBe(true)
  expect(editor.props('visible')).toBe(false)
  expect(editor.props('readOnly')).toBe(true)
  expect(wrapper.find('[aria-hidden="true"][inert]').exists()).toBe(true)
  progress({ phase: 'downloading', downloadedBytes: 40, totalBytes: 100, percent: 40 })
  await flushPromises()
  expect(wrapper.get('[role="progressbar"]').attributes('aria-valuenow')).toBe('40')
  expect(wrapper.text()).toContain('40%')

  progress({ phase: 'downloading', downloadedBytes: 50, totalBytes: null, percent: null })
  await flushPromises()
  expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('%')
  progress({ phase: 'starting' })
  await flushPromises()
  expect(wrapper.text()).toContain('Starting Python')
  initialization.resolve(500)
  await flushPromises()
  expect(wrapper.text()).toContain('Preparing your editor')
  expect(editor.props('visible')).toBe(false)

  editor.vm.$emit('ready')
  await flushPromises()
  expect(editor.props('visible')).toBe(true)
  expect(wrapper.find('[inert]').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('Preparing your Python environment')
  expect(wrapper.get('pre').text()).toBe('')
  wrapper.unmount()
})

it('keeps the editor hidden after its assets load until Python finishes', async () => {
  const initialization = deferred<number>()
  runtime.initialize.mockReturnValueOnce(initialization.promise)
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.find('[inert]').exists()).toBe(true)
  initialization.resolve(100)
  await flushPromises()
  expect(wrapper.find('[inert]').exists()).toBe(false)
  expect(wrapper.get('[role="status"]').text()).toBe('Ready')
  wrapper.unmount()
})

it('retries failed preparation and ignores the old attempt’s late progress and completion', async () => {
  const old = deferred<number>()
  const retry = deferred<number>()
  runtime.initialize.mockReturnValueOnce(old.promise).mockReturnValueOnce(retry.promise)
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor: WaitingEditor } } })
  await flushPromises()
  const oldProgress = runtime.initialize.mock.calls[runtime.initialize.mock.calls.length - 1]![0]!
  const calls = runtime.initialize.mock.calls.length
  wrapper.findComponent(WaitingEditor).vm.$emit('failed')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toBe('Please try again.')
  expect(runtime.dispose).toHaveBeenCalled()
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(runtime.initialize.mock.calls).toHaveLength(calls + 1)
  oldProgress({ phase: 'downloading', downloadedBytes: 99, totalBytes: 100, percent: 99 })
  old.resolve(500)
  await flushPromises()
  expect(wrapper.text()).not.toContain('99%')
  expect(wrapper.find('[inert]').exists()).toBe(true)
  wrapper.findComponent(WaitingEditor).vm.$emit('ready')
  await flushPromises()
  expect(wrapper.find('[inert]').exists()).toBe(true)
  retry.resolve(100)
  await flushPromises()
  expect(wrapper.find('[inert]').exists()).toBe(false)
  wrapper.unmount()
})

it('shows a retry screen when Python preparation fails and disposes preparation on navigation away', async () => {
  runtime.initialize.mockRejectedValueOnce(new Error('warm-up failed'))
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.text()).toContain('We couldn’t prepare your environment')
  expect(wrapper.text()).not.toContain('warm-up failed')
  const pending = deferred<number>()
  runtime.initialize.mockReturnValueOnce(pending.promise)
  await wrapper.get('button').trigger('click')
  await flushPromises()
  const progress = runtime.initialize.mock.calls[runtime.initialize.mock.calls.length - 1]![0]!
  const disposed = runtime.dispose.mock.calls.length
  const initialized = runtime.initialize.mock.calls.length
  wrapper.unmount()
  expect(runtime.dispose.mock.calls).toHaveLength(disposed + 1)
  progress({ phase: 'starting' })
  pending.resolve(100)
  await flushPromises()
  expect(runtime.initialize.mock.calls).toHaveLength(initialized)
})

it('submits empty and Unicode answers once, preserves failed answers, and disables input after exit', async () => {
  const execution = deferred<RunResult>()
  let input!: (send: CapsuleInput | null) => void
  runtime.initialize.mockResolvedValueOnce(0)
  runtime.run.mockImplementationOnce((_project, output, onInput) => {
    input = onInput!
    output?.({ stream: 'stdout', text: 'Your name: ' })
    return execution.promise
  })
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Run')!
    .trigger('click')
  expect(wrapper.get('#program-input').attributes()).toHaveProperty('disabled')
  const accepted = deferred<void>()
  const send = vi
    .fn<CapsuleInput>()
    .mockReturnValueOnce(accepted.promise)
    .mockRejectedValueOnce(new Error('Your answer could not be sent.'))
  input(send)
  await flushPromises()
  await wrapper.get('form[aria-label="Program input"]').trigger('submit')
  await wrapper.get('form[aria-label="Program input"]').trigger('submit')
  expect(send).toHaveBeenCalledExactlyOnceWith('')
  expect(wrapper.get('button[type=submit]').attributes()).toHaveProperty('disabled')
  await wrapper.get('#program-input').setValue('你好 🐍')
  accepted.resolve()
  await flushPromises()
  expect(wrapper.get<HTMLInputElement>('#program-input').element.value).toBe('你好 🐍')
  await wrapper.get('form[aria-label="Program input"]').trigger('submit')
  await flushPromises()
  expect(send).toHaveBeenLastCalledWith('你好 🐍')
  expect(wrapper.get<HTMLInputElement>('#program-input').element.value).toBe('你好 🐍')
  expect(wrapper.get('[role="alert"]').text()).toBe('Your answer could not be sent.')
  expect(wrapper.get('pre').text()).toBe('Your name:')
  input(null)
  execution.resolve({ files: [], initializationMs: 0, executionMs: 0 })
  await flushPromises()
  expect(wrapper.get('#program-input').attributes()).toHaveProperty('disabled')
  wrapper.unmount()
})

it('restores edited, generated and binary files without resurrecting deleted demo files', async () => {
  const restored = {
    version: 1 as const,
    selectedPath: 'generated.txt',
    files: [
      { path: 'main.py', content: new TextEncoder().encode('print("saved edit")') },
      { path: 'generated.txt', content: new TextEncoder().encode('saved output') },
      { path: 'data.bin', content: new Uint8Array([0, 255, 128]) },
    ],
  }
  const loading = deferred<typeof restored>()
  storage.load.mockReturnValueOnce(loading.promise)
  runtime.initialize.mockResolvedValueOnce(0)
  const saves = storage.save.mock.calls.length
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.text()).toContain('Restoring your project')
  expect(wrapper.find('textarea').exists()).toBe(false)
  loading.resolve(restored)
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('saved output')
  expect(wrapper.text()).not.toContain('input.txt')
  expect(storage.save.mock.calls).toHaveLength(saves)
  await wrapper
    .findAll('[role="treeitem"]')
    .find((item) => item.text() === 'main.py')!
    .trigger('click')
  await wrapper.get('textarea').setValue('print("new edit")')
  await flushPromises()
  const saved = storage.save.mock.lastCall![0]
  expect(saved.selectedPath).toBe('main.py')
  expect(saved.files.map((file) => file.path)).toEqual(['main.py', 'generated.txt', 'data.bin'])
  expect(saved.files[2]!.content).toEqual(new Uint8Array([0, 255, 128]))
  expect(new TextDecoder().decode(saved.files[0]!.content)).toBe('print("new edit")')
  wrapper.unmount()
})

it('keeps failed restoration closed, retries the read, and restores an empty project without demo files', async () => {
  storage.load.mockRejectedValueOnce(new Error('Storage denied'))
  runtime.initialize.mockResolvedValueOnce(0).mockResolvedValueOnce(0)
  const saves = storage.save.mock.calls.length
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(wrapper.text()).toContain('We couldn’t restore your project')
  expect(wrapper.text()).toContain('Your saved project has not been replaced')
  expect(wrapper.find('textarea').exists()).toBe(false)
  expect(storage.save.mock.calls).toHaveLength(saves)
  storage.load.mockResolvedValueOnce({ version: 1, files: [], selectedPath: '' })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Select a file to edit.')
  expect(wrapper.find('[inert]').exists()).toBe(false)
  expect(storage.save.mock.calls).toHaveLength(saves)
  wrapper.unmount()
})

it('seeds only a missing project and keeps the latest save pending despite older completions', async () => {
  runtime.initialize.mockResolvedValueOnce(0)
  const initial = deferred<void>()
  const edited = deferred<void>()
  storage.save.mockReturnValueOnce(initial.promise).mockReturnValueOnce(edited.promise)
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  await flushPromises()
  expect(storage.save.mock.lastCall![0].files.map((file) => file.path)).toEqual([
    'main.py',
    'input.txt',
  ])
  await wrapper.get('textarea').setValue('print("persist me")')
  initial.resolve()
  await flushPromises()
  expect(wrapper.text()).toContain('Saving…')
  const leaving = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(leaving)
  expect(leaving.defaultPrevented).toBe(true)
  edited.reject(new Error('Quota exceeded'))
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('Changes aren’t saved')
  expect(wrapper.text()).not.toContain('Saved on this device')
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Retry saving')!
    .trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Saved on this device')
  const savedExit = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(savedExit)
  expect(savedExit.defaultPrevented).toBe(false)
  wrapper.unmount()
})
