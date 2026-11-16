import type { RouteLocationNormalized } from 'vue-router'
import { authClient } from './auth'

export async function requireSession(to: RouteLocationNormalized) {
  try {
    const { data, error } = await authClient.getSession()
    if (!error && data) return true
  } catch {
    // Keep protected pages closed when the authentication service is unavailable.
  }
  return { name: 'login', query: { redirect: to.path } }
}

export function destinationAfterLogin(value: unknown) {
  return value === '/editor' ? '/editor' : '/'
}
