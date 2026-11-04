import {fileURLToPath} from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import {defineConfig} from 'vite';

export default defineConfig({
    plugins: [vue(), tailwindcss()],
    resolve: {
        dedupe: ['vue'],
    },
    server: {
        fs: {
            allow: [
                fileURLToPath(new URL('.', import.meta.url)),
                fileURLToPath(new URL('../../shared', import.meta.url)),
            ],
        },
    },
});
