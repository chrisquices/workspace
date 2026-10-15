import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import laravel from 'laravel-vite-plugin';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
    resolve: {
        dedupe: ['vue', '@inertiajs/vue3', '@inertiajs/core'],
        alias: {
            '@': fileURLToPath(new URL('./resources/js', import.meta.url)),
            '@components/utils': fileURLToPath(
                new URL(
                    '../../shared/packages-js/ui/src/utils.ts',
                    import.meta.url,
                ),
            ),
            '@components': fileURLToPath(
                new URL(
                    '../../shared/packages-js/ui/src/components',
                    import.meta.url,
                ),
            ),
            '@app': fileURLToPath(
                new URL('./resources/js/components/app', import.meta.url),
            ),
            '@engines': fileURLToPath(
                new URL(
                    '../../shared/packages-js/ui-interactions/src',
                    import.meta.url,
                ),
            ),
            '@assets': fileURLToPath(
                new URL('./resources/assets', import.meta.url),
            ),
        },
    },
    server: {
        fs: {
            allow: [
                fileURLToPath(new URL('.', import.meta.url)),
                fileURLToPath(
                    new URL('../../shared/packages-js', import.meta.url),
                ),
            ],
        },
    },
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.ts'],
            refresh: true,
        }),
        inertia(),
        tailwindcss(),
        vue({
            template: {
                transformAssetUrls: {
                    base: null,
                    includeAbsolute: false,
                },
            },
        }),
        wayfinder({
            formVariants: true,
        }),
    ],
});
