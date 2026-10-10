import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';
import vue from '@vitejs/plugin-vue';
export default defineConfig({
    plugins: [vue()],
    resolve: {
        dedupe: ['vue', '@lucide/vue'],
        alias: {
            vue: fileURLToPath(new URL('./node_modules/vue/dist/vue.runtime.esm-bundler.js', import.meta.url)),
            '@lucide/vue': fileURLToPath(new URL('./node_modules/@lucide/vue/dist/esm/lucide-vue.mjs', import.meta.url)),
        },
    },
    test: {server: {deps: {inline: true}}, environment: 'jsdom', setupFiles: ['./tests/setup.ts'], include: ['tests/**/*.test.ts'], testTimeout: 20000},
});
