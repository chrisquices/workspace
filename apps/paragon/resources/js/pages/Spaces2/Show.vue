<script setup lang="ts">
import { Head, router, usePage } from "@inertiajs/vue3";
import { ArrowDown, ArrowDownWideNarrow, ArrowUp, FileType, Grid2X2, List } from "@lucide/vue";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { computed, nextTick, reactive, shallowRef, toRef, useTemplateRef, watch } from "vue";
import type { tableSizes } from "workspace-packages/ui/table";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import type { HotkeyBinding } from "workspace-packages/ui-engines/hotkeys/types";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { useLocalPreference } from "@/lib/local-preferences";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { generateTags, saveHash } from "@/actions/App/Http/Controllers/FileController";
import type { Space, SpaceCollection, SpaceFileActions, SpaceFilterPage, SpaceFolder, SpaceItem, SpaceItemSection, SpaceSearchScope, SpaceSearchScopeOption } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import ContextMenuFileArea from "@/pages/Spaces/partials/ContextMenuFileArea.vue";
import type ContextMenuFileItems from "@/pages/Spaces/partials/ContextMenuFileItems.vue";
import SidebarFileDetails from "@/pages/Spaces/partials/SidebarFileDetails.vue";
import SidebarFileDetailsTrigger from "@/pages/Spaces/partials/SidebarFileDetailsTrigger.vue";
import AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import AlertDialogDeleteFiles from "@/pages/Spaces/partials/AlertDialogDeleteFiles.vue";
import { downloadFile, downloadFiles, getFolderPath, useParagonClipboard } from "@/lib/paragon";
import { useFileViewer } from "@/components/FileViewer";
import SidebarSpace from "@/pages/Spaces/partials/SidebarSpace.vue";
import UploadPanel from "@/pages/Spaces/partials/UploadPanel.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
import AlertDialogDeleteFilePermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilePermanently.vue";
import AlertDialogDeleteFilesPermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilesPermanently.vue";
import FilesStatusBar from "@/pages/Spaces/partials/FilesStatusBar.vue";
import { Button } from "workspace-packages/ui/button";
import { Slider } from "workspace-packages/ui/slider";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { queryParams, type QueryParams } from "@/wayfinder";
import FilesToolbar from "@/pages/Spaces/partials/FilesToolbar.vue";
import FilesBreadcrumbs from "@/pages/Spaces/partials/FilesBreadcrumbs.vue";
import FilesSelectionActionBar from "@/pages/Spaces/partials/FilesSelectionActionBar.vue";
import FilesClipboardBar from "@/pages/Spaces/partials/FilesClipboardBar.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import EmptyTrash from "@/pages/Spaces/partials/EmptyTrash.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import FilesThumbnailController from "@/pages/Spaces/partials/FilesThumbnailController.vue";
import FilesLoadingContent from "@/pages/Spaces/partials/FilesLoadingContent.vue";
import FilesGridView from "@/pages/Spaces/partials/FilesGridView.vue";
import FilesTableView from "@/pages/Spaces/partials/FilesTableView.vue";
import FilesSelection from "@/pages/Spaces/partials/FilesSelection.vue";
import FilesDragAndDrop from "@/pages/Spaces/partials/FilesDragAndDrop.vue";

const props = defineProps<{
    spaces: Space[]
    selectedSpace: Space
    collections: SpaceCollection[]
    selectedCollection: SpaceCollection | null
    folders: SpaceFolder[]
    selectedFolder: SpaceItem | null
    items: SpaceItem[]
    filters: {
        search: string
        sortBy: "name" | "type" | "size" | "created_at"
        sortDirection: "asc" | "desc"
        types: string[]
    }
    isTrash: boolean
}>();

const demo = reactive({
    tags: [
        "Video",
        "Dance",
        "TikTok Dance",
        "Anima",
        "AI Generated",
        "Aqua",
        "Konosuba",
        "Aqua (Konosuba)",
        "Blue Hair",
        "Long Hair",
        "Blue Eyes",
        "Blue Shirt",
        "Blue Skirt",
        "White Sleeves",
        "Detached Sleeves",
        "White Thighighs",
        "Textured Wall",
        "Gradient Wall",
        "Light Wood Floor",
        "...",
    ],
});

// region --- Current URL ----------------------------------------------------------------------------------------------
const currentUrl = computed(function () {
    if (props.isTrash) {
        return spaceTrash.url(`sp-${props.selectedSpace.uid}`);
    }

    if (props.selectedFolder) {
        return spaceShow.url(`fo-${props.selectedFolder.uid}`);
    }

    if (props.selectedCollection) {
        return spaceShow.url(`co-${props.selectedCollection.uid}`);
    }

    return spaceShow.url(`sp-${props.selectedSpace.uid}`);
});
// endregion

// region --- Page Title -----------------------------------------------------------------------------------------------
const pageTitle = computed(function () {
    if (props.isTrash) return "Trash";

    return props.selectedFolder?.name ?? props.selectedCollection?.name ?? props.selectedSpace.name;
});
// endregion

const preferences = reactive({
    viewMode: useLocalPreference("space.view-mode"),
    gridSize: useLocalPreference("space.grid-size"),
    tableSize: useLocalPreference("space.table-size"),

    toggleViewMode(): void {
        preferences.viewMode = preferences.viewMode === "grid" ? "table" : "grid";
    },

    tableControlSize: computed(function (): keyof typeof tableSizes {
        const sizes = ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const;

        return sizes[preferences.tableSize[0]] ?? "default";
    }),
});

