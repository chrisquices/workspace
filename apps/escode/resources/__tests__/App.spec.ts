import { describe, it, expect, vi } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, onMounted } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import appRouter from '../router'

vi.mock('../../capsule', () => ({
  Capsule: class {
    initialize = vi.fn<() => Promise<number>>().mockResolvedValue(0)
    dispose = vi.fn<() => void>()
  },
}))

const storage = vi.hoisted(() => ({
  loadActiveEnvironment: vi.fn<() => Promise<string | undefined>>().mockResolvedValue(undefined),
  activate: vi.fn<(id: string) => Promise<void>>().mockResolvedValue(undefined),
  load: vi.fn<() => Promise<undefined>>().mockResolvedValue(undefined),
  save: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
}))
vi.mock('../lib/project-storage', () => ({ projectStorage: storage }))

describe('App', () => {
  it('renders the home page and navigates to the editor', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: appRouter.options.routes,
    })
    await router.push('/')
    await router.isReady()
    const wrapper = mount(App, {
      global: {
        plugins: [router],
        stubs: { CodeEditor: true },
      },
    })
    expect(wrapper.text()).toContain('You did it!')

    await router.push('/editor')
    await flushPromises()

    expect(wrapper.get('[role="tree"]').attributes('aria-label')).toBe('Project files')
    expect(wrapper.findComponent({ name: 'CodeEditor' }).exists()).toBe(true)
    wrapper.unmount()
  })
})

it('waits for pending saves and newer edits before navigating, and blocks navigation when a save fails', async () => {
  let finishFirst!: () => void
  let failSecond!: (error: Error) => void
  storage.save
    .mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishFirst = resolve
        }),
    )
    .mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          failSecond = reject
        }),
    )
  const router = createRouter({ history: createMemoryHistory(), routes: appRouter.options.routes })
  await router.push('/editor')
  await router.isReady()
  const CodeEditor = defineComponent({
    props: ['modelValue'],
    emits: ['ready', 'update:modelValue'],
    setup(_props, { emit }) {
      onMounted(() => emit('ready'))
    },
    template:
      '<textarea :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  })
  const wrapper = mount(App, { global: { plugins: [router], stubs: { CodeEditor } } })
  await flushPromises()
  const leaving = router.push('/')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/editor')
  await wrapper.get('textarea').setValue('print("latest edit")')
  finishFirst()
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/editor')
  failSecond(new Error('disk full'))
  await leaving
  expect(router.currentRoute.value.path).toBe('/editor')
  expect(wrapper.get('[role="alert"]').text()).toContain('Changes aren’t saved')
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Retry saving')!
    .trigger('click')
  await flushPromises()
  await router.push('/')
  expect(router.currentRoute.value.path).toBe('/')
  wrapper.unmount()
})
