// @vitest-environment node
import { afterEach, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { createApp } from '../../server/app.ts'
import { createAuthentication } from '../../server/auth.ts'
import { authConfiguration } from '../../server/config.ts'
import { seedTestAccount } from './auth-fixture'

const cleanups: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanups.splice(0).reverse()) await close()
})

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'escode-auth-'))
  cleanups.push(() => rm(directory, { recursive: true, force: true }))
  const config = authConfiguration({
    BETTER_AUTH_SECRET: randomBytes(48).toString('base64url'),
    BETTER_AUTH_URL: 'http://localhost:5173',
    AUTH_DATABASE_PATH: join(directory, 'auth.sqlite'),
  })
  let authentication = await createAuthentication(config)
  const server = createApp(authentication).listen(0, '127.0.0.1')
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Test server did not bind')
  const baseURL = `http://127.0.0.1:${address.port}`
  cleanups.push(async () => {
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
    authentication.database.close()
  })
  const request = (
    path: string,
    body?: object,
    cookie?: string,
    origin = config.baseURL,
    extraHeaders: Record<string, string> = {},
  ) =>
    fetch(`${baseURL}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...extraHeaders,
        Origin: origin,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  return {
    request,
    seedAccount: () => seedTestAccount(authentication, account),
    get database() {
      return authentication.database
    },
    async reopen() {
      authentication.database.close()
      authentication = await createAuthentication(config)
      return authentication
    },
  }
}

const account = {
  name: 'Test Instructor',
  email: 'instructor@example.test',
  password: 'Test account password 42!',
}
function cookies(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
}

it('signs in an existing account, persists a session and revokes the session on sign-out', async () => {
  const fixture = await setup()
  await fixture.seedAccount()
  expect((await fixture.request('/api/me')).status).toBe(401)
  const initialSignIn = await fixture.request('/api/auth/sign-in/email', account)
  expect(initialSignIn.status).toBe(200)
  expect(initialSignIn.headers.get('set-cookie')).toContain('HttpOnly')
  expect(initialSignIn.headers.get('set-cookie')).toContain('SameSite=Lax')
  const cookie = cookies(initialSignIn)
  const profile = await fixture.request('/api/me', undefined, cookie)
  expect(profile.status).toBe(200)
  expect(profile.headers.get('cache-control')).toBe('no-store')
  expect(await profile.json()).toMatchObject({ user: { email: account.email, name: account.name } })
  const stored = fixture.database.prepare('SELECT password FROM account').get() as {
    password: string
  }
  expect(stored.password).not.toBe(account.password)
  expect(stored.password.length).toBeGreaterThan(64)

  const badPassword = await fixture.request('/api/auth/sign-in/email', {
    email: account.email,
    password: 'incorrect password',
  })
  expect(badPassword.status).toBe(401)
  const signedIn = await fixture.request('/api/auth/sign-in/email', account)
  expect(signedIn.status).toBe(200)
  const signedInCookie = cookies(signedIn)
  const signedOut = await fixture.request('/api/auth/sign-out', {}, signedInCookie)
  expect(signedOut.status).toBe(200)
  expect((await fixture.request('/api/me', undefined, signedInCookie)).status).toBe(401)

  const reopened = await fixture.reopen()
  const session = await reopened.auth.api.getSession({ headers: new Headers({ cookie }) })
  expect(session?.user.email).toBe(account.email)
})

it('rejects foreign-origin login and forged sessions', async () => {
  const fixture = await setup()
  await fixture.seedAccount()
  const blocked = await fixture.request(
    '/api/auth/sign-in/email',
    account,
    undefined,
    'https://outside.example',
  )
  expect(blocked.status).toBe(403)
  expect(fixture.database.prepare('SELECT count(*) AS count FROM session').get()).toEqual({
    count: 0,
  })
  expect(
    (await fixture.request('/api/me', undefined, 'better-auth.session_token=forged')).status,
  ).toBe(401)
})

it('rejects public registration from the trusted origin without creating users or sessions', async () => {
  const fixture = await setup()
  const blocked = await fixture.request('/api/auth/sign-up/email', account)

  expect(blocked.status).toBe(400)
  expect(await blocked.json()).toMatchObject({ code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' })
  expect(blocked.headers.get('set-cookie')).toBeNull()
  expect(fixture.database.prepare('SELECT count(*) AS count FROM user').get()).toEqual({ count: 0 })
  expect(fixture.database.prepare('SELECT count(*) AS count FROM account').get()).toEqual({
    count: 0,
  })
  expect(fixture.database.prepare('SELECT count(*) AS count FROM session').get()).toEqual({
    count: 0,
  })
})

it('limits login attempts even when a caller spoofs forwarded IP headers', async () => {
  const fixture = await setup()
  await fixture.seedAccount()
  let response: Response | undefined
  for (let index = 0; index < 11; index++) {
    response = await fixture.request(
      '/api/auth/sign-in/email',
      {
        email: account.email,
        password: 'incorrect password',
      },
      undefined,
      undefined,
      {
        'x-forwarded-for': `203.0.113.${index + 1}`,
        'x-escode-client-ip': `203.0.113.${index + 1}`,
      },
    )
  }
  expect(response?.status).toBe(429)
})

it('requires a real secret and an HTTPS production origin', () => {
  expect(() => authConfiguration({})).toThrow('BETTER_AUTH_SECRET')
  expect(() =>
    authConfiguration({ NODE_ENV: 'production', BETTER_AUTH_SECRET: 'a'.repeat(48) }),
  ).toThrow('BETTER_AUTH_URL')
  expect(() =>
    authConfiguration({
      NODE_ENV: 'production',
      BETTER_AUTH_SECRET: 'a'.repeat(48),
      BETTER_AUTH_URL: 'http://example.com',
    }),
  ).toThrow('HTTPS')
})
