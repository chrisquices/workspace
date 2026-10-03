import { writable } from 'svelte/store';

export const isExternalDragging = writable(false);

export function createExternalDrop(onDrop: (files: File[]) => Promise<void>) {
    function handleExternalDragEnter() {
        isExternalDragging.set(true);
    }

    function handleExternalDragLeave() {
        isExternalDragging.set(false);
    }

    async function handleExternalDrop(files: File[]) {
        isExternalDragging.set(false);
        await onDrop(files);
    }

    return {
        handleExternalDragEnter,
        handleExternalDragLeave,
        handleExternalDrop,
    };
}
