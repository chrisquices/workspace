import { describe, it, expect } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import appRouter from '../router'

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
