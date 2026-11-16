import { randomBytes } from 'node:crypto'
import { createAuthentication } from './auth.ts'
import { authConfiguration } from './config.ts'
import { seedUsers } from './seed-users.ts'

const generate = process.argv.includes('--generate-passwords')
const passwords = {
  instructor: generate
    ? randomBytes(18).toString('base64url')
    : (process.env.SEED_INSTRUCTOR_PASSWORD ?? ''),
  user: generate ? randomBytes(18).toString('base64url') : (process.env.SEED_USER_PASSWORD ?? ''),
}

try {
  if (!passwords.instructor || !passwords.user) {
    throw new Error(
      'Set SEED_INSTRUCTOR_PASSWORD and SEED_USER_PASSWORD, or pass --generate-passwords.',
    )
  }
  const authentication = await createAuthentication(authConfiguration())
  try {
    const results = await seedUsers(authentication, passwords)
    for (const result of results) {
      console.log(
        `${result.created ? 'Created' : 'Already exists'}: ${result.email} (${result.role})`,
      )
      if (generate && result.created) console.log(`Password: ${passwords[result.role]}`)
    }
  } finally {
    authentication.database.close()
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'User seeding failed.')
  process.exitCode = 1
}