// region --- File Listing Filters -------------------------------------------------------------------------------------
const pendingFileTypes = shallowRef<string[] | null>(null);
const listingFilters = {
    apply(query: QueryParams, types: string[] | null = pendingFileTypes.value): void {
        const requestedTypes = types?.slice();
        const filterQuery = requestedTypes ? { ...query, types: requestedTypes } : query;

        router.get(currentUrl.value + queryParams({
            mergeQuery: filterQuery,
        }), {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,

            onError: function (errors) {
                toastFirstValidationError(errors);
            },

            onStart: function () {
                if (requestedTypes) {
                    pendingFileTypes.value = requestedTypes;
                }
            },

            onFinish: function () {
                if (pendingFileTypes.value === requestedTypes) {
                    pendingFileTypes.value = null;
                }
            },
        });
    },
};
const sorting = reactive({
    labels: {
        name: "Name",
        type: "Type",
        size: "Size",
        created_at: "Created",
    },

    directions: {
        asc: "Ascending",
        desc: "Descending",
    },

    setField(value: unknown): void {
        if (typeof value !== "string" || !Object.hasOwn(sorting.labels, value)) {
            return;
        }

        sorting.apply(value as keyof typeof sorting.labels, props.filters.sortDirection);
    },

    apply(sortBy: typeof props.filters.sortBy, sortDirection?: typeof props.filters.sortDirection): void {
        let direction = sortDirection ?? props.filters.sortDirection;

        if (sortDirection === undefined && sortBy === props.filters.sortBy) {
            direction = direction === "asc" ? "desc" : "asc";
        }

        listingFilters.apply({
            sortBy: sortBy,
            sortDirection: direction,
        });
    },
});

const fileFilterPage = usePage<SpaceFilterPage>();
const fileTypeOptions = computed(function () {
    return [
        {
            value: "folder",
            label: "Folders",
            types: ["folder"],
        },
        ...(fileFilterPage.props.config?.fileTypeGroups ?? [])
            .filter(function (group) { return group.formats.length > 0; })
            .map(function (group) {
                return {
                    value: group.type,
                    label: group.label,
                    types: group.formats.map(function (format) { return format.key; }),
                };
            }),
    ];
});
const selectedFileTypes = computed(function () {
    return pendingFileTypes.value ?? props.filters.types;
});
const fileTypes = reactive({
    options: fileTypeOptions,
    selected: selectedFileTypes,

    label: computed(function () {
        const selected = selectedFileTypes.value;

        if (!selected.length) return "All File Types";

        const uncategorized = new Set(selected);
        const labels: string[] = [];

        for (const option of fileTypeOptions.value) {
            if (option.types.every(function (type) { return selected.includes(type); })) {
                labels.push(option.label);

                for (const type of option.types) uncategorized.delete(type);
            }
        }

        for (const type of uncategorized) labels.push(type
            .replace(/^extension:/u, "")
            .toUpperCase(),
        );

        return labels.join(", ");
    }),

    checked(types: string[]): boolean | "indeterminate" {
        const count = types.filter(function (type) { return selectedFileTypes.value.includes(type); }).length;

        if (count === 0) return false;

        return count === types.length ? true : "indeterminate";
    },

    set(types: string[], checked: unknown): void {
        if (typeof checked !== "boolean") return;

        const selected = new Set(selectedFileTypes.value);

        for (const type of types) {
            if (checked) {
                selected.add(type);
            } else {
                selected.delete(type);
            }
        }

        listingFilters.apply({}, [...selected]);
    },

    reset(): void {
        if (selectedFileTypes.value.length) {
            listingFilters.apply({}, []);
        }
    },

    clear(): void {
        listingFilters.apply({
            search: null,
        }, []);
    },
});

// endregion

const itemSections = computed(function (): SpaceItemSection[] {
    const folders: SpaceItem[] = [];
    const files: SpaceItem[] = [];

    for (const item of props.items) {
        if (item.type === "folder") {
            folders.push(item);
        } else {
            files.push(item);
        }
    }

    const sections: SpaceItemSection[] = [
        {
            label: "Folders",
            offset: 0,
            items: folders,
        },
        {
            label: "Files",
            offset: folders.length,
            items: files,
        },
    ];

    return sections.filter(function (section) {
        return section.items.length > 0;
    });
});
const fileList = reactive({
    sections: itemSections,

    loadedItems: computed(function (): SpaceItem[] {
        return itemSections.value.flatMap(function (section) {
            return section.items;
        });
    }),

    gridElement: useTemplateRef<InstanceType<typeof FilesGridView>>("filesGridView"),
    tableElement: useTemplateRef<InstanceType<typeof FilesTableView>>("filesTableView"),
});

// region --- Recent Items ---------------------------------------------------------------------------------------------
const recentItems = reactive({
    uids: new Set<string>(),

    timeout: useTimeoutFn(
        function (): void {
            recentItems.uids.clear();
        },
        2000,
        {
            immediate: false,
        },
    ),
});

watch(
    toRef(usePage(), "flash"),
    function (flash, previous) {
        const uids = flash.affectedItemUids;

        if (!uids?.length || uids === previous?.affectedItemUids) {
            return;
        }

        recentItems.uids = new Set(uids);

        recentItems.timeout.start();
    },
    {
        immediate: true,
        flush: "sync",
    },
);

