import { computed, nextTick, provide, useTemplateRef, watch } from "vue";
import { router } from "@inertiajs/vue3";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { spaceActions, tryFocus } from "@/pages/Spaces/space-grid";
import { usePreview } from "@/components/Preview";
import { useParagonClipboard } from "@/lib/paragon";
import { show as spaceShow } from "@/routes/spaces";
import type { SpaceCollection, SpaceFolder, SpaceItem, SpaceNavigationProps } from "@/types/space";
import type { PageSectionContent } from "@/components/Page";
import type ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import type SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import type DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import type DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
import type AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import type AlertDialogDeleteFiles from "@/pages/Spaces/partials/AlertDialogDeleteFiles.vue";
import type AlertDialogDeleteFilePermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilePermanently.vue";
import type AlertDialogDeleteFilesPermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilesPermanently.vue";

const itemActions = "select-all-items copy-items delete-items paste-items move-items-here clear-item-selection";

export const blockedHotkeys = {
    overlay: `toggle-details open-parent-folder open-selected-item navigate-grid ${itemActions} focus-item-search`,
    search: itemActions,
};

export function useFolderHover(target: () => string | null | undefined, enter: (uid: string) => void): void {
    watch(
        target,
        function (uid, _, onCleanup) {
            if (!uid) return;

            const timer = setTimeout(function () { return (enter(uid)); }, 2000);

            onCleanup(function () { return (clearTimeout(timer)); });
        },
    );
}

function dialogFocus() {
    const binding = {
        onClose: undefined as (() => boolean) | undefined,
        attrs: {
            'data-block-hotkeys': blockedHotkeys.overlay,

            'onCloseAutoFocus'(event: Event) {
                const restore = binding.onClose;

                binding.onClose = undefined;

                if (restore?.()) {
                    event.preventDefault();
                }
            },
        },
    };

    return binding;
}

