import { createInertiaApp } from '@inertiajs/vue3';
import type { Component, DefineComponent } from 'vue';
import AppLayout from '@/layouts/AppLayout.vue';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
type InertiaPage = DefineComponent & {
    layout?: Component | Component[] | false;
};
const pages = import.meta.glob<{ default: InertiaPage }>('./pages/**/*.vue');

void createInertiaApp({
    async resolve(name) {
        const page = await pages[`./pages/${name}.vue`]?.();

        if (!page) {
            throw new Error(`Page not found: ${name}`);
        }

        page.default.layout ??= AppLayout;

        return page.default;
    },
    title(title) {
        return title ? title + ' - ' + appName : appName;
    },
    progress: {
        color: '#4B5563',
    },
});