watch(
    function () { return props.selectedSpace.uid; },
    function () {
        recentItems.uids.clear();
        recentItems.timeout.stop();
    },
);

// endregion

const spacePage = useTemplateRef<HTMLElement>("spacePage");
const filesSelection = useTemplateRef<InstanceType<typeof FilesSelection>>("filesSelection");
const filesThumbnailController = useTemplateRef<InstanceType<typeof FilesThumbnailController>>("filesThumbnailController");
const sidebarSpace = useTemplateRef<InstanceType<typeof SidebarSpace>>("sidebarSpace");
const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");

// region --- Search Mode ----------------------------------------------------------------------------------------------
const filesToolbar = useTemplateRef<InstanceType<typeof FilesToolbar>>("filesToolbar");
const searchShortcuts = [
    {
        scope: "folder",
        keys: ["ctrl+f", "meta+f"],
    },
    {
        scope: "collection",
        keys: ["ctrl+shift+f", "meta+shift+f"],
    },
    {
        scope: "space",
        keys: ["ctrl+alt+shift+f", "meta+alt+shift+f"],
    },
] as const;
const searchMode = reactive({
    isEnabled: Boolean(props.filters.search),
    scope: null as SpaceSearchScope | null,
    selectedTags: [] as string[],
    tagSuggestions: demo.tags.filter(function (tag) { return tag !== "..."; }),

    scopes: computed(function (): Record<SpaceSearchScope, SpaceSearchScopeOption> {
        return {
            folder: {
                label: "Folder",
                name: props.selectedFolder?.name ?? null,
            },
            collection: {
                label: "Collection",
                name: props.selectedCollection?.name ?? null,
            },
            space: {
                label: "Space",
                name: props.selectedSpace.name,
            },
        };
    }),

    defaultScope: computed(function (): SpaceSearchScope {
        if (props.selectedFolder) return "folder";

        return props.selectedCollection ? "collection" : "space";
    }),

    activeScope: computed(function (): SpaceSearchScope {
        const scope = searchMode.scope;

        return scope && searchMode.scopes[scope].name !== null ? scope : searchMode.defaultScope;
    }),

    title: computed(function (): string | undefined {
        if (!searchMode.isEnabled) return;

        const { label, name } = searchMode.scopes[searchMode.activeScope];

        return `Searching in ${label} "${name}"`;
    }),

    async open(scope: SpaceSearchScope): Promise<void> {
        searchMode.scope = scope;
        searchMode.isEnabled = true;

        await nextTick();
        filesToolbar.value?.focus();
    },

    toggle(scope: SpaceSearchScope): void {
        if (searchMode.isEnabled && searchMode.activeScope === scope) {
            searchMode.close();

            return;
        }

        void searchMode.open(scope);
    },

    close(): void {
        searchMode.isEnabled = false;
        searchMode.scope = null;
        searchMode.selectedTags = [];

        filesToolbar.value?.submit("");
    },
});

// endregion

// region --- File Viewer ----------------------------------------------------------------------------------------------
const fileViewing = reactive({
    viewer: shallowRef(useFileViewer()),
});

const fileViewerItems = computed(function () {
    return props.items.map(function (item) {
        return {
            uid: item.uid,
            name: item.name,
            artist: item.artist,
            type: item.type,
            thumbnailUrl: item.thumbnailUrl,
            metadata: item.metadata,
            tags: item.tags,
        };
    });
});

watch(
    function () { return props.selectedSpace.uid; },
    function () {
        fileViewing.viewer.close();
    },
);

// endregion

const sidebarFileDetails = useTemplateRef<InstanceType<typeof SidebarFileDetails>>("sidebarFileDetails");
const dialogNewFolder = useTemplateRef<InstanceType<typeof DialogNewFolder>>("dialogNewFolder");
const dialogRenameFile = useTemplateRef<InstanceType<typeof DialogRenameFile>>("dialogRenameFile");
const alertDialogDeleteFile = useTemplateRef<InstanceType<typeof AlertDialogDeleteFile>>("alertDialogDeleteFile");
const alertDialogDeleteFiles = useTemplateRef<InstanceType<typeof AlertDialogDeleteFiles>>("alertDialogDeleteFiles");
const deleteFilePermanentlyAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilePermanently>>("deleteFilePermanentlyAlertDialog");
const deleteFilesPermanentlyAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilesPermanently>>("deleteFilesPermanentlyAlertDialog");
const fileActions = computed<SpaceFileActions>(function () {
    const uploadDisabled = !uploadPanel.value?.canPick;

    return {
        uploadFiles: {
            disabled: uploadDisabled,

            run(): void {
                uploadPanel.value?.openFilePicker();
            },
        },
        uploadFolder: {
            disabled: uploadDisabled,

            run(): void {
                uploadPanel.value?.openFolderPicker();
            },
        },
        newFolder: {
            disabled: searchMode.isEnabled,

            run(collectionUid?: string): void {
                if (collectionUid === undefined) {
                    dialogNewFolder.value?.show();

                    return;
                }

                dialogNewFolder.value?.show({
                    collectionUid: collectionUid,
                    parentUid: null,
                });
            },
        },
    };
});
const viewerActions = reactive({
    open(uid: string): void {
        fileViewing.viewer.open(fileViewerItems, uid, viewerActions.focusItem, {
            isTrash: props.isTrash,

            rename(fileUid) {
                const file = props.items.find(function (item) {
                    return item.uid === fileUid;
                });

                if (!file) return;

                fileViewing.viewer.close();

                void nextTick(function () {
                    dialogRenameFile.value?.show(file);
                });
            },

            download(fileUid) {
                downloadFile(fileUid, "original");
            },

            deleteFile(fileUid) {
                const file = props.items.find(function (item) {
                    return item.uid === fileUid;
                });

                if (!file) return;

                fileViewing.viewer.close();

                void nextTick(function () {
                    if (props.isTrash) {
                        deleteFilePermanentlyAlertDialog.value?.show(file);
                    } else {
                        alertDialogDeleteFile.value?.show(file);
                    }
                });
            },
        });
    },

    focusItem(uid: string): boolean {
        if (!filesSelection.value?.focusItem(uid)) {
            return false;
        }

        sidebarFileDetails.value?.focus(uid);

        return true;
    },
});

