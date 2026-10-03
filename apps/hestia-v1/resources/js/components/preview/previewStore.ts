	import { get,writable } from "svelte/store";

	export interface PreviewState {
		uids: string[];
		index: number;
	}

	export const preview = writable<PreviewState | null>(null);

	// ---------------------------------------------
	// Open preview
	// ---------------------------------------------
	export function openPreview(uids: string[], startUid: string) {
		const index = uids.indexOf(startUid);

		if (index === -1) {
			return; // UID not found — do nothing
		}

		preview.set({
			uids,
			index
		});
	}

	// ---------------------------------------------
	// Close preview
	// ---------------------------------------------
	// Close preview (for both mouse and keyboard)
	export function closePreview(e?: MouseEvent | KeyboardEvent) {
		preview.set(null);

		// if (e) {
		// 	if (e instanceof MouseEvent) {
		// 		e.preventDefault(); // For mouse click
		// 	} else if (e instanceof KeyboardEvent) {
		// 		// For keyboard events
		// 		if (['Enter', 'Escape', ' ', 'Esc'].includes(e.key)) {
		// 			preview.set(null); // Close preview on relevant keys
		// 		}
		// 	}
		// } else {
		// 	// If no event passed, just close the preview
		// 	preview.set(null);
		// }
	}

	// ---------------------------------------------
	// Next item
	// ---------------------------------------------
	export function nextPreview() {
		preview.update(currentState => {
			if (!currentState) {
				return currentState; // No preview open
			}

			const lastIndex = currentState.uids.length - 1;

			if (currentState.index >= lastIndex) {
				return currentState; // Already at the end
			}

			const newState = {
				...currentState,
				index: currentState.index + 1
			};

			return newState;
		});
	}

	// ---------------------------------------------
	// Previous item
	// ---------------------------------------------
	export function prevPreview() {
		preview.update(currentState => {
			if (!currentState) {
				return currentState; // No preview open
			}

			if (currentState.index <= 0) {
				return currentState; // Already at the beginning
			}

			const newState = {
				...currentState,
				index: currentState.index - 1
			};

			return newState;
		});
	}

	export function isPreviewOpen(): boolean {
		return get(preview) !== null;
	}