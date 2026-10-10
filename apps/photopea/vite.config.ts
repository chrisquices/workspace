import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [vue(), tailwindcss()],
    resolve: {dedupe: ['vue']},
    server: {
        host: '127.0.0.1',
        port: 5178,
        strictPort: true,
        fs: {allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../../shared/packages-js', import.meta.url))]},
    },
    preview: {host: '127.0.0.1', port: 4178, strictPort: true},
});
