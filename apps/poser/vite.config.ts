import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [vue(), tailwindcss()],
    resolve: {dedupe: ['vue', 'three']},
    server: {fs: {allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../../shared', import.meta.url))]}},
});
