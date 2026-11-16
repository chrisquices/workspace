import { resolve } from 'node:path'

export function authConfiguration(env: NodeJS.ProcessEnv = process.env) {
  const production = env.NODE_ENV === 'production'
  const secret = env.BETTER_AUTH_SECRET
  if (!secret || secret.length < 32)
    throw new Error('Set BETTER_AUTH_SECRET to a random value of at least 32 characters.')
  if (production && !env.BETTER_AUTH_URL)
    throw new Error('Set BETTER_AUTH_URL to the public HTTPS origin.')
  const url = new URL(env.BETTER_AUTH_URL || 'http://localhost:5173')
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/' ||
    (production && url.protocol !== 'https:')
  )
    throw new Error('BETTER_AUTH_URL must be an origin, using HTTPS in production.')
  const port = Number(env.API_PORT || 3001)
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('API_PORT must be a valid port number.')
  return {
    secret,
    baseURL: url.origin,
    databasePath: resolve(env.AUTH_DATABASE_PATH || '.data/escode.sqlite'),
    port,
    host: env.API_HOST || '127.0.0.1',
    production,
  }
}

export type AuthConfiguration = ReturnType<typeof authConfiguration>