export function useSpaceNavigation(props: SpaceNavigationProps, toggleDetails: () => void) {
    const dialogNewFolder = useTemplateRef<InstanceType<typeof DialogNewFolder>>("dialogNewFolder");
    const dialogRenameFile = useTemplateRef<InstanceType<typeof DialogRenameFile>>("dialogRenameFile");
    const alertDialogDeleteFile = useTemplateRef<InstanceType<typeof AlertDialogDeleteFile>>("alertDialogDeleteFile");
    const alertDialogDeleteFiles = useTemplateRef<InstanceType<typeof AlertDialogDeleteFiles>>("alertDialogDeleteFiles");
    const alertDialogDeleteFilePermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilePermanently>>("alertDialogDeleteFilePermanently");
    const alertDialogDeleteFilesPermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilesPermanently>>("alertDialogDeleteFilesPermanently");
    const pageSectionContent = useTemplateRef<InstanceType<typeof PageSectionContent>>("pageSectionContent");
    const itemsGrid = useTemplateRef<InstanceType<typeof ItemsGrid>>("itemsGrid");
    const spaceSearch = useTemplateRef<InstanceType<typeof SpaceSearch>>("spaceSearch");

    const cards = computed(() => itemsGrid.value?.cards);
    const clipboard = useParagonClipboard();
    const preview = usePreview();
    const destinations = computed(() => {
        const destinations = new Map<string, { parentUid: string | null, collectionUid: string, folderUid: string | null }>();

        function index(children: SpaceFolder[], parentUid: string | null): void {
            for (const folder of children) {
                destinations.set(folder.uid, {
                    parentUid: parentUid,
                    collectionUid: folder.collectionUid,
                    folderUid: folder.uid,
                });
                index(folder.children, folder.uid);
            }
        }

        for (const collection of props.selectedSpace.collections) {
            destinations.set(`co-${collection.uid}`, {
                parentUid: null,
                collectionUid: collection.uid,
                folderUid: null,
            });
            index(collection.folders, null);
        }

        return destinations;
    });

    const itemUids = computed(() => new Set(props.items.map(function (item) { return (item.uid); })));

    function focusGridContent(): void {
        if (!cards.value?.focusRoot()) {
            tryFocus(pageSectionContent.value?.$el);
        }
    }

    const deleteDialog = dialogFocus();
    const renameDialog = dialogFocus();
    const folderDialog = dialogFocus();
    let previousFolderUids = new Set<string>();

    const navigation = {
        get destinations() { return destinations.value; },

        deleteDialog: deleteDialog.attrs,
        renameDialog: renameDialog.attrs,
        newFolderDialog: {
            'data-block-hotkeys': folderDialog.attrs["data-block-hotkeys"],
            'onCloseAutoFocus': folderDialog.attrs.onCloseAutoFocus,

            'onSubmitCapture'() {
                previousFolderUids = itemUids.value;
            },

            'onCreated'(name: string) {
                let uid: string | undefined;

                for (const item of props.items) {
                    if (item.type !== "folder" || item.name !== name || previousFolderUids.has(item.uid)) {
                        continue;
                    }

                    if (uid !== undefined) return;

                    uid = item.uid;
                }

                if (uid !== undefined) {
                    folderDialog.onClose = function () { return (navigation.focusCard(uid)); };
                }
            },
        },

        newFolder(collection?: SpaceCollection): void {
            const destination = collection ?? props.selectedCollection;

            if (!destination) return;

            dialogNewFolder.value?.show(destination.uid, collection ? null : props.selectedFolder?.uid ?? null);
        },

        rename(item: SpaceItem): void {
            renameDialog.onClose = function () { return (navigation.focusCard(item.uid)); };

            dialogRenameFile.value?.show(item);
        },

        copySelection(): boolean {
            return clipboard.copy(cards.value?.selectedUids ?? []);
        },

        deleteSelection(): void {
            const grid = cards.value;

            if (grid?.hasSelection) {
                navigation.deleteItems(grid.selectedUids, grid.currentItem?.uid);
            }
        },

        deleteItems(uids: string[], originUid?: string): void {
            const items = cards.value?.orderedItems ?? [];
            const removed = new Set(uids);
            const index = items.findIndex(function (item) { return (removed.has(item.uid)); });

            if (index < 0) return;

            const location = window.location.href;

            deleteDialog.onClose = function () {
                if (window.location.href !== location) {
                    return false;
                }

                const remaining = itemUids.value;

                if (uids.some(function (uid) { return (remaining.has(uid)); })) {
                    if (!originUid || !remaining.has(originUid)) {
                        return false;
                    }

                    return navigation.focusCard(originUid);
                }

                for (let i = index + 1; i < items.length; i++) {
                    if (remaining.has(items[i].uid)) {
                        return navigation.focusCard(items[i].uid);
                    }
                }

                for (let i = index - 1; i >= 0; i--) {
                    if (remaining.has(items[i].uid)) {
                        return navigation.focusCard(items[i].uid);
                    }
                }

                return navigation.focusCard();
            };

            if (uids.length === 1) {
                const dialog = props.isTrash ? alertDialogDeleteFilePermanently : alertDialogDeleteFile;

                dialog.value?.show({
                    uid: uids[0],
                    name: items[index].name,
                });
            } else {
                const dialog = props.isTrash ? alertDialogDeleteFilesPermanently : alertDialogDeleteFiles;

                dialog.value?.show({
                    uids: [...uids],
                });
            }
        },

        async focusGrid(): Promise<void> {
            await nextTick();
            focusGridContent();
        },

        focusCard(uid?: string): boolean {
            if (uid && cards.value?.focusItem(uid)) {
                return true;
            }

            return tryFocus(pageSectionContent.value?.$el);
        },

        open(item: SpaceItem): void {
            if (item.type === "folder") {
                if (!props.isTrash) {
                    navigation.openLocation(item.uid, function () { return (navigation.focusCard(cards.value?.orderedItems[0]?.uid)); });
                }

                return;
            }

            preview.open(function () { return (props.items); }, item.uid, function (uid) { return (cards.value?.focusItem(uid) ?? false); });
        },

        openLocation(target: string, afterVisit?: () => void): void {
            const destination = destinations.value.get(target);

            if (!destination) return;

            const sameCollection = destination.collectionUid === props.selectedCollection?.uid;
            const url = spaceShow.url(destination.folderUid ? `fo-${destination.folderUid}` : `co-${destination.collectionUid}`, {
                mergeQuery: sameCollection && !props.isTrash ? {} : { search: null },
            });

            router.get(url, {}, {
                preserveState: true,
                viewTransition: false,

                onSuccess: function () { return (afterVisit && nextTick(afterVisit)); },

                onError: toastFirstValidationError,
            });
        },
    };

    provide(spaceActions, navigation);

    function canUseGridShortcuts(): boolean {
        return !document.activeElement?.closest("input, select, [role=slider], [role=combobox], [role=spinbutton], [popover]")
            && !document.querySelector("dialog[open], [data-state=open]:is([role=dialog], [role=alertdialog], [role=menu], [role=listbox])");
    }

    // Claim arrows before the sidebar tree or a menu trigger handles them.
    useHotkeys({
        config: {
            input: {
                target: globalThis.document ?? null,
                capture: true,
            },
        },
        bindings: [
            {
                id: "navigate-grid",
                keys: [
                    "arrowup",
                    "arrowdown",
                    "arrowleft",
                    "arrowright",
                    "shift+arrowup",
                    "shift+arrowdown",
                    "shift+arrowleft",
                    "shift+arrowright",
                ],
                allowInControls: true,
                stopPropagation: true,
                repeat: true,

                when: function () { return (!!cards.value?.orderedItems.length && canUseGridShortcuts()); },

                handler: function ({ event }) { cards.value?.navigate(event); },
            },
            {
                id: "open-parent-folder",
                keys: ["meta+arrowup", "ctrl+arrowup", "ctrl+meta+arrowup"],
                allowInControls: true,
                stopPropagation: true,

                when: function () { return (!props.isTrash && !!props.selectedFolder && canUseGridShortcuts()); },

                handler: function () {
                    const uid = props.selectedFolder?.uid;

                    if (!uid) return;

                    const folder = navigation.destinations.get(uid);

                    if (folder) {
                        navigation.openLocation(folder.parentUid ?? `co-${folder.collectionUid}`, function () { return (navigation.focusCard(uid)); });
                    }
                },
            },
            {
                id: "open-selected-item",
                keys: ["meta+arrowdown", "ctrl+arrowdown", "ctrl+meta+arrowdown"],
                allowInControls: true,
                stopPropagation: true,

                when: function () { return (!!cards.value?.orderedItems.length && canUseGridShortcuts()); },

                handler: function () { return (cards.value?.openSelected()); },
            },
        ],
    });

    const { state: hotkeys } = useHotkeys({
        config: {
            input: {
                target: globalThis.document ?? null,
            },
        },
        bindings: [
            {
                id: "toggle-details",
                keys: "i",
                allowInControls: true,
                when: canUseGridShortcuts,
                handler: toggleDetails,
            },
            {
                id: "focus-item-search",
                keys: "meta+f",
                allowInControls: true,
                allowInEditable: true,

                when: function () { return (spaceSearch.value !== null); },

                handler: function () { return (spaceSearch.value?.focus()); },
            },
            {
                id: "select-all-items",
                keys: "mod+a",
                allowInControls: true,
                when: canUseGridShortcuts,

                handler: function () { return (cards.value?.selectAll()); },
            },
            {
                id: "copy-items",
                keys: "mod+c",
                allowInControls: true,
                preventDefault: false,

                when: function () {
                    return clipboard.canCopy && !document
                        .getSelection()
                        ?.toString() && canUseGridShortcuts();
                },

                handler: function ({ event }) {
                    if (navigation.copySelection()) {
                        event.preventDefault();
                    }
                },
            },
            {
                id: "paste-items",
                keys: "mod+v",
                allowInControls: true,

                when: function () { return (clipboard.canPasteHere && canUseGridShortcuts()); },

                handler: clipboard.pasteHere,
            },
            {
                id: "move-items-here",

                // macOS can report Option+V as √.
                keys: ["alt+mod+v", "alt+meta+√"],
                allowInControls: true,
                preventDefault: false,

                when: function () { return (clipboard.canPasteHere && canUseGridShortcuts()); },

                handler: function ({ event }) {
                    if (event.shiftKey) return;

                    event.preventDefault();
                    clipboard.moveHere();
                },
            },
            {
                id: "delete-items",
                keys: ["meta+backspace", "meta+delete"],
                allowInControls: true,

                when: function () { return (cards.value?.hasSelection === true && canUseGridShortcuts()); },

                handler: navigation.deleteSelection,
            },
            {
                id: "clear-item-selection",
                keys: "escape",
                allowInControls: true,

                when: function () { return (cards.value?.canCancelSelection === true && canUseGridShortcuts()); },

                handler: function () { cards.value?.cancelSelection(); },
            },
        ],
    });

    function shortcut(id: string): string | undefined {
        const binding = hotkeys.value?.bindings.find(function (binding) { return (binding.id === id); });

        return binding?.shortcuts[0]?.formatted;
    }

    watch(
        itemsGrid,
        function (gridView) {
            const content = pageSectionContent.value?.$el;

            if (gridView && content && content.ownerDocument.activeElement === content) {
                focusGridContent();
            }
        },
        {
            flush: "post",
        },
    );

    return {
        navigation: navigation,
        itemsGrid: itemsGrid,
        cards: cards,
        clipboard: clipboard,
        clipboardShortcuts: computed(() => ({
            paste: shortcut("paste-items"),
            move: shortcut("move-items-here"),
        })),
        pageSectionContent: pageSectionContent,
    };
}
