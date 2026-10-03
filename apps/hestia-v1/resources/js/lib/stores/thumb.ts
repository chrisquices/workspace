import { writable } from 'svelte/store';

export const thumb = writable<{ uid: string | null; ts: number | null }>({
	uid: null,
	ts: null
});