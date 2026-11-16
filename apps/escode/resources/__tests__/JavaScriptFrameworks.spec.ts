// @vitest-environment node
import { expect, it } from 'vitest'
import { file, text, javascriptRuntime } from './javascript-runtime'

it.each(['vue', 'svelte'])(
  'installs, builds and serves an editable %s application inside embedded Edge.js',
  async (framework) => {
    const runtime = await javascriptRuntime()
    const { capsule } = runtime
    const component = framework === 'vue' ? 'App.vue' : 'App.svelte'
    const contents: Record<string, string> = {
      'package.json': JSON.stringify({
        name: 'escode-framework-test',
        private: true,
        type: 'module',
        scripts: {
          build: 'vite build --configLoader native',
          dev: 'vite --configLoader native --host 0.0.0.0 --port 3000',
        },
        dependencies: {
          vite: '7.3.1',
          ...(framework === 'vue'
            ? { vue: '3.5.43', '@vitejs/plugin-vue': '6.0.10' }
            : { svelte: '5.57.2', '@sveltejs/vite-plugin-svelte': '6.2.1' }),
        },
        pnpm: {
          overrides: { esbuild: 'npm:esbuild-wasm@0.28.2', rollup: 'npm:@rollup/wasm-node@4.64.5' },
        },
      }),
      'index.html': '<div id="app"></div><script type="module" src="/main.js"></script>',
      'vite.config.js':
        framework === 'vue'
          ? "import {defineConfig} from 'vite'; import vue from '@vitejs/plugin-vue'; export default defineConfig({plugins:[vue(),{name:'capsule-dev',enforce:'post',configResolved(c){c.optimizeDeps.noDiscovery=true;c.optimizeDeps.include=[]}}],server:{hmr:false,watch:{usePolling:true}}});"
          : "import {defineConfig} from 'vite'; import {svelte} from '@sveltejs/vite-plugin-svelte'; export default defineConfig({plugins:[svelte(),{name:'capsule-dev',enforce:'post',configResolved(c){c.optimizeDeps.noDiscovery=true;c.optimizeDeps.include=[]}}],server:{hmr:false,watch:{usePolling:true}}});",
      'main.js':
        framework === 'vue'
          ? "import {createApp} from 'vue'; import App from './App.vue'; createApp(App).mount('#app');"
          : "import {mount} from 'svelte'; import App from './App.svelte'; mount(App,{target:document.getElementById('app')});",
      [component]:
        framework === 'vue'
          ? '<script setup>import {ref} from "vue"; const count=ref(0);</script><template><button @click="count++">Vue count {{ count }}</button></template>'
          : '<script>let count=$state(0);</script><button onclick={()=>count++}>Svelte count {count}</button>',
    }
    let files = Object.entries(contents).map(([path, content]) => file(path, content))
    const output: string[] = []
    try {
      for (const action of ['install', 'build']) {
        const result = await capsule.execute(action, files, (event) => output.push(event.text))
        expect(result.error).toBeUndefined()
        files = result.files
      }
      expect(output.join('')).toContain('built in')
      expect(text(files, 'pnpm-lock.yaml')).toContain(framework)
      expect(
        files.some(
          (file) => file.path.startsWith('node_modules/') || file.path.startsWith('dist/'),
        ),
      ).toBe(false)
      let listening!: (port: number) => void
      const ready = new Promise<number>((resolve) => {
        listening = resolve
      })
      const serving = capsule.execute(
        'serve',
        files,
        (event) => output.push(event.text),
        undefined,
        (event) => {
          if (event && 'port' in event) listening(event.port)
        },
      )
      const completion = serving.catch((error) => error as Error)
      const port = await Promise.race([
        ready,
        completion.then((result) => {
          throw result instanceof Error ? result : new Error(result.error ?? 'Server exited')
        }),
      ])
      async function get(path: string) {
        const response = await capsule.fetchPreview(port, {
          method: 'GET',
          path,
          headers: [['Host', 'localhost:3000']],
          body: new Uint8Array(),
        })
        expect(response.status).toBe(200)
        return new TextDecoder().decode(response.body)
      }
      expect(await get('/')).toContain('/main.js')
      const main = await get('/main.js')
      expect(main).toContain(component)
      const compiled = await get('/' + component)
      expect(compiled).toContain(framework === 'vue' ? 'Vue count' : 'Svelte count')
      const dependencies = new Set(
        [
          ...main.matchAll(/from "(\/node_modules\/[^" ]+)"/g),
          ...compiled.matchAll(/from "(\/node_modules\/[^" ]+)"/g),
        ].map((match) => match[1]!),
      )
      expect(dependencies.size).toBeGreaterThan(0)
      for (const dependency of dependencies) expect(await get(dependency)).toContain('export')
      files = files.map((item) =>
        item.path === component
          ? file(
              component,
              contents[component]!.replace(
                framework === 'vue' ? 'Vue count' : 'Svelte count',
                'edited count',
              ),
            )
          : item,
      )
      await capsule.sync(files)
      await expect
        .poll(async () => get('/' + component + '?edited=1'), { timeout: 10_000 })
        .toContain('edited count')
      capsule.stop()
      expect(await completion).toBeInstanceOf(Error)
    } catch (error) {
      throw new Error(String(error) + '\n' + output.join(''))
    } finally {
      await runtime.close()
    }
  },
  240_000,
)
