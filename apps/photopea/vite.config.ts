import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [vue(), tailwindcss(), {
        name: 'offline-production-policy',
        apply: 'build',
        transformIndexHtml(html) {return html.replace("connect-src 'self'", "connect-src 'none'");},
    }],
    resolve: {dedupe: ['vue', '@lucide/vue']},
    server: {
        host: '127.0.0.1',
        port: 5178,
        strictPort: true,
        watch: {ignored: ['**/qa-artifacts/**']},
        fs: {allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../../shared/packages-js', import.meta.url))]},
    },
    build: {rollupOptions: {output: {manualChunks: {codecs: ['ag-psd', 'upng-js'], vue: ['vue']}}}},
    preview: {host: '127.0.0.1', port: 4178, strictPort: true},
});
