import type { User } from 'better-auth'
import type { Authentication } from './auth.ts'

type SeedRole = 'instructor' | 'user'
type SeedUser = User & { role: SeedRole }

export async function seedUsers(
  authentication: Authentication,
  passwords: { instructor: string; user: string },
) {
  const context = await authentication.auth.$context
  const accounts = [
    { email: 'admin@gmail.com', name: 'Instructor', role: 'instructor' as const },
    { email: 'user@gmail.com', name: 'User', role: 'user' as const },
  ]
  const { minPasswordLength, maxPasswordLength } = context.password.config
  const prepared: ((typeof accounts)[number] & { hash: string })[] = []
  for (const account of accounts) {
    const password = passwords[account.role]
    if (!password || password.length < minPasswordLength || password.length > maxPasswordLength) {
      throw new Error(
        `The ${account.role} password must be between ${minPasswordLength} and ${maxPasswordLength} characters.`,
      )
    }
    prepared.push({ ...account, hash: await context.password.hash(password) })
  }

  return context.adapter.transaction(async (adapter) => {
    const results: { email: string; role: SeedRole; created: boolean }[] = []
    for (const account of prepared) {
      const existing = await adapter.findOne<SeedUser>({
        model: 'user',
        where: [{ field: 'email', value: account.email }],
      })
      if (existing) {
        const credential = await adapter.findOne({
          model: 'account',
          where: [
            { field: 'userId', value: existing.id },
            { field: 'providerId', value: 'credential' },
          ],
        })
        if (!credential)
          throw new Error(
            `${account.email} already exists without a password account; no credentials were replaced.`,
          )
        if (existing.role !== account.role) {
          await adapter.update({
            model: 'user',
            where: [{ field: 'id', value: existing.id }],
            update: { role: account.role, updatedAt: new Date() },
          })
        }
        results.push({ email: account.email, role: account.role, created: false })
        continue
      }
      const now = new Date()
      const user = await adapter.create<SeedUser>({
        model: 'user',
        data: {
          email: account.email,
          name: account.name,
          role: account.role,
          emailVerified: false,
          createdAt: now,
          updatedAt: now,
        },
      })
      await adapter.create({
        model: 'account',
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: 'credential',
          password: account.hash,
          createdAt: now,
          updatedAt: now,
        },
      })
      results.push({ email: account.email, role: account.role, created: true })
    }
    return results
  })
}
