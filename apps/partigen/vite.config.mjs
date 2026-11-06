import {fileURLToPath} from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import {defineConfig} from 'vite';

export default defineConfig({
    plugins: [vue(), tailwindcss()],
    resolve: {
        alias: {'#partigen-model': fileURLToPath(new URL('./node_modules/@upscalerjs/esrgan-slim/models/x3', import.meta.url))},
        dedupe: ['vue'],
    },
    worker: {format: 'es'},
    server: {
        fs: {
            allow: [
                fileURLToPath(new URL('.', import.meta.url)),
                fileURLToPath(new URL('../../shared', import.meta.url)),
            ],
        },
    },
});
