// @vitest-environment node
import { createRequire } from 'node:module'
import { expect, it } from 'vitest'
import { javascriptRuntime } from './javascript-runtime'
import { extendSdkHttp, extendSdkNetwork } from '../../capsule/sdk-http'

it('serves the SDK preview host separately and refuses unrelated DNS and WebSocket origins', async () => {
  const runtime = await javascriptRuntime()
  try {
    const config = (await (await fetch(runtime.origin + '/__capsule/preview')).json()) as {
      origin: string
    }
    expect(new URL(config.origin).origin).not.toBe(runtime.origin)
    const host = await fetch(config.origin + '/.wasmer/host.html')
    expect(host.status).toBe(200)
    expect(host.headers.get('cross-origin-resource-policy')).toBe('cross-origin')
    expect(await host.text()).toContain('/.wasmer/host.js')
    const worker = await fetch(config.origin + '/wasmer-service-worker.js')
    expect(worker.status).toBe(200)
    expect(await worker.text()).toContain('wasmer-sdk:http-register')
    expect((await fetch(runtime.origin + '/__capsule/dns?name=localhost')).status).toBe(403)
    const RawSocket = createRequire(import.meta.url)('ws') as typeof WebSocket
    const socket = new RawSocket(runtime.origin.replace('http:', 'ws:') + '/__capsule/wisp/')
    try {
      const opened = await new Promise<boolean>((resolve) => {
        socket.addEventListener('open', () => resolve(true))
        socket.addEventListener('error', () => resolve(false))
      })
      expect(opened).toBe(false)
    } finally {
      socket.close()
    }
    const allowed = new WebSocket(runtime.origin.replace('http:', 'ws:') + '/__capsule/wisp/')
    allowed.binaryType = 'arraybuffer'
    try {
      const rejected = new Promise<Uint8Array>((resolve) => {
        allowed.addEventListener('message', (event) => {
          const bytes = new Uint8Array(event.data as ArrayBuffer)
          if (bytes[0] === 4 && bytes[1] === 1) resolve(bytes)
        })
      })
      await new Promise<void>((resolve, reject) => {
        allowed.addEventListener('open', () => resolve())
        allowed.addEventListener('error', () => reject(new Error('Proxy handshake failed')))
      })
      const hostBytes = new TextEncoder().encode('127.0.0.1')
      const packet = new Uint8Array(8 + hostBytes.length)
      packet.set([1, 1, 0, 0, 0, 1, 80, 0])
      packet.set(hostBytes, 8)
      allowed.send(packet)
      expect((await rejected)[5]).not.toBe(0)
    } finally {
      allowed.close()
    }
  } finally {
    await runtime.close()
  }
}, 20_000)

it('fails closed when SDK adapter anchors change', () => {
  expect(() => extendSdkHttp('export class Wasmer {}')).toThrow('needs review')
  expect(() => extendSdkNetwork('import client from "another-client"')).toThrow('needs review')
})
