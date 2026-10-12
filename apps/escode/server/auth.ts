import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'
import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import type { AuthConfiguration } from './config.ts'

export async function createAuthentication(config: AuthConfiguration) {
  mkdirSync(dirname(config.databasePath), { recursive: true, mode: 0o700 })
  const database = new Database(config.databasePath)
  database.pragma('journal_mode = WAL')
  database.pragma('foreign_keys = ON')
  const options = {
    appName: 'Escode',
    database,
    secret: config.secret,
    baseURL: config.baseURL,
    trustedOrigins: [config.baseURL],
    emailAndPassword: { enabled: true, disableSignUp: true },
    user: {
      additionalFields: {
        role: { type: ['instructor', 'user'], required: true, defaultValue: 'user', input: false },
      },
    },
    advanced: {
      disableOriginCheck: false,
      disableCSRFCheck: false,
      ipAddress: { ipAddressHeaders: ['x-escode-client-ip'] },
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      customRules: {
        '/sign-in/email': { window: 60, max: 10 },
        '/sign-up/email': { window: 60, max: 5 },
      },
    },
  } satisfies BetterAuthOptions
  try {
    const migration = await getMigrations(options)
    await migration.runMigrations()
    const auth = betterAuth(options)
    const context = await auth.$context
    await context.checkSchema?.()
    return { auth, database }
  } catch (error) {
    database.close()
    throw error
  }
}

export type Authentication = Awaited<ReturnType<typeof createAuthentication>>
