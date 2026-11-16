// @vitest-environment node
import { expect, it, onTestFinished } from 'vitest'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { createServer as createViteServer } from 'vite'
import viteConfig from '../../vite.config.ts'
import { createApp } from '../../server/app.ts'
import { createAuthentication, type Authentication } from '../../server/auth.ts'
import { authConfiguration } from '../../server/config.ts'
import { seedTestAccount } from './auth-fixture'

it('proxies auth on the frontend origin and refuses access to local auth data and secrets', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'escode-auth-proxy-'))
  const api = createServer()
  const running: {
    authentication?: Authentication
    vite?: Awaited<ReturnType<typeof createViteServer>>
  } = {}
  onTestFinished(async () => {
    await running.vite?.close()
    api.closeAllConnections()
    if (api.listening) await new Promise<void>((resolve) => api.close(() => resolve()))
    running.authentication?.database.close()
    await rm(directory, { recursive: true, force: true })
  })
  await new Promise<void>((resolve, reject) => {
    api.once('error', reject)
    api.listen(0, '127.0.0.1', resolve)
  })
  const address = api.address()
  if (!address || typeof address === 'string') throw new Error('No API address')
  const config = viteConfig({ mode: 'test', command: 'serve' })
  running.vite = await createViteServer({
    ...config,
    configFile: false,
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      ...config.server,
      port: 0,
      host: '127.0.0.1',
      proxy: { '/api': { target: `http://127.0.0.1:${address.port}` } },
    },
  })
  await running.vite.listen()
  const origin = running.vite.resolvedUrls?.local[0]?.replace(/\/$/, '')
  if (!origin) throw new Error('No frontend address')
  running.authentication = await createAuthentication(
    authConfiguration({
      BETTER_AUTH_SECRET: randomBytes(48).toString('base64url'),
      BETTER_AUTH_URL: origin,
      AUTH_DATABASE_PATH: join(directory, 'test.sqlite'),
    }),
  )
  api.on('request', createApp(running.authentication))

  const account = {
    name: 'Proxy Test',
    email: 'proxy@example.test',
    password: 'Proxy test password 42!',
  }
  await seedTestAccount(running.authentication, account)
  const blocked = await fetch(`${origin}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...account, email: 'uninvited@example.test' }),
  })
  expect(blocked.status).toBe(400)
  expect(await blocked.json()).toMatchObject({ code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' })
  const signedIn = await fetch(`${origin}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(account),
  })
  expect(signedIn.status).toBe(200)
  const cookie = signedIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  const session = await fetch(`${origin}/api/auth/get-session`, { headers: { Cookie: cookie } })
  expect(session.status).toBe(200)
  expect(await session.json()).toMatchObject({ user: { email: 'proxy@example.test' } })
  expect((await fetch(`${origin}/.env.local`)).status).toBe(403)
  expect((await fetch(`${origin}/.data/escode.sqlite`)).status).toBe(403)
})
