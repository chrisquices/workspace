import { expect, it, vi } from 'vitest'
import { defineComponent, onMounted } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { Capsule } from '../../capsule'
import Editor from '../pages/Editor/index.vue'

const runtime = vi.hoisted(() => ({
  construct: vi.fn<(id: string) => void>(),
  initialize: vi.fn<Capsule['initialize']>().mockResolvedValue(0),
  run: vi.fn<Capsule['run']>().mockImplementation(async (project) => ({
    files: project.files,
    initializationMs: 0,
    executionMs: 1,
  })),
  dispose: vi.fn<Capsule['dispose']>(),
  prepareEditor: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
}))
vi.mock('../../capsule', () => ({
  Capsule: class {
    constructor(id: string) {
      runtime.construct(id)
    }
    initialize = runtime.initialize
    run = runtime.run
    dispose = runtime.dispose
  },
}))
vi.mock('../../capsule/environments', () => {
  const profile = {
    id: 'expression-test',
    workspaceKey: 'test-workspace',
    name: 'Expression',
    prepareEditor: runtime.prepareEditor,
    fileTypes: [
      { extension: '.expr', language: 'javascript', runnable: true },
      { extension: '.data', language: 'json', runnable: false },
    ],
    template: {
      selectedPath: 'start.expr',
      files: [
        { path: 'start.expr', content: '1 + 2' },
        { path: 'settings.data', content: '{"answer": 3}' },
      ],
    },
  }
  return { defaultEnvironment: profile, environments: [profile], getEnvironment: () => profile }
})
const storage = vi.hoisted(() => ({
  save: vi.fn<(...args: unknown[]) => Promise<void>>().mockResolvedValue(undefined),
}))
vi.mock('../lib/project-storage', () => ({
  projectStorage: {
    load: async () => undefined,
    save: storage.save,
    loadActiveEnvironment: async () => undefined,
    activate: async () => {},
  },
}))
vi.mock('vue-router', () => ({
  onBeforeRouteLeave: vi.fn<typeof import('vue-router').onBeforeRouteLeave>(),
}))

it('derives startup labels, template, language preparation and Run eligibility from the active definition', async () => {
  const CodeEditor = defineComponent({
    props: ['modelValue', 'language', 'prepareLanguage'],
    emits: ['ready'],
    setup(_props, { emit }) {
      onMounted(() => emit('ready'))
    },
    template: '<textarea :value="modelValue" />',
  })
  const wrapper = mount(Editor, { global: { stubs: { CodeEditor } } })
  expect(wrapper.text()).toContain('Preparing your Expression environment')
  await flushPromises()
  expect(runtime.construct).toHaveBeenCalledExactlyOnceWith('expression-test')
  expect(wrapper.text()).toContain('Expression project')
  expect(wrapper.get('textarea').element.value).toBe('1 + 2')
  expect(wrapper.findComponent(CodeEditor).props('language')).toBe('javascript')
  expect(wrapper.findComponent(CodeEditor).props('prepareLanguage')).toBe(runtime.prepareEditor)
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Run')!
    .trigger('click')
  await flushPromises()
  expect(runtime.run.mock.lastCall![0].entrypoint).toBe('start.expr')
  expect(storage.save.mock.lastCall![0]).toMatchObject({ version: 1, selectedPath: 'start.expr' })
  await wrapper
    .findAll('[role="treeitem"]')
    .find((item) => item.text() === 'settings.data')!
    .trigger('click')
  expect(wrapper.findComponent(CodeEditor).props('language')).toBe('json')
  expect(
    wrapper
      .findAll('button')
      .find((button) => button.text() === 'Run')!
      .attributes(),
  ).toHaveProperty('disabled')
  wrapper.unmount()
})
