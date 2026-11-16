import type { Plugin, ViteDevServer, PreviewServer } from 'vite'
import { createServer, type IncomingMessage } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { lookup } from 'node:dns/promises'
import { server as wisp, logging } from '@mercuryworkshop/wisp-js/server'

export async function previewHostAssets() {
  return new Map([
    [
      '.wasmer/host.html',
      '<!doctype html><meta charset="utf-8"><script type="module" src="/.wasmer/host.js"></script>',
    ],
    [
      '.wasmer/host.js',
      await readFile(fileURLToPath(import.meta.resolve('@wasmer/sdk/service-worker-host')), 'utf8'),
    ],
    [
      'wasmer-service-worker.js',
      await readFile(fileURLToPath(import.meta.resolve('@wasmer/sdk/service-worker')), 'utf8'),
    ],
  ])
}

export function capsuleNetwork(): Plugin {
  async function configure(server: ViteDevServer | PreviewServer) {
    const http = server.httpServer
    if (!http) return
    const assets = await previewHostAssets()
    const preview = createServer((request, response) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname.slice(1)
      const content = assets.get(path)
      response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
      response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      response.setHeader('Cache-Control', 'no-store')
      response.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : 'text/html')
      response.statusCode = content ? 200 : 503
      response.end(content ?? 'Start a server in Escode to open its preview.')
    })
    await new Promise<void>((resolve, reject) => {
      preview.once('error', reject)
      preview.listen(0, '127.0.0.1', resolve)
    })
    const address = preview.address()
    if (!address || typeof address === 'string')
      throw new Error('The preview host could not start.')
    const previewOrigin = `http://127.0.0.1:${address.port}`
    http.once('close', () => {
      preview.closeAllConnections()
      preview.close()
    })
    logging.set_level(logging.ERROR)
    Object.assign(wisp.options, {
      hostname_whitelist: [/^registry\.npmjs\.org$/],
      port_whitelist: [443],
      allow_direct_ip: false,
      allow_private_ips: false,
      allow_loopback_ips: false,
      allow_udp_streams: false,
      stream_limit_total: 32,
    })
    function sameOrigin(request: IncomingMessage) {
      try {
        return new URL(request.headers.origin ?? '').host === request.headers.host
      } catch {
        return false
      }
    }
    http.on('upgrade', (request, socket, head) => {
      if (new URL(request.url ?? '/', 'http://localhost').pathname !== '/__capsule/wisp/') return
      if (!sameOrigin(request)) {
        socket.destroy()
        return
      }
      wisp.routeRequest(request, socket, head)
    })
    server.middlewares.use((request, response, next) => {
      const url = new URL(request.url ?? '/', 'http://localhost')
      if (url.pathname === '/__capsule/preview') {
        response.setHeader('Content-Type', 'application/json')
        response.setHeader('Cache-Control', 'no-store')
        response.end(JSON.stringify({ origin: previewOrigin }))
        return
      }
      if (url.pathname !== '/__capsule/dns') return next()
      if (url.searchParams.get('name') !== 'registry.npmjs.org') {
        response.statusCode = 403
        response.end('Registry downloads only')
        return
      }
      const type = url.searchParams.get('type') === 'AAAA' ? 28 : 1
      void lookup('registry.npmjs.org', { all: true, family: type === 28 ? 6 : 4 }).then(
        (addresses) => {
          response.setHeader('Content-Type', 'application/dns-json')
          response.end(
            JSON.stringify({
              Status: 0,
              Answer: addresses.map(({ address }) => ({ type, data: address, TTL: 60 })),
            }),
          )
        },
        () => {
          response.statusCode = 502
          response.end('Could not resolve the package registry')
        },
      )
    })
  }
  return {
    name: 'escode-local-package-network',
    configureServer: configure,
    configurePreviewServer: configure,
  }
}
