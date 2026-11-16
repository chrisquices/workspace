import { MessageChannel, type MessagePort } from 'node:worker_threads'
import { afterEach, expect, it, vi } from 'vitest'
import type { HttpRequest, HttpResponse } from '../../capsule/types'
import { connectPreview } from '../../capsule/preview'

const ports: MessagePort[] = []
afterEach(() => {
  for (const port of ports.splice(0)) port.close()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.replaceChildren()
})

it('connects a separate preview origin, forwards HTTP and stops forwarding after close', async () => {
  vi.stubGlobal('MessageChannel', MessageChannel)
  let host!: MessagePort
  let serverId = ''
  const append = document.body.append.bind(document.body)
  vi.spyOn(document.body, 'append').mockImplementation((...nodes) => {
    append(...nodes)
    const iframe = nodes[0] as HTMLIFrameElement
    const targetWindow = iframe.contentWindow! as unknown as {
      postMessage(message: unknown, target: string, transfers: Transferable[]): void
    }
    vi.spyOn(targetWindow, 'postMessage').mockImplementation((_message, target, transfers) => {
      expect(target).toBe('https://preview.example')
      const control = transfers![0] as unknown as MessagePort
      ports.push(control)
      // Transferred ports are delivered by the MessageEvent surface.
      ;(control as unknown as globalThis.MessagePort).onmessage = (event) => {
        serverId = event.data.serverId
        host = event.ports[0]! as unknown as MessagePort
        ports.push(host)
        host.postMessage({ type: 'wasmer-sdk:http-ready', serverId })
      }
      control.postMessage({ type: 'wasmer-sdk:http-host-ready' })
    })
    queueMicrotask(() => iframe.dispatchEvent(new Event('load')))
  })
  const controller = new AbortController()
  const fetch = vi.fn<(request: HttpRequest) => Promise<HttpResponse>>(async () => ({
    status: 201,
    statusText: 'Created',
    headers: [['Content-Type', 'text/html']] as [string, string][],
    body: new TextEncoder().encode('<h1>local</h1>'),
  }))
  const preview = await connectPreview(fetch, controller.signal, 'https://preview.example')
  expect(preview.url).toBe('https://preview.example/')
  const response = new Promise<unknown>((resolve) => host.once('message', resolve))
  host.postMessage({
    type: 'wasmer-sdk:http-request',
    serverId,
    requestId: 'request-1',
    method: 'POST',
    path: '/example',
    headers: [],
    body: new Uint8Array([42]),
  })
  expect(await response).toMatchObject({
    type: 'wasmer-sdk:http-response',
    serverId,
    requestId: 'request-1',
    status: 201,
  })
  expect(fetch).toHaveBeenCalledOnce()
  expect(fetch.mock.lastCall![0].method).toBe('POST')
  expect(fetch.mock.lastCall![0].path).toBe('/example')
  expect(Array.from(fetch.mock.lastCall![0].body)).toEqual([42])
  const closed = new Promise<unknown>((resolve) => host.once('message', resolve))
  controller.abort()
  expect(await closed).toEqual({ type: 'wasmer-sdk:http-close', serverId })
  await vi.waitFor(() => expect(document.querySelector('iframe')).toBeNull())
  preview.close()
})

it('rejects same-origin previews and cleans up a host that never responds', async () => {
  const controller = new AbortController()
  const fetch = vi.fn<(request: HttpRequest) => Promise<HttpResponse>>()
  await expect(connectPreview(fetch, controller.signal, window.location.origin)).rejects.toThrow(
    'separate origin',
  )
  vi.stubGlobal('MessageChannel', MessageChannel)
  vi.useFakeTimers()
  const pending = connectPreview(fetch, controller.signal, 'https://preview.example').catch(
    (error) => error as Error,
  )
  await vi.advanceTimersByTimeAsync(20_001)
  expect(await pending).toBeInstanceOf(Error)
  expect(((await pending) as Error).message).toContain('did not respond')
  expect(document.querySelector('iframe')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})
