import { router } from '@inertiajs/svelte';

import type { Download } from '@/lib/types/downloads';

export function createRealDebridPoller(intervalMs: number = 5000) {
    let interval: ReturnType<typeof setInterval> | null = null;

    function start() {
        if (interval !== null) {
            return;
        }

        interval = setInterval(() => {
            router.reload({ only: ['downloads'] });
        }, intervalMs);
    }

    function stop() {
        if (interval !== null) {
            clearInterval(interval);
            interval = null;
        }
    }

    return { start, stop };
}

export function pullDownload(item: Download) {
    if (!item.downloadUrl) {
        return;
    }

    window.open(item.downloadUrl, '_blank');
}
