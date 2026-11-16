import type { HttpRequest, HttpResponse } from './types'

export interface PreviewConnection {
  url: string
  close(): void
}

// Connect only the HTTP transport to Wasmer's separate static preview host.
// The application and its server remain in Capsule's local worker.
export async function connectPreview(
  request: (request: HttpRequest) => Promise<HttpResponse>,
  signal: AbortSignal,
  host = import.meta.env.VITE_CAPSULE_PREVIEW_ORIGIN,
): Promise<PreviewConnection> {
  if (!host) {
    try {
      const response = await globalThis.fetch('/__capsule/preview', { signal })
      if (!response.ok) throw new Error('No preview host')
      host = (await response.json()).origin
    } catch {
      throw new Error('A separate preview origin is not configured for this deployment.')
    }
  }
  const origin = new URL(host).origin
  if (origin === window.location.origin) throw new Error('Previews require a separate origin.')
  const iframe = document.createElement('iframe')
  const control = new MessageChannel()
  const route = new MessageChannel()
  const serverId = crypto.randomUUID()
  const url = new URL('/.wasmer/host.html', origin)
  url.searchParams.set('parentOrigin', window.location.origin)
  iframe.src = url.href
  iframe.hidden = true
  iframe.title = 'Preview connection'
  let closed = false
  function close() {
    if (closed) return
    closed = true
    route.port1.postMessage({ type: 'wasmer-sdk:http-close', serverId })
    setTimeout(() => {
      route.port1.close()
      route.port2.close()
      control.port2.close()
      control.port1.close()
      iframe.remove()
    }, 0)
    signal.removeEventListener('abort', close)
  }
  signal.addEventListener('abort', close, { once: true })
  function wait(setup: (resolve: () => void, reject: (error: Error) => void) => void) {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () =>
          finish(new Error('The preview host did not respond. Check your connection and retry.')),
        20_000,
      )
      const aborted = () => finish(new Error('Preview closed.'))
      function finish(error?: Error) {
        clearTimeout(timer)
        signal.removeEventListener('abort', aborted)
        if (error) reject(error)
        else resolve()
      }
      signal.addEventListener('abort', aborted, { once: true })
      if (signal.aborted) aborted()
      else
        setup(
          () => finish(),
          (error) => finish(error),
        )
    })
  }
  try {
    await wait((resolve, reject) => {
      iframe.onload = resolve
      iframe.onerror = () =>
        reject(new Error('The preview host could not load. Check your connection and retry.'))
      document.body.append(iframe)
    })
    await wait((resolve, reject) => {
      control.port1.onmessage = ({ data }) => {
        if (data?.type === 'wasmer-sdk:http-host-ready') resolve()
        else if (data?.type === 'wasmer-sdk:http-host-error')
          reject(new Error('The preview host could not start. Allow site storage and retry.'))
      }
      iframe.contentWindow!.postMessage({ type: 'wasmer-sdk:http-host-connect' }, origin, [
        control.port2,
      ])
    })
    await wait((resolve, reject) => {
      route.port1.onmessage = ({ data }) => {
        if (data?.serverId !== serverId || closed) return
        if (data.type === 'wasmer-sdk:http-ready') resolve()
        else if (data.type === 'wasmer-sdk:http-error')
          reject(new Error('The preview route could not open. Try again.'))
        else if (data.type === 'wasmer-sdk:http-request') {
          void request({
            method: data.method,
            path: data.path,
            headers: data.headers,
            body: data.body,
          }).then(
            (response) => {
              if (!closed)
                route.port1.postMessage(
                  {
                    type: 'wasmer-sdk:http-response',
                    serverId,
                    requestId: data.requestId,
                    ...response,
                  },
                  [response.body.buffer],
                )
            },
            () => {
              if (!closed)
                route.port1.postMessage({
                  type: 'wasmer-sdk:http-response',
                  serverId,
                  requestId: data.requestId,
                  error: 'The local server could not answer this request.',
                })
            },
          )
        }
      }
      control.port1.postMessage({ type: 'wasmer-sdk:http-register', serverId }, [route.port2])
    })
    return { url: `${origin}/`, close }
  } catch (error) {
    close()
    throw error
  }
}
