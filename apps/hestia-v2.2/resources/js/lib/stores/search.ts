import { router } from '@inertiajs/svelte';
import { writable } from 'svelte/store';

import { resetSelection } from '@/lib/stores/selection';

export const searchStore = writable({ query: '', isVisible: false });

searchStore.subscribe(() => {
    resetSelection();
});

router.on('start', (event) => {
    const from = window.location.pathname.split('/')[1];
    const to = new URL(event.detail.visit.url).pathname.split('/')[1];

    if (from !== to) {
        searchStore.set({ query: '', isVisible: false });
    }
});
