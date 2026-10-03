import { writable } from 'svelte/store';

export const selected = writable<Set<string>>(new Set());
export const lastSelected = writable<string | null>(null);

export function resetSelection() {
    selected.set(new Set());
    lastSelected.set(null);
}
