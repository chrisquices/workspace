import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import laravel from 'laravel-vite-plugin';
import { execSync } from 'child_process';
import { defineConfig } from 'vite';
import path from 'path';

function artisanEnums() {
    return {
        name: 'artisan-enums',
        buildStart() {
            execSync('php artisan enums:generate', { stdio: 'inherit' });
        },
    };
}

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.ts'],
            refresh: true,
        }),
        inertia(),
        tailwindcss(),
        svelte(),
        wayfinder({
            formVariants: true,
        }),
        artisanEnums(),
    ],
    resolve: {
        alias: {
            '@': path.resolve('./resources/js'),
            '@img': path.resolve('./resources/img'),
            $lib: path.resolve('./resources/js/lib'),
            $img: path.resolve('./resources/img'),
        },
    },
});
