export function navigateTableItems(direction: 1 | -1, items: { uid: string }[], lastSelectedUid: string | null, onNavigate: (uid: string) => void) {
    if (items.length === 0) return;

    const currentIndex = lastSelectedUid
        ? items.findIndex((item) => item.uid === lastSelectedUid)
        : direction === 1 ? -1 : 0;

    const nextIndex = (currentIndex + direction + items.length) % items.length;
    const nextItem = items[nextIndex];

    onNavigate(nextItem.uid);
}


import { get } from 'svelte/store';

import { selected, lastSelected } from '@/lib/stores/selection';

export function getGridWidth(): number {
    const grid = document.querySelector('[data-grid]');
    if (!grid) return 1;

    const firstItem = grid.querySelector('[data-file-item]');
    if (!firstItem) return 1;

    const itemWidth = firstItem.getBoundingClientRect().width;
    const gridWidthPx = grid.getBoundingClientRect().width;

    return Math.floor(gridWidthPx / itemWidth) || 1;
}

export function navigateGridItems(
    items: any[],
    getUid: (item: any) => string,
    direction: 'left' | 'right' | 'up' | 'down',
    gridWidth: number
) {
    const lastItemSelected = get(lastSelected);

    if (!lastItemSelected && items.length > 0) {
        // No selection yet → select the first item
        const firstUid = getUid(items[0]);
        selected.set(new Set([firstUid]));
        lastSelected.set(firstUid);
        return;
    }

    const currentIndex = items.findIndex((item) => getUid(item) === lastItemSelected);
    if (currentIndex === -1) return;

    let newIndex = currentIndex;

    switch (direction) {
        case 'left':
            newIndex = Math.max(0, currentIndex - 1);
            break;
        case 'right':
            newIndex = Math.min(items.length - 1, currentIndex + 1);
            break;
        case 'up':
            newIndex = Math.max(0, currentIndex - gridWidth);
            break;
        case 'down':
            newIndex = Math.min(items.length - 1, currentIndex + gridWidth);
            break;
    }

    const newUid = getUid(items[newIndex]);
    selected.set(new Set([newUid]));
    lastSelected.set(newUid);

    const element = document.querySelector(`[data-file-item-uid="${newUid}"]`);
    element?.scrollIntoView({
        block: 'nearest',
        behavior: 'auto'
    });
}
