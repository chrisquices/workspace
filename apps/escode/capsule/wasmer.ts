import type { Wasmer } from '@wasmer/sdk/browser'

export async function createBrowserClient(): Promise<Wasmer> {
  if (!globalThis.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
    throw new Error(
      'The environment could not start in this page. Please reload or contact your instructor.',
    )
  }
  // Keep the SDK's relative worker, glue and Wasm URLs together, as published.
  const url = `${import.meta.env.BASE_URL}wasmer-sdk/dist/index.js`
  const { Wasmer } = (await import(/* @vite-ignore */ url)) as typeof import('@wasmer/sdk/browser')
  return new Wasmer({ parallelism: 2 })
}
