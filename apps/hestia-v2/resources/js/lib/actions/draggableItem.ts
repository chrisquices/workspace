import { get } from 'svelte/store';

import { draggingUid } from '@/lib/stores/drag';
import { selected } from '@/lib/stores/selection';

export function draggableItem(node: HTMLElement, item: { uid: string }) {
    let currentItem = item;

    node.draggable = true;

    function handleDragStart(e: DragEvent) {
        if (!e.dataTransfer) {
            return;
        }

        e.dataTransfer.setData('text/plain', currentItem.uid);
        e.dataTransfer.effectAllowed = 'move';

        draggingUid.set(currentItem.uid);
        node.classList.add('!bg-primary/10');

        // Create custom drag image showing count
        const selectedItems = get(selected);
        const count = selectedItems.has(currentItem.uid)
            ? selectedItems.size
            : 1;

        const dragPreview = document.createElement('div');
        dragPreview.className =
            'bg-ultra-card px-8 py-4 text-text font-semibold rounded-md shadow-sm shadow-accent/5';
        dragPreview.textContent = `${count} item${count !== 1 ? 's' : ''}`;
        dragPreview.style.position = 'absolute';
        dragPreview.style.top = '-1000px';
        document.body.appendChild(dragPreview);

        e.dataTransfer.setDragImage(dragPreview, 0, 0);

        setTimeout(() => dragPreview.remove(), 0);
    }

    function handleDragEnd() {
        draggingUid.set(null);
        node.classList.remove('!bg-primary/10');
    }

    node.addEventListener('dragstart', handleDragStart);
    node.addEventListener('dragend', handleDragEnd);

    return {
        update(newItem: { uid: string }) {
            currentItem = newItem;
        },

        destroy() {
            node.removeEventListener('dragstart', handleDragStart);
            node.removeEventListener('dragend', handleDragEnd);
        },
    };
}
