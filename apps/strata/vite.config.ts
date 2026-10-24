import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {dirname, relative} from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import {defineConfig} from 'vite';
import {createUploadPlayground} from './upload-playground';

export default defineConfig({
    plugins: [
        createUploadPlayground(),
        {
            // Vue's type resolver needs direct paths for imported .vue interfaces.
            name: 'resolve-shared-vue-type-imports',
            enforce: 'pre',
            transform(source, id) {
                if (!id.endsWith('.vue')) return;

                return source.replace(/(import\s+type\s+[^;]*?\s+from\s+)(["'])(#ui\/[^"']+\.vue)\2/g, function (_match, prefix, quote, specifier) {
                    const target = createRequire(id).resolve(specifier);
                    const path = relative(dirname(id), target).replaceAll('\\', '/');
                    return `${prefix}${quote}${path.startsWith('.') ? path : `./${path}`}${quote}`;
                });
            },
        },
        vue(),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./resources/js', import.meta.url)),
            '@assets': fileURLToPath(new URL('./resources/assets', import.meta.url)),
        },
        dedupe: ['vue'],
    },
    server: {
        fs: {
            allow: [
                fileURLToPath(new URL('.', import.meta.url)),
                fileURLToPath(new URL('../../shared/packages/js', import.meta.url)),
            ],
        },
    },
});
