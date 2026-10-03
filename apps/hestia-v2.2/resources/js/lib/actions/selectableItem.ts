import { get } from 'svelte/store';

import { lastSelected, selected } from '@/lib/stores/selection';

export function selectableItem(node: HTMLElement, params?: {
	uid: string;
	singleClickSelects?: boolean;
	items?: string[];
}) {
	if (!params) {
        return;
    }

	let { uid, singleClickSelects = false, items = [] } = params;

	function onClick(e: MouseEvent) {
		// Ignore right-clicks (context menu)
		if (e.button === 2) {
            return;
        }

		// --- SHIFT CLICK (Range Selection) ---
		if (e.shiftKey) {
			e.preventDefault();
			e.stopPropagation();

			const lastUid = get(lastSelected);

			// If nothing was selected, treat current item as the start
			if (!lastUid) {
				selected.set(new Set([uid]));
				lastSelected.set(uid);

				return;
			}

			const lastIdx = items.indexOf(lastUid);
			const currentIdx = items.indexOf(uid);

			if (lastIdx !== -1 && currentIdx !== -1) {
				const start = Math.min(lastIdx, currentIdx);
				const end = Math.max(lastIdx, currentIdx);
				const rangeUids = items.slice(start, end + 1);
				selected.set(new Set(rangeUids));
			}

			return;
		}

		// --- CMD/CTRL CLICK ---
		if (e.metaKey || e.ctrlKey) {
			e.preventDefault();
			e.stopPropagation();

			selected.update(sel => {
				const next = new Set(sel);

				if (next.has(uid)) {
                    next.delete(uid);
                } else {
                    next.add(uid);
                }

				return next;
			});

			lastSelected.set(uid);

			return;
		}

		// --- NORMAL CLICK ---
		if (singleClickSelects) {
			e.preventDefault();
			e.stopPropagation();

			selected.set(new Set([uid]));
		}

		lastSelected.set(uid);
	}

	node.addEventListener('click', onClick);

	return {
		update(newParams?: { uid: string; singleClickSelects?: boolean; items?: string[] }) {
			if (!newParams) {
                return;
            }

			uid = newParams.uid;
			singleClickSelects = newParams.singleClickSelects ?? false;
			items = newParams.items ?? [];
		},
		destroy() {
			node.removeEventListener('click', onClick);
		}
	};
}
