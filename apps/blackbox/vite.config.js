import {resolve} from 'node:path'
import {readFile, writeFile} from 'node:fs/promises'
import tailwindcss from '@tailwindcss/vite'
import {build, defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'

const aliases = {
  '@': import.meta.dirname,
  '@css': resolve(import.meta.dirname, 'resources/css'),
  '@img': resolve(import.meta.dirname, 'resources/img'),
  '@js': resolve(import.meta.dirname, 'resources/js'),
  '@components': resolve(import.meta.dirname, 'resources/js/components'),
  '@composables': resolve(import.meta.dirname, 'resources/js/composables'),
  '@layouts': resolve(import.meta.dirname, 'resources/js/layouts'),
  '@pages': resolve(import.meta.dirname, 'resources/js/pages'),
  '@repositories': resolve(import.meta.dirname, 'resources/js/repositories'),
  '@services': resolve(import.meta.dirname, 'resources/js/services'),
}

const contentScripts = ['tiktok-main', 'tiktok-content', 'x-main', 'x-content', 'instagram-main', 'instagram-content', 'facebook-main', 'facebook-content', 'whatsapp-main', 'whatsapp-content', 'higgsfield-content', 'youtube-content', 'pornhub-content']

export default defineConfig(({mode}) => ({
  define: {__BLACKBOX_DEVELOPMENT__: 'false'},
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: 'blackbox-content-scripts',
      buildStart() {
        for (const name of contentScripts) {
          this.addWatchFile(resolve(import.meta.dirname, `resources/js/content/${name}.js`))
        }
      },
      async writeBundle() {
        // Chrome content scripts need classic scripts with their shared service bundled inside.
        for (const name of contentScripts) {
          await build({
            configFile: false,
            logLevel: 'warn',
            plugins: [vue(), tailwindcss()],
            resolve: {alias: aliases},
            define: {'process.env.NODE_ENV': JSON.stringify('production')},
            build: {
              outDir: resolve(import.meta.dirname, 'dist'),
              emptyOutDir: false,
              lib: {
                entry: resolve(import.meta.dirname, `resources/js/content/${name}.js`),
                name: 'BlackboxMedia',
                formats: ['iife'],
                fileName: () => `${name}.js`,
              },
            },
          })
        }

        if (mode === 'development') {
          const path = resolve(import.meta.dirname, 'dist/manifest.json')
          const manifest = JSON.parse(await readFile(path, 'utf8'))
          manifest.host_permissions.push('http://127.0.0.1/*')
          manifest.minimum_chrome_version = '120'
          await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`)
        }
      },
    },
  ],
  resolve: {
    alias: aliases,
  },
  build: {
    emptyOutDir: true,
    rollupOptions: {
      input: {
        newtab: resolve(import.meta.dirname, 'newtab.html'),
        sidepanel: resolve(import.meta.dirname, 'sidepanel.html'),
        media: resolve(import.meta.dirname, 'media.html'),
        background: resolve(import.meta.dirname, 'background.js'),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background'
            ? '[name].js'
            : 'assets/[name]-[hash].js',
      },
    },
  },
}))
