import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import type { Wasmer, Sandbox } from '@wasmer/sdk/node'
import { capsuleNetwork } from '../../capsule-dev'
import { extendSdkHttp, extendSdkNetwork } from '../../capsule/sdk-http'
import { createRequestHandler } from '../../capsule/worker-handler'
import { Capsule, type CapsuleWorker, type ProjectFile } from '../../capsule'
import type {
  CapsuleRequest,
  CapsuleResponse,
  HttpRequest,
  HttpResponse,
} from '../../capsule/types'

export function file(path: string, content: string): ProjectFile {
  return { path, content: new TextEncoder().encode(content) }
}
export function text(files: ProjectFile[], path: string) {
  return new TextDecoder().decode(files.find((file) => file.path === path)?.content)
}

// Exercise the exact browser asset adaptations with real virtual HTTP and WISP.
// Only Worker construction and the WebSocket Origin header are supplied by Node.
export async function javascriptRuntime(environmentId = 'javascript') {
  const directory = await mkdtemp(join(tmpdir(), 'escode-javascript-test-'))
  const sdkDirectory = join(directory, 'node_modules/sdk')
  const sdkRoot = dirname(dirname(fileURLToPath(import.meta.resolve('@wasmer/sdk/node'))))
  const wispRoot = dirname(
    dirname(dirname(fileURLToPath(import.meta.resolve('@mercuryworkshop/wisp-js/client')))),
  )
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    plugins: [capsuleNetwork()],
    server: { host: '127.0.0.1', port: 0, ws: false },
  })
  await server.listen()
  const address = server.httpServer!.address()
  if (!address || typeof address === 'string') throw new Error('Test server did not bind')
  const origin = `http://127.0.0.1:${address.port}`
  const OriginalWebSocket = globalThis.WebSocket
  const NodeWebSocket = createRequire(import.meta.url)('ws') as {
    new (
      url: string | URL,
      protocols?: string | string[],
      options?: { headers: Record<string, string> },
    ): WebSocket
    prototype: WebSocket
  }
  globalThis.WebSocket = class extends NodeWebSocket {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols, { headers: { Origin: origin } })
    }
  } as typeof WebSocket
  let client: Wasmer | undefined
  try {
    await cp(join(sdkRoot, 'dist'), join(sdkDirectory, 'dist'), { recursive: true })
    await writeFile(
      join(sdkDirectory, 'dist/node-worker-adapter.js'),
      (await readFile(join(sdkRoot, 'dist/node-worker-adapter.js'), 'utf8')).replace(
        'void respondToNetworkRequest(data);',
        'if (!globalThis.__wasmerHandleNetworkRpc?.(data)) void respondToNetworkRequest(data);',
      ),
    )
    await symlink(join(sdkRoot, 'pkg'), join(sdkDirectory, 'pkg'))
    await writeFile(join(sdkDirectory, 'package.json'), '{"type":"module"}')
    await writeFile(
      join(sdkDirectory, 'dist/index.js'),
      extendSdkHttp(await readFile(join(sdkRoot, 'dist/index.js'), 'utf8')),
    )
    await writeFile(
      join(sdkDirectory, 'dist/wisp-network.js'),
      extendSdkNetwork(await readFile(join(sdkRoot, 'dist/wisp-network.js'), 'utf8')),
    )
    await cp(join(wispRoot, 'dist/wisp-client.mjs'), join(sdkDirectory, 'dist/wisp-client.mjs'))
    const sdk = (await import(
      /* @vite-ignore */ pathToFileURL(join(sdkDirectory, 'dist/node.js')).href
    )) as typeof import('@wasmer/sdk/node') & {
      capsuleHttpRequest(
        sandbox: Sandbox,
        port: number,
        request: HttpRequest,
      ): Promise<HttpResponse>
    }
    client = new sdk.Wasmer({
      parallelism: 2,
      cache: { directory: resolve('node_modules/.cache/wasmer') },
    })
    const handle = createRequestHandler(async () => client!, undefined, {
      network: () => ({
        mode: 'wisp',
        url: origin.replace('http:', 'ws:') + '/__capsule/wisp/',
        dnsUrl: origin + '/__capsule/dns',
      }),
      http: sdk.capsuleHttpRequest,
    })
    const worker: CapsuleWorker = {
      postMessage(request: CapsuleRequest) {
        void handle(structuredClone(request), (data) =>
          worker.onmessage?.call(
            worker as Worker,
            { data: structuredClone(data) } as MessageEvent<CapsuleResponse>,
          ),
        )
      },
      terminate: () => {},
      onmessage: null,
      onerror: null,
      onmessageerror: null,
    }
    const capsule = new Capsule(environmentId, () => worker)
    return {
      capsule,
      origin,
      async close() {
        capsule.dispose()
        await client!.close()
        await server.close()
        globalThis.WebSocket = OriginalWebSocket
        await rm(directory, { recursive: true, force: true })
      },
    }
  } catch (error) {
    await client?.close()
    await server.close()
    globalThis.WebSocket = OriginalWebSocket
    await rm(directory, { recursive: true, force: true })
    throw error
  }
}
