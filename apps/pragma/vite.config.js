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
    server: {
      fs: {
        allow: [import.meta.dirname, resolve(import.meta.dirname, '../../shared/packages/js')],
      },
    },
    build: {
      emptyOutDir: true,
      rollupOptions: {
        input: {
          newtab: resolve(import.meta.dirname, 'resources/newtab.html'),
          sidepanel: resolve(import.meta.dirname, 'resources/sidepanel.html'),
          background: resolve(import.meta.dirname, 'resources/js/background.js'),
        },
        output: {
          entryFileNames: function (chunk) {
            return chunk.name === 'background'
              ? '[name].js'
              : 'assets/[name]-[hash].js'
          },
        },
      },
    },
  }
})
