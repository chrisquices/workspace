import { createInertiaApp } from '@inertiajs/svelte';
import { router } from '@inertiajs/svelte';
import { loading } from '@/lib/stores/loading.svelte';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';


router.on('start', () => loading.startLoading());
router.on('finish', () => loading.finishLoading());

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    progress: {
        color: '#4B5563',
    },
})
