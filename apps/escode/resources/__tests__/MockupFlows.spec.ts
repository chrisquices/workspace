import { afterEach, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { RouterView, createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import SessionCreate from '../pages/mockups/SessionCreate.vue'
import SessionReview from '../pages/mockups/SessionReview.vue'
import LoginPreview from '../pages/mockups/LoginPreview.vue'
import InvitationAccept from '../pages/mockups/InvitationAccept.vue'
import { demo } from '../pages/mockups/demo-store'
import { reviewFor, submitWork, workspaceFor } from '../pages/mockups/mock-work'
const initial = JSON.parse(JSON.stringify(demo))
const wrappers: ReturnType<typeof mount>[] = []
afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  wrappers.length = 0
  Object.assign(demo, JSON.parse(JSON.stringify(initial)))
  document.body.innerHTML = ''
})
async function open(component: Component, query = '') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/test', component },
      { path: '/:pathMatch(.*)*', component: { template: '<p>Destination</p>' } },
    ],
  })
  await router.push('/test' + query)
  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [router] } })
  wrappers.push(wrapper)
  await flushPromises()
  return { wrapper, router }
}
function clickDialogButton(text: string) {
  const button = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
    (item) => item.textContent?.trim() === text,
  )
  expect(button, `Dialog button: ${text}`).toBeDefined()
  button!.click()
}

it('preserves the date when editing a scheduled session and rejects a date in the past', async () => {
  const session = demo.sessions.find((item) => item.id === 'functions')!
  session.scheduledAt = '2099-06-01T10:00'
  const { wrapper, router } = await open(SessionCreate, '?edit=functions')
  expect(wrapper.get<HTMLInputElement>('#session-date').element.value).toBe('2099-06-01T10:00')
  await wrapper.get('#session-topic').setValue('Updated lesson')
  await wrapper.get('#session-date').setValue('2000-01-01T10:00')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.get('[role="alert"]').text()).toContain('future')
  expect(session.name).not.toBe('Updated lesson')

  await wrapper.get('#session-date').setValue('2099-06-01T10:00')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(session.name).toBe('Updated lesson')
  expect(session.scheduledAt).toBe('2099-06-01T10:00')
  expect(session.status).toBe('Upcoming')
  expect(router.currentRoute.value.path).toBe('/mockups/sessions/functions')
})

it('lets an instructor cancel navigation without losing edits, or discard without saving', async () => {
  const count = demo.sessions.length
  const { wrapper, router } = await open(SessionCreate)
  await wrapper.get('#session-topic').setValue('Unsaved lesson')
  const leaving = router.push('/elsewhere')
  await flushPromises()
  clickDialogButton('Keep editing')
  await leaving
  expect(router.currentRoute.value.path).toBe('/test')
  expect(wrapper.get<HTMLInputElement>('#session-topic').element.value).toBe('Unsaved lesson')

  const discard = router.push('/elsewhere')
  await flushPromises()
  clickDialogButton('Discard changes')
  await discard
  expect(router.currentRoute.value.path).toBe('/elsewhere')
  expect(demo.sessions).toHaveLength(count)
})

it('does not reopen a completed session when its brief is edited', async () => {
  const { wrapper } = await open(SessionCreate, '?edit=arrays')
  await wrapper.get('#session-instructions').setValue('Revised recap instructions')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(demo.sessions.find((item) => item.id === 'arrays')?.status).toBe('Completed')
})

it('shows an immutable submission snapshot and keeps feedback scoped to its learner and session', async () => {
  demo.role = 'user'
  workspaceFor('reactive', 'sam').vue![0]!.code = 'const submitted = 42'
  submitWork('reactive', 'sam')
  workspaceFor('reactive', 'sam').vue![0]!.code = 'const editedLater = 99'
  demo.role = 'instructor'
  const { wrapper } = await open(SessionReview, '?sessionId=reactive')
  expect(wrapper.get('pre').text()).toBe('const submitted = 42')
  await wrapper.get('#review-feedback').setValue('Try a reset button next.')
  await wrapper.get('form').trigger('submit')
  expect(reviewFor('reactive', 'sam').published).toBe('Try a reset button next.')
  expect(reviewFor('reactive', 'sofia').published).toBe('')
  expect(reviewFor('arrays', 'sam').published).not.toBe('Try a reset button next.')
  demo.role = 'user'
  await flushPromises()
  expect(wrapper.text()).toContain('Try a reset button next.')
  expect(workspaceFor('reactive', 'sam').vue![0]!.code).toBe('const editedLater = 99')
})

it('keeps demo login on the form for incorrect credentials and requires the enabled second step', async () => {
  demo.security.mfa = true
  const { wrapper, router } = await open(LoginPreview)
  await wrapper.get('#demo-password').setValue('wrong')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.get('[role="alert"]').text()).toContain('incorrect')
  await wrapper.get('#demo-password').setValue('password')
  await wrapper.get('form').trigger('submit')
  expect(router.currentRoute.value.path).toBe('/test')
  await wrapper.get('#login-code').setValue('000000')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.get('[role="alert"]').text()).toContain('did not match')
  await wrapper.get('#login-code').setValue('123456')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/mockups')
})

it('does not show account setup fields for a cancelled invitation', async () => {
  demo.revokedInvitations.push('leo@example.test')
  const { wrapper } = await open(InvitationAccept, '?email=leo@example.test')
  expect(wrapper.get('[role="alert"]').text()).toContain('cancelled')
  expect(wrapper.find('form').exists()).toBe(false)
})
