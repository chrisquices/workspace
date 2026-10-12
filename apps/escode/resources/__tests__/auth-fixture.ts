import type { Authentication } from '../../server/auth.ts'

export async function seedTestAccount(
  authentication: Authentication,
  account: { name: string; email: string; password: string },
) {
  const context = await authentication.auth.$context
  const password = await context.password.hash(account.password)
  const user = await context.internalAdapter.createUser(
    {
      name: account.name,
      email: account.email,
      emailVerified: false,
    },
    { method: 'email-password' },
  )
  await context.internalAdapter.linkAccount({
    userId: user.id,
    accountId: user.id,
    providerId: 'credential',
    password,
  })
}