const fileItemMenu = computed<Omit<InstanceType<typeof ContextMenuFileItems>["$props"], "item">>(function () {
    return {
        "processingDeleteFile": alertDialogDeleteFile.value?.processing ?? false,
        "processingDeleteFiles": alertDialogDeleteFiles.value?.processing ?? false,
        "processingDeleteFilePermanently": deleteFilePermanentlyAlertDialog.value?.processing ?? false,
        "processingDeleteFilesPermanently": deleteFilesPermanentlyAlertDialog.value?.processing ?? false,
        "processingRename": dialogRenameFile.value?.processing ?? false,
        "clipboardProcessing": fileClipboard.service.processing,
        "selectedUids": filesSelection.value?.selected ?? [],
        "isTrash": props.isTrash,
        "onOpen-file-viewer": viewerActions.open,
        "onCopy": fileClipboard.service.copy,

        "onGenerate-tags": function (uid) {
            router.visit(generateTags(uid), {
                preserveScroll: true,
                preserveState: true,
                onError: toastFirstValidationError,
            });
        },

        "onSave-hash": function (uid) {
            router.visit(saveHash(uid), {
                preserveScroll: true,
                preserveState: true,
                onError: toastFirstValidationError,
            });
        },

        "onRename": function (item) { dialogRenameFile.value?.show(item); },

        "onDownload": function (file) { downloadFile(file.uid, file.format); },

        "onDownload-zip": downloadFiles,

        "onDelete-file": function (item) { alertDialogDeleteFile.value?.show(item); },

        "onDelete-files": function (files) { alertDialogDeleteFiles.value?.show(files); },

        "onDelete-file-permanently": function (file) { deleteFilePermanentlyAlertDialog.value?.show(file); },

        "onDelete-files-permanently": function (files) { deleteFilesPermanentlyAlertDialog.value?.show(files); },
    };
});
const folderItemMenu = computed(function () {
    return Object.assign({}, fileItemMenu.value, {
        selectedUids: [],
        isTrash: false,
        processingDeleteFiles: false,
        processingDeleteFilePermanently: false,
        processingDeleteFilesPermanently: false,
    });
});
const spaceShortcuts = reactive({
    allowed(event: KeyboardEvent, options: { allowControls?: boolean, allowEditable?: boolean } = {}): boolean {
        const root = spacePage.value;
        const target = event.target;

        if (!root || !(target instanceof HTMLElement) || (target !== root.ownerDocument.body && !root.contains(target))) {
            return false;
        }

        if (fileViewing.viewer.isOpen || root.ownerDocument.querySelector("dialog[open], [role=\"dialog\"][data-state=\"open\"], [role=\"alertdialog\"][data-state=\"open\"], [role=\"menu\"][data-state=\"open\"]")) {
            return false;
        }

        if (target.isContentEditable || target.closest("input, textarea, select, [role=\"textbox\"], [role=\"searchbox\"], [role=\"combobox\"], [contenteditable]:not([contenteditable=\"false\"])")) {
            return options.allowEditable === true;
        }

        const control = target.closest("button, a[href], [role=\"checkbox\"], [role=\"slider\"], [role=\"menuitem\"]");

        return options.allowControls === true || !control;
    },
});

const selectionFocus = reactive({
    clear(): void {
        filesSelection.value?.engine?.clear();
        filesSelection.value?.engine?.setFocused(null);
        sidebarFileDetails.value?.focus(null);
    },
});

