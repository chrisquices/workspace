import { writable } from 'svelte/store';

export const draggingUid = writable<string | null>(null);
