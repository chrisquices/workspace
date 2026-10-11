import type { NetworkPolicy, Sandbox } from '@wasmer/sdk/browser'
import type { CapsuleEnvironment } from './environment'
import type { HttpRequest, HttpResponse } from './types'

export function browserNetwork(environment: CapsuleEnvironment): NetworkPolicy {
  if (!environment.network) return { mode: 'disabled' }
  const endpoint =
    import.meta.env.VITE_CAPSULE_WISP_URL ||
    (import.meta.env.DEV
      ? new URL('/__capsule/wisp/', self.location.href).href.replace(/^http/, 'ws')
      : undefined)
  if (!endpoint) return { mode: 'http' }
  return {
    mode: 'wisp',
    url: endpoint,
    dnsUrl:
      import.meta.env.VITE_CAPSULE_DNS_URL ||
      (import.meta.env.DEV ? new URL('/__capsule/dns', self.location.href).href : undefined),
  }
}

export async function browserHttp(
  sandbox: Sandbox,
  port: number,
  request: HttpRequest,
): Promise<HttpResponse> {
  const url = `${import.meta.env.BASE_URL}wasmer-sdk/dist/index.js`
  const sdk = await import(/* @vite-ignore */ url)
  return sdk.capsuleHttpRequest(sandbox, port, request)
}