const hotkeys = reactive({
    bindings: shallowRef(useHotkeys({
        config: function () {
            return {
                input: {
                    target: spacePage.value?.ownerDocument ?? null,
                },
            };
        },

        bindings: [
            ...searchShortcuts.map(function ({ scope, keys }): HotkeyBinding {
                return {
                    id: `toggle-${scope}-search`,
                    keys: keys,
                    allowInEditable: true,
                    allowInControls: true,
                    preventDefault: false,

                    handler: function ({ event }) {
                        const targetScope = scope === "folder" ? searchMode.defaultScope : scope;

                        if (searchMode.scopes[targetScope].name === null || !spaceShortcuts.allowed(event, {
                            allowControls: true,
                            allowEditable: true,
                        })) {
                            return;
                        }

                        event.preventDefault();
                        searchMode.toggle(targetScope);
                    },
                };
            }),
            {
                id: "close-space-search",
                keys: "escape",
                allowInEditable: true,
                allowInControls: true,
                preventDefault: false,

                handler: function ({ event }) {
                    if (!searchMode.isEnabled || !spaceShortcuts.allowed(event, {
                        allowControls: true,
                        allowEditable: true,
                    })) {
                        return;
                    }

                    event.preventDefault();
                    searchMode.close();
                },
            },
            {
                id: "toggle-space-file-details",
                keys: "i",
                allowInControls: true,
                preventDefault: false,

                handler: function ({ event }) {
                    if (!sidebarFileDetails.value || !spaceShortcuts.allowed(event, {
                        allowControls: true,
                    })) {
                        return;
                    }

                    event.preventDefault();
                    sidebarFileDetails.value.toggle();
                },
            },
            {
                id: "open-parent-folder",
                keys: ["meta+arrowup", "ctrl+arrowup", "ctrl+meta+arrowup"],
                allowInControls: true,
                preventDefault: false,

                handler: function ({ event }) {
                    if (!spaceShortcuts.allowed(event) || props.isTrash || !props.selectedFolder) {
                        return;
                    }

                    event.preventDefault();
                    sidebarSpace.value?.open(getFolderPath(props.folders, props.selectedFolder.uid).at(-2)?.uid ?? null);
                },
            },
            {
                id: "open-focused-item",
                keys: ["meta+arrowdown", "ctrl+arrowdown", "ctrl+meta+arrowdown"],
                allowInControls: true,
                preventDefault: false,

                handler: function ({ event }) {
                    if (!spaceShortcuts.allowed(event)) {
                        return;
                    }

                    const item = fileList.loadedItems.find(function (candidate) { return candidate.uid === sidebarFileDetails.value?.uid; });

                    if (!item) {
                        const first = fileList.loadedItems[0];

                        if (first && viewerActions.focusItem(first.uid)) {
                            event.preventDefault();
                        }

                        return;
                    }

                    if (item.type === "folder" && props.isTrash) {
                        return;
                    }

                    event.preventDefault();

                    if (item.type === "folder") {
                        sidebarSpace.value?.open(item.uid);
                    } else {
                        viewerActions.open(item.uid);
                    }
                },
            },
            {
                id: "move-items-to-trash",
                keys: ["meta+backspace", "meta+delete"],
                allowInControls: true,
                preventDefault: false,

                handler: function ({ event }) {
                    if (!spaceShortcuts.allowed(event) || props.isTrash) {
                        return;
                    }

                    const selected = filesSelection.value?.selected ?? [];
                    const uid = selected[0] ?? sidebarFileDetails.value?.uid;

                    if (!uid) return;

                    const item = fileList.loadedItems.find(function (candidate) { return candidate.uid === uid; });

                    if (!item) return;

                    event.preventDefault();

                    if (selected.length > 1) {
                        alertDialogDeleteFiles.value?.show({
                            uids: [...selected],
                        });
                    } else {
                        alertDialogDeleteFile.value?.show({
                            uid: item.uid,
                            name: item.name,
                        });
                    }
                },
            },
        ],
    })),
});

// region --- Clipboard ------------------------------------------------------------------------------------------------
const fileClipboard = reactive({
    service: shallowRef(useParagonClipboard()),
});

useEventListener(
    function () {
        return spacePage.value?.ownerDocument as Document | undefined;
    },
    "keydown",
    function (event: KeyboardEvent) {
        if (event.defaultPrevented || event.repeat || event.shiftKey || !spaceShortcuts.allowed(event, {
            allowControls: true,
        }) || props.isTrash || !props.selectedCollection) {
            return;
        }

        const mac = hotkeys.bindings.state.value?.platform === "mac";

        if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) {
            return;
        }

        if (event.code === "KeyC" && !event.altKey) {
            if (spacePage.value?.ownerDocument
                .getSelection()
                ?.toString()) {
                return;
            }

            let uids = filesSelection.value?.selected ?? [];

            if (!uids.length && sidebarFileDetails.value?.uid) {
                uids = [sidebarFileDetails.value.uid];
            }

            if (!uids.length || fileClipboard.service.processing) {
                return;
            }

            event.preventDefault();
            fileClipboard.service.copy(uids);
        } else if (event.code === "KeyV" && fileClipboard.service.count) {
            event.preventDefault();
            fileClipboard.service.paste(props.selectedFolder?.uid ?? null, event.altKey);
        }
    },
);

// endregion

watch(
    function () {
        return [fileViewing.viewer.isOpen, fileViewing.viewer.currentUid] as const;
    },
    function ([isOpen, uid]) {
        if (isOpen && uid && fileViewing.viewer.onCloseFocus === viewerActions.focusItem) {
            sidebarFileDetails.value?.focus(uid);
        }
    },
);
</script>

