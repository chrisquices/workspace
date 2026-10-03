import { router } from '@inertiajs/svelte';

import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
import type { SidebarItem } from '@/lib/types/files';

export function createSidebar(storageKey: string, selectedUid: string | null | undefined, sidebarItems: SidebarItem[]) {
    function getAncestorUids(uid: string | null | undefined, items: SidebarItem[]): Set<string> {
        const ancestors = new Set<string>();
        let current = uid;
        while (current) {
            const item = items.find((i) => i.uid === current);
            if (!item?.parentUid) break;
            ancestors.add(item.parentUid);
            current = item.parentUid;
        }
        return ancestors;
    }

    function loadExpandedFolders(): Set<string> {
        try {
            const stored = localStorage.getItem(storageKey);
            const parsed: string[] = stored ? JSON.parse(stored) : [];
            const fromStorage = new Set<string>(parsed);
            const fromAncestors = getAncestorUids(selectedUid, sidebarItems);
            return new Set([...fromStorage, ...fromAncestors]);
        } catch {
            return getAncestorUids(selectedUid, sidebarItems);
        }
    }

    function saveExpandedFolders(folders: Set<string>): void {
        try {
            localStorage.setItem(storageKey, JSON.stringify([...folders]));
        } catch {
        }
    }

    let expandedFolders = $state<Set<string>>(loadExpandedFolders());

    function toggleSidebarFolder(uid: string, e: MouseEvent): void {
        e.preventDefault();
        e.stopPropagation();
        if (expandedFolders.has(uid)) {
            expandedFolders.delete(uid);
        } else {
            expandedFolders.add(uid);
        }
        expandedFolders = new Set(expandedFolders);
        saveExpandedFolders(expandedFolders);
    }

    function showSidebarItem(item: SidebarItem, items: SidebarItem[]): boolean {
        if (!item.parentUid) return true;
        const parent = items.find((i) => i.uid === item.parentUid);
        if (!parent) return true;
        if (parent.depth === 0) return true;
        return expandedFolders.has(parent.uid) && showSidebarItem(parent, items);
    }

    function reorderCategoryOrder(sidebarItem: SidebarItem, direction: 'up' | 'down'): void {
        router.post(
            CategoryController.reorder(),
            { categoryUid: sidebarItem.uid, direction },
            { preserveScroll: true }
        );
    }

    function updateCategoryView(sidebarItem: SidebarItem, view: 'table' | 'grid'): void {
        router.post(
            CategoryController.updateView(),
            {
                categoryUid: sidebarItem.uid,
                view: view
            },
            {
                preserveState: true,
                preserveScroll: true
            }
        );
    }

    return {
        get expandedFolders() {
            return expandedFolders;
        },
        toggleSidebarFolder,
        showSidebarItem,
        reorderCategoryOrder,
        updateCategoryView
    };
}
