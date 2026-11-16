import { describe, it, expect, vi } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, onMounted, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import appRouter from '../router'

vi.mock('../lib/auth', () => ({
  authClient: {
    getSession: async () => ({
      data: { user: { name: 'Test User', email: 'test@example.test' } },
      error: null,
    }),
    useSession: () =>
      ref({
        data: { user: { name: 'Test User', email: 'test@example.test' } },
        isPending: false,
        error: null,
      }),
    signOut: async () => ({ error: null }),
  },
}))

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
    expect(wrapper.text()).toContain('Welcome, Test User.')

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

it('opens the UI dashboard from home and reaches pages through both global navigation rails', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: appRouter.options.routes })
  await router.push('/')
  const wrapper = mount(App, { global: { plugins: [router], stubs: { CodeEditor: true } } })
  await flushPromises()

  await wrapper
    .findAll('a')
    .find((link) => link.text() === 'Open dashboard')!
    .trigger('click')
  await flushPromises()
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/mockups'))
  expect(wrapper.text()).toContain('UI preview')

  const destinations = [
    { label: 'Sessions', path: '/mockups/sessions', title: 'Sessions' },
    { label: 'People & invitations', path: '/mockups/people', title: 'People' },
    { label: 'Account settings', path: '/mockups/settings', title: 'Account settings' },
    { label: 'Workspace settings', path: '/mockups/workspace', title: 'Workspace settings' },
    { label: 'All screens & flows', path: '/mockups/flows', title: 'Every flow, in one place.' },
  ]
  for (const destination of destinations) {
    await wrapper.get(`nav a[aria-label="${destination.label}"]`).trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(destination.path))
    expect(wrapper.get('h1').text()).toBe(destination.title)
    expect(wrapper.get(`nav a[aria-label="${destination.label}"]`).attributes('aria-current')).toBe(
      'page',
    )
  }
  expect(wrapper.findAll('[data-slot="sidebar"]')).toHaveLength(2)
  expect(wrapper.findAll('nav [aria-disabled="true"]')).toHaveLength(0)
  wrapper.unmount()
})