<template>
    <Head :title="pageTitle" />

    <!-- Space content -->
    <div ref="spacePage" class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_[data-drop-active]]:text-accent [&_[data-drop-active]]:animate-pulse [&_[data-drop-active]]:[animation-duration:750ms]" data-slot="page" @pointerover="sidebarSpace?.prefetch($event)"
         @pointerout="sidebarSpace?.prefetch($event)" @dragstart.prevent>

        <!-- Folder Navigation -->
        <PageAside>
            <SidebarSpace
                ref="sidebarSpace"
                :key="props.selectedSpace.uid"
                :folders="props.folders"
                :space="props.selectedSpace"
                :collection="props.selectedCollection"
                :collections="props.collections"
                :selected-folder="props.selectedFolder"
                :new-folder-action="fileActions.newFolder"
                :config="folderItemMenu"
                :is-trash="props.isTrash" />
        </PageAside>

        <!-- Main -->
        <PageMain :key="props.selectedSpace.uid">

            <!-- Space -->
            <ContextMenu>
                <ContextMenuTrigger as-child>

                    <!-- File views -->
                    <Page>

                        <!-- Files -->
                        <PageSection>

                            <!-- Space Header -->
                            <PageSectionHeading class="pr-3">
                                <PageSectionHeadingTitle as="h1" class="min-w-16 flex-1">
                                    <FilesBreadcrumbs
                                        :folders="props.folders"
                                        :selected-space="props.selectedSpace"
                                        :selected-collection="props.selectedCollection"
                                        :selected-folder="props.selectedFolder"
                                        :search-title="searchMode.title"
                                        :file-actions="fileActions"
                                        :sort-by="props.filters.sortBy"
                                        :sort-direction="props.filters.sortDirection"
                                        :is-trash="props.isTrash" />
                                </PageSectionHeadingTitle>

                                <!-- <FilesSearch ref="search" class="min-w-24" :search="props.filters.search" :url="currentUrl" /> -->
                            </PageSectionHeading>

                            <FilesToolbar
                                ref="filesToolbar"
                                :is-enabled="searchMode.isEnabled"
                                :tag-suggestions="searchMode.tagSuggestions"
                                :search="props.filters.search"
                                :url="currentUrl"
                                v-model:selected-tags="searchMode.selectedTags" />

                            <PageSectionContent class="space-view-content"
                                                :data-space-folder="props.isTrash ? undefined : props.selectedFolder?.uid"
                                                :data-space-collection="!props.isTrash && !props.selectedFolder ? props.selectedCollection?.uid : undefined">
                                <FilesLoadingContent label="Searching files" :loading="filesToolbar?.loading ?? false">

                                    <!-- Space empty state -->
                                    <template v-if="!fileList.loadedItems.length">
                                        <EmptySpace v-if="!props.isTrash && !props.selectedCollection" :collections="props.collections" @open-collection="sidebarSpace?.openCollection($event)" @new-collection="sidebarSpace?.newCollection()" />
                                        <EmptySearch v-else-if="props.filters.types.length" is-filtered @clear="fileTypes.clear()" />
                                        <EmptySearch v-else-if="props.filters.search" @clear="filesToolbar?.submit('')" />
                                        <EmptyTrash v-else-if="props.isTrash" />
                                        <EmptyFolder v-else-if="props.selectedFolder" />
                                        <EmptyCollection v-else :file-actions="fileActions" />
                                    </template>

                                    <div v-else class="min-w-0">

                                        <!-- Space view transition -->
                                        <Transition
                                            mode="out-in"
                                            enter-active-class="transition-opacity duration-50 ease-out motion-reduce:transition-none"
                                            enter-from-class="opacity-0"
                                            enter-to-class="opacity-100"
                                            leave-active-class="pointer-events-none transition-opacity duration-100 ease-in motion-reduce:transition-none"
                                            leave-from-class="opacity-100"
                                            leave-to-class="opacity-0">

                                            <!-- Space files -->
                                            <FilesGridView v-if="preferences.viewMode === 'grid'" ref="filesGridView" key="grid"
                                                           :item-size="preferences.gridSize[0]"
                                                           class="flex gap-4"
                                                           :sections="fileList.sections"
                                                           :focused-uid="sidebarFileDetails?.uid"
                                                           :animated-uid="filesThumbnailController?.enabled ? filesThumbnailController.uid : null"
                                                           :recently-copied-or-moved-item-uids="recentItems.uids"
                                                           :config="fileItemMenu"
                                                           @open="$event.type === 'folder' ? !props.isTrash && sidebarSpace?.open($event.uid) : viewerActions.open($event.uid)"
                                                           @open-file-viewer="viewerActions.open($event)"
                                                           @toggle="filesSelection?.toggle"
                                                           @select-range="filesSelection?.selectRange($event)"
                                                           @clear-focus="selectionFocus.clear()"
                                                           @focus="sidebarFileDetails?.focus($event)"
                                                           @hover="filesThumbnailController?.play"
                                                           @hover-end="filesThumbnailController?.stop()"
                                                           :selected-uids="filesSelection?.selected ?? []" />

                                            <!-- Space table -->
                                            <FilesTableView v-else ref="filesTableView" key="table"
                                                            :size="preferences.tableControlSize"
                                                            class="block"
                                                            :items="fileList.loadedItems"
                                                            :focused-uid="sidebarFileDetails?.uid"
                                                            :recently-copied-or-moved-item-uids="recentItems.uids"
                                                            :config="fileItemMenu"
                                                            :sort-by="props.filters.sortBy"
                                                            :sort-direction="props.filters.sortDirection"
                                                            @open="$event.type === 'folder' ? !props.isTrash && sidebarSpace?.open($event.uid) : viewerActions.open($event.uid)"
                                                            @open-file-viewer="viewerActions.open($event)"
                                                            @toggle="filesSelection?.engine?.toggle($event)"
                                                            @toggle-all="(filesSelection?.selected.length ?? 0) === fileList.loadedItems.length ? filesSelection?.engine?.clear() : filesSelection?.engine?.selectAll()"
                                                            @select-range="filesSelection?.selectRange($event)"
                                                            @sort="sorting.apply($event)"
                                                            @focus="sidebarFileDetails?.focus($event)"
                                                            :selected-uids="filesSelection?.selected ?? []" />
                                        </Transition>
                                    </div>

                                    <FilesSelection
                                        ref="filesSelection"
                                        :element="preferences.viewMode === 'grid' ? fileList.gridElement?.$el ?? null : fileList.tableElement?.$el ?? null"
                                        :view-mode="preferences.viewMode"
                                        :grid="preferences.viewMode === 'grid' ? fileList.gridElement : null"
                                        :items="fileList.loadedItems" />
                                </FilesLoadingContent>

                                <template #footer>
                                    <FilesStatusBar :item-count="fileList.loadedItems.length">
                                        <template #filters>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger as-child>
                                                    <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle">
                                                        <FileType aria-hidden="true" />
                                                        <span>{{ fileTypes.label }}</span>
                                                    </Button>
                                                </DropdownMenuTrigger>

                                                <DropdownMenuContent side="top" align="start">

                                                    <!-- All File Types -->
                                                    <DropdownMenuCheckboxItem :model-value="!fileTypes.selected.length" @select.prevent @update:model-value="fileTypes.reset">
                                                        <span>All File Types</span>
                                                    </DropdownMenuCheckboxItem>

                                                    <DropdownMenuCheckboxItem
                                                        v-for="option in fileTypes.options"
                                                        :key="option.value"
                                                        :model-value="fileTypes.checked(option.types)"
                                                        @select.prevent
                                                        @update:model-value="fileTypes.set(option.types, $event)">
                                                        <span>{{ option.label }}</span>
                                                    </DropdownMenuCheckboxItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>

                                            <DropdownMenu>
                                                <DropdownMenuTrigger as-child>
                                                    <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle">
                                                        <ArrowDownWideNarrow aria-hidden="true" />
                                                        <span>{{ sorting.labels[props.filters.sortBy] }}</span>
                                                    </Button>
                                                </DropdownMenuTrigger>

                                                <DropdownMenuContent side="top" align="start">

                                                    <DropdownMenuRadioGroup :model-value="props.filters.sortBy" @update:model-value="sorting.setField">
                                                        <DropdownMenuRadioItem v-for="(label, field) in sorting.labels" :key="field" :value="field">{{ label }}</DropdownMenuRadioItem>
                                                    </DropdownMenuRadioGroup>
                                                </DropdownMenuContent>
                                            </DropdownMenu>

                                            <!-- Sort direction -->
                                            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" @click.exact="sorting.apply(props.filters.sortBy)">
                                                <ArrowUp v-if="props.filters.sortDirection === 'asc'" aria-hidden="true" />
                                                <ArrowDown v-else aria-hidden="true" />
                                                <span>{{ sorting.directions[props.filters.sortDirection] }}</span>
                                            </Button>

                                            <!-- View mode -->
                                            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" @click.exact="preferences.toggleViewMode()">
                                                <Grid2X2 v-if="preferences.viewMode === 'grid'" aria-hidden="true" />
                                                <List v-else aria-hidden="true" />
                                                <span>{{ preferences.viewMode === 'grid' ? 'Grid' : 'Table' }}</span>
                                            </Button>

                                            <SidebarFileDetailsTrigger :open="sidebarFileDetails?.isOpen ?? false" @toggle="sidebarFileDetails?.toggle()" />
                                        </template>

                                        <!-- Item size -->
                                        <Slider
                                            v-if="preferences.viewMode === 'grid'"
                                            size="sm"
                                            class="ms-auto w-28 shrink-0"
                                            :model-value="preferences.gridSize"
                                            :thumb-attrs="{'aria-label': 'Grid item size'}"
                                            :min="8"
                                            :max="20"
                                            :step="1"
                                            @update:model-value="preferences.gridSize = $event ?? preferences.gridSize" />

                                        <!-- Item size -->
                                        <Slider
                                            v-else
                                            size="sm"
                                            class="ms-auto w-28 shrink-0"
                                            :model-value="preferences.tableSize"
                                            :thumb-attrs="{'aria-label': 'Table item size'}"
                                            :min="0"
                                            :max="6"
                                            :step="1"
                                            @update:model-value="preferences.tableSize = $event ?? preferences.tableSize" />
                                    </FilesStatusBar>
                                </template>
                            </PageSectionContent>
                        </PageSection>
                    </Page>
                </ContextMenuTrigger>

                <ContextMenuFileArea
                    :folder-name="pageTitle"
                    :clipboard-count="fileClipboard.service.count"
                    :has-collection="Boolean(props.selectedCollection)"
                    :clipboard-processing="fileClipboard.service.processing"
                    :file-actions="fileActions"
                    :searching="searchMode.isEnabled"
                    @move="fileClipboard.service.paste(props.selectedFolder?.uid ?? null, true)"
                    @paste="fileClipboard.service.paste(props.selectedFolder?.uid ?? null)"
                    :is-trash="props.isTrash" />
            </ContextMenu>

            <TransitionGroup
                name="floating-bars"
                class="pointer-events-none absolute bottom-topbar-height-xs inset-x-2 z-20 mb-2 flex flex-col items-center gap-2"
                tag="div">
                <FilesClipboardBar
                    v-if="fileClipboard.service.count"
                    key="clipboard"
                    class="pointer-events-auto"
                    :count="fileClipboard.service.count"
                    :mac="hotkeys.bindings.state.value?.platform === 'mac'"
                    :processing="fileClipboard.service.processing"
                    :disabled="props.isTrash || !props.selectedCollection"
                    @clear="fileClipboard.service.clear()"
                    @move="fileClipboard.service.paste(props.selectedFolder?.uid ?? null, true)"
                    @paste="fileClipboard.service.paste(props.selectedFolder?.uid ?? null)" />

                <FilesSelectionActionBar
                    v-if="filesSelection?.selected.length"
                    key="selection"
                    class="pointer-events-auto"
                    :items="fileList.loadedItems"
                    :item-count="fileList.loadedItems.length"
                    :selected-count="filesSelection?.selected.length ?? 0"
                    :processing="{
                        deletePermanently: deleteFilesPermanentlyAlertDialog?.processing ?? false,
                        delete: alertDialogDeleteFiles?.processing ?? false,
                    }"
                    :clipboard-processing="fileClipboard.service.processing"
                    @select-all="filesSelection?.engine?.selectAll()"
                    @clear="filesSelection?.engine?.clear()"
                    @copy="fileClipboard.service.copy(filesSelection?.selected ?? [])"
                    :selected-uids="filesSelection?.selected ?? []"
                    :is-trash="props.isTrash"
                    @download="downloadFiles(filesSelection?.selected ?? [])"
                    @delete="alertDialogDeleteFiles?.show({uids: [...(filesSelection?.selected ?? [])]})"
                    @delete-permanently="deleteFilesPermanentlyAlertDialog?.show({uids: [...(filesSelection?.selected ?? [])]})" />
            </TransitionGroup>
        </PageMain>

        <!-- File Details -->
        <PageAside>
            <SidebarFileDetails
                ref="sidebarFileDetails"
                :key="props.selectedSpace.uid"
                :items="props.items"
                @open-file-viewer="viewerActions.open($event)"
                :selected-uids="filesSelection?.selected ?? []"
                :is-trash="props.isTrash"
                @rename="dialogRenameFile?.show($event)"
                @download="$event.type === 'folder' ? downloadFiles([$event.uid]) : downloadFile($event.uid, 'original')"
                @delete-file="props.isTrash ? deleteFilePermanentlyAlertDialog?.show($event) : alertDialogDeleteFile?.show($event)" />
        </PageAside>

        <FilesDragAndDrop :key="`FilesDragAndDrop-${props.selectedSpace.uid}`" :element="spacePage ?? null" :items="fileList.loadedItems" :folders="props.folders" :collection="props.selectedCollection" :collections="props.collections" :space-uid="props.selectedSpace.uid" :selected-folder="props.selectedFolder"
                          @open-collection="sidebarSpace?.openCollection($event, true)" @open-folder="sidebarSpace?.open($event, true)" :selected-uids="filesSelection?.selected ?? []" :is-trash="props.isTrash" />

        <AlertDialogDeleteFile ref="alertDialogDeleteFile" :key="`AlertDialogDeleteFile-${props.selectedSpace.uid}`" :folders="props.folders" :selected-folder="props.selectedFolder" />
        <AlertDialogDeleteFiles ref="alertDialogDeleteFiles" :key="`AlertDialogDeleteFiles-${props.selectedSpace.uid}`" />
        <AlertDialogDeleteFilePermanently ref="deleteFilePermanentlyAlertDialog" :key="`AlertDialogDeleteFilePermanently-${props.selectedSpace.uid}`" />
        <AlertDialogDeleteFilesPermanently ref="deleteFilesPermanentlyAlertDialog" :key="`AlertDialogDeleteFilesPermanently-${props.selectedSpace.uid}`" />
        <DialogRenameFile ref="dialogRenameFile" :key="`DialogRenameFile-${props.selectedSpace.uid}`" />
        <DialogNewFolder
            ref="dialogNewFolder"
            :key="`DialogNewFolder-${props.selectedSpace.uid}`"
            :collection-uid="props.selectedCollection?.uid ?? null"
            :space-uid="props.selectedSpace.uid"
            :selected-folder="props.selectedFolder"
            :is-trash="props.isTrash" />

        <UploadPanel
            ref="uploadPanel"
            :space="props.selectedSpace"
            :collection="props.selectedCollection"
            :selected-folder="props.selectedFolder"
            :disabled="props.isTrash" />

        <FilesThumbnailController ref="filesThumbnailController" :key="`FilesThumbnailController-${props.selectedSpace.uid}`" />
    </div>
</template>

<style scoped>
.floating-bars-move,
.floating-bars-enter-active,
.floating-bars-leave-active {
    transition: transform 50ms ease, opacity 50ms ease;
}

.floating-bars-enter-from,
.floating-bars-leave-to {
    opacity: 0;
    transform: translateY(12px);
}

.floating-bars-leave-active {
    position: absolute;
    bottom: 0;
}

@media (prefers-reduced-motion: reduce) {
    .floating-bars-move,
  .floating-bars-enter-active,
  .floating-bars-leave-active {
        transition: none;
    }
}
</style>
