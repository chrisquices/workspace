import { capsuleNetwork, previewHostAssets } from './capsule-dev.ts'
import { extendSdkHttp, extendSdkNetwork } from './capsule/sdk-http.ts'
import { fileURLToPath, URL } from 'node:url'
import { readFile, readdir } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'

import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'

const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

function wasmerAssets(): Plugin {
  const sdkRoot = dirname(dirname(fileURLToPath(import.meta.resolve('@wasmer/sdk/browser'))))
  const assets = new Map<string, string>()
  async function collect(directory: string) {
    for (const entry of await readdir(join(sdkRoot, directory), { withFileTypes: true })) {
      const path = `${directory}/${entry.name}`
      if (entry.isDirectory()) await collect(path)
      else if (['.js', '.mjs', '.wasm'].includes(extname(path)))
        assets.set(`wasmer-sdk/${path}`, join(sdkRoot, path))
    }
  }
  async function contents(path: string) {
    const bytes = await readFile(path)
    if (path === join(sdkRoot, 'dist/index.js')) return extendSdkHttp(bytes.toString('utf8'))
    if (path === join(sdkRoot, 'dist/wisp-network.js'))
      return extendSdkNetwork(bytes.toString('utf8'))
    return bytes
  }
  return {
    name: 'escode-wasmer-assets',
    async configResolved() {
      await collect('dist')
      await collect('pkg')
      const wispRoot = dirname(
        dirname(dirname(fileURLToPath(import.meta.resolve('@mercuryworkshop/wisp-js/client')))),
      )
      assets.set('wasmer-sdk/dist/wisp-client.mjs', join(wispRoot, 'dist/wisp-client.mjs'))
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? '/', 'http://localhost').pathname
        const asset = assets.get(path.slice(server.config.base.length))
        if (!asset) return next()
        void contents(asset).then((content) => {
          for (const [name, value] of Object.entries(isolationHeaders))
            response.setHeader(name, value)
          response.setHeader(
            'Content-Type',
            asset.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
          )
          response.end(content)
        }, next)
      })
    },
    async generateBundle() {
      for (const [path, source] of await previewHostAssets())
        this.emitFile({ type: 'asset', fileName: `preview-host/${path}`, source })
      for (const [fileName, path] of assets) {
        this.emitFile({ type: 'asset', fileName, source: await contents(path) })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'API_')
  const proxy = { '/api': { target: `http://127.0.0.1:${env.API_PORT || 3001}` } }
  return {
    worker: { format: 'es' },
    optimizeDeps: { exclude: ['@wasmer/sdk/browser'] },
    plugins: [vue(), vueDevTools(), tailwindcss(), wasmerAssets(), capsuleNetwork()],
    resolve: {
      dedupe: ['vue', '@lucide/vue'],
      alias: {
        '@': fileURLToPath(new URL('./resources', import.meta.url)),
      },
    },
    server: {
      strictPort: true,
      proxy,
      headers: isolationHeaders,
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**'],
        allow: [
          fileURLToPath(new URL('.', import.meta.url)),
          fileURLToPath(new URL('../../shared/packages-js', import.meta.url)),
        ],
      },
    },
    preview: { headers: isolationHeaders, proxy },
  }
})
