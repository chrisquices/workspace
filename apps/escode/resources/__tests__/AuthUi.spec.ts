import { beforeEach, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import appRouter from '../router'

type AuthResult = { error: { status: number } | null }
type Credentials = { email: string; password: string }

const auth = vi.hoisted(() => ({
  getSession: vi.fn<() => Promise<{ data: { user: { name: string } } | null; error: null }>>(),
  signIn: vi.fn<(credentials: Credentials) => Promise<AuthResult>>(),
  signOut: vi.fn<() => Promise<AuthResult>>(),
}))
vi.mock('../lib/auth', () => ({
  authClient: {
    getSession: auth.getSession,
    signIn: { email: auth.signIn },
    signOut: auth.signOut,
    useSession: () =>
      ref({
        data: { user: { name: 'Test User', email: 'test@example.test' } },
        isPending: false,
        error: null,
      }),
  },
}))

beforeEach(() => {
  vi.resetAllMocks()
  auth.getSession.mockResolvedValue({ data: null, error: null })
})
async function open(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: appRouter.options.routes.map((route) =>
      route.name === 'editor'
        ? {
            path: route.path,
            name: route.name,
            beforeEnter: route.beforeEnter,
            component: { template: '<p>Editor workspace</p>' },
          }
        : route,
    ),
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { router, wrapper }
}

it('requires a session, keeps failed login editable, and returns to the requested page after success', async () => {
  const { router, wrapper } = await open('/editor')
  expect(router.currentRoute.value.name).toBe('login')
  expect(router.currentRoute.value.query.redirect).toBe('/editor')
  await wrapper.get('#login-email').setValue('test@example.test')
  await wrapper.get('#login-password').setValue('wrong password')
  auth.signIn.mockResolvedValueOnce({ error: { status: 401 } })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toBe('Email or password is incorrect.')
  expect(wrapper.get<HTMLInputElement>('#login-email').element.value).toBe('test@example.test')
  expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()

  let complete!: (result: { error: null }) => void
  auth.signIn.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = resolve
      }),
  )
  await wrapper.get('#login-password').setValue('correct password')
  await wrapper.get('form').trigger('submit')
  await wrapper.get('form').trigger('submit')
  expect(auth.signIn).toHaveBeenCalledTimes(2)
  expect(wrapper.get('button[type="submit"]').attributes()).toHaveProperty('disabled')
  auth.getSession.mockResolvedValue({ data: { user: { name: 'Test User' } }, error: null })
  complete({ error: null })
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/editor')
  expect(wrapper.text()).toContain('Editor workspace')
  wrapper.unmount()
})

it('redirects the former registration page to login without exposing account creation', async () => {
  const { router, wrapper } = await open('/register')
  expect(router.currentRoute.value.name).toBe('login')
  expect(wrapper.get('button[type="submit"]').text()).toBe('Sign in')
  expect(wrapper.find('input[name="name"]').exists()).toBe(false)
  expect(wrapper.find('a[href*="register"]').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('Create an account')
  wrapper.unmount()
})

it('signs out, retaining the session view if sign-out fails', async () => {
  auth.getSession.mockResolvedValue({ data: { user: { name: 'Test User' } }, error: null })
  const { router, wrapper } = await open('/')
  expect(wrapper.text()).toContain('Signed in as test@example.test')

  auth.signOut
    .mockResolvedValueOnce({ error: { status: 500 } })
    .mockResolvedValueOnce({ error: null })
  const logout = () => wrapper.findAll('button').find((button) => button.text() === 'Sign out')!
  await logout().trigger('click')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toBe('Could not sign out. Please try again.')
  expect(router.currentRoute.value.name).toBe('home')
  await logout().trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('login')
  wrapper.unmount()
})

it('keeps protected pages closed during an outage and reports connection errors in the form', async () => {
  auth.getSession.mockRejectedValueOnce(new Error('offline'))
  const { router, wrapper } = await open('/')
  expect(router.currentRoute.value.name).toBe('login')
  auth.signIn.mockRejectedValueOnce(new Error('offline'))
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toBe('Could not connect. Please try again.')
  expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  wrapper.unmount()
})

it('does not follow an external redirect after login', async () => {
  const { router, wrapper } = await open('/login?redirect=https://outside.example')
  auth.signIn.mockResolvedValueOnce({ error: null })
  auth.getSession.mockResolvedValue({ data: { user: { name: 'Test User' } }, error: null })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/')
  wrapper.unmount()
})
