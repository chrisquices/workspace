// @vitest-environment node
import { expect, it, onTestFinished } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAuthentication } from '../../server/auth.ts'
import { authConfiguration } from '../../server/config.ts'
import { seedUsers } from '../../server/seed-users.ts'

const passwords = { instructor: 'Instructor test password 42!', user: 'Student test password 42!' }

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'escode-seed-'))
  const authentication = await createAuthentication(
    authConfiguration({
      BETTER_AUTH_SECRET: 'local-test-secret-with-at-least-32-characters',
      BETTER_AUTH_URL: 'http://localhost:5173',
      AUTH_DATABASE_PATH: join(directory, 'test.sqlite'),
    }),
  )
  onTestFinished(async () => {
    authentication.database.close()
    await rm(directory, { recursive: true, force: true })
  })
  const request = (path: string, body: object, cookie = '') =>
    authentication.auth.handler(
      new Request(`http://localhost:5173/api/auth/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: cookie,
        },
        body: JSON.stringify(body),
      }),
    )
  return { ...authentication, request }
}

it('seeds both roles and preserves their passwords and identities when run again', async () => {
  const fixture = await setup()
  expect(await seedUsers(fixture, passwords)).toEqual([
    { email: 'admin@gmail.com', role: 'instructor', created: true },
    { email: 'user@gmail.com', role: 'user', created: true },
  ])
  const before = fixture.database.prepare('SELECT id, password FROM account ORDER BY id').all()
  fixture.database
    .prepare('UPDATE user SET role = ? WHERE email = ?')
    .run('user', 'admin@gmail.com')
  expect(
    await seedUsers(fixture, {
      instructor: 'A different password 42!',
      user: 'Another password 42!',
    }),
  ).toEqual([
    { email: 'admin@gmail.com', role: 'instructor', created: false },
    { email: 'user@gmail.com', role: 'user', created: false },
  ])
  expect(fixture.database.prepare('SELECT id, password FROM account ORDER BY id').all()).toEqual(
    before,
  )
  expect(fixture.database.prepare('SELECT count(*) AS count FROM user').get()).toEqual({ count: 2 })

  for (const [email, role] of [
    ['admin@gmail.com', 'instructor'],
    ['user@gmail.com', 'user'],
  ] as const) {
    const response = await fixture.request('sign-in/email', { email, password: passwords[role] })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ user: { email, role } })
  }
})

it('does not allow a student to promote themselves or register another account', async () => {
  const fixture = await setup()
  await seedUsers(fixture, passwords)
  const login = await fixture.request('sign-in/email', {
    email: 'user@gmail.com',
    password: passwords.user,
  })
  const cookie = login.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')

  const update = await fixture.request(
    'update-user',
    { name: 'Student', role: 'instructor' },
    cookie,
  )
  expect(update.status).toBe(400)
  expect(await update.json()).toMatchObject({ code: 'FIELD_NOT_ALLOWED' })
  expect(
    fixture.database.prepare('SELECT name, role FROM user WHERE email = ?').get('user@gmail.com'),
  ).toEqual({ name: 'User', role: 'user' })
  const signup = await fixture.request('sign-up/email', {
    name: 'Uninvited',
    email: 'uninvited@example.test',
    password: passwords.user,
    role: 'instructor',
  })
  expect(signup.status).toBe(400)
  expect(await signup.json()).toMatchObject({ code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' })
  expect(fixture.database.prepare('SELECT count(*) AS count FROM user').get()).toEqual({ count: 2 })
})

it('rejects invalid passwords before writing and rolls back if an existing account cannot be seeded', async () => {
  const fixture = await setup()
  await expect(seedUsers(fixture, { ...passwords, user: 'short' })).rejects.toThrow('user password')
  expect(fixture.database.prepare('SELECT count(*) AS count FROM user').get()).toEqual({ count: 0 })
  const context = await fixture.auth.$context
  await context.internalAdapter.createUser(
    { name: 'Existing User', email: 'user@gmail.com', emailVerified: false },
    { method: 'email-password' },
  )

  await expect(seedUsers(fixture, passwords)).rejects.toThrow(
    'already exists without a password account',
  )
  expect(fixture.database.prepare('SELECT email FROM user').all()).toEqual([
    { email: 'user@gmail.com' },
  ])
  expect(fixture.database.prepare('SELECT count(*) AS count FROM account').get()).toEqual({
    count: 0,
  })
})
