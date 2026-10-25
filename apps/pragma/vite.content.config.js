import {resolve} from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import {defineConfig} from 'vite'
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

export default defineConfig(function () {
  return {
    plugins: [
      vue(),
      tailwindcss(),
    ],
    resolve: {
      alias: aliases,
      dedupe: ['vue'],
    },
    build: {
      emptyOutDir: false,

      // The content script injects inline styles only after confirming a JSON document.
      cssCodeSplit: false,
      rollupOptions: {
        input: resolve(import.meta.dirname, 'resources/js/content/json-formatter.js'),
        output: {
          entryFileNames: 'json-formatter.js',
          format: 'iife',
          inlineDynamicImports: true,
        },
      },
    },
    server: {
      fs: {
        allow: [import.meta.dirname, resolve(import.meta.dirname, '../../shared/packages/js')],
      },
    },
  }
})
