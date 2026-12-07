<script setup lang="ts">
import { Head, router, usePage } from "@inertiajs/vue3";
import { ArrowDown, ArrowUp, FolderPlus, Grid2X2, List, SlidersHorizontal, Upload } from "@lucide/vue";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { computed, nextTick, reactive, toRef, useTemplateRef, watch } from "vue";
import type { tableSizes } from "workspace-packages/ui/table";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { useLocalPreference } from "@/lib/local-preferences";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import type { Space, SpaceCollection, SpaceFolder, SpaceItem, SpaceItemSection } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "@/components/Page";
import ContextMenuFileArea from "@/pages/Spaces/partials/ContextMenuFileArea.vue";
import ContextMenuFileItems from "@/pages/Spaces/partials/ContextMenuFileItems.vue";
import SidebarFileDetails from "@/pages/Spaces/partials/SidebarFileDetails.vue";
import SidebarFileDetailsTrigger from "@/pages/Spaces/partials/SidebarFileDetailsTrigger.vue";
import AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import AlertDialogDeleteFiles from "@/pages/Spaces/partials/AlertDialogDeleteFiles.vue";
import { downloadFile, downloadFiles, getFolderPath, useParagonClipboard } from "@/lib/paragon";
import DialogRestoreFiles from "@/pages/Spaces/partials/DialogRestoreFiles.vue";
import { useFileViewer } from "@/components/FileViewer";
import SidebarFolderNavigation from "@/pages/Spaces/partials/SidebarFolderNavigation.vue";
import UploadPanel from "@/pages/Spaces/partials/UploadPanel.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
import AlertDialogPurgeFile from "@/pages/Spaces/partials/AlertDialogPurgeFile.vue";
import AlertDialogPurgeFiles from "@/pages/Spaces/partials/AlertDialogPurgeFiles.vue";
import FilesStatusBar from "@/pages/Spaces/partials/FilesStatusBar.vue";
import { Button } from "workspace-packages/ui/button";
import { Field, FieldContent, FieldLabel } from "workspace-packages/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "workspace-packages/ui/popover";
import { RadioGroup, RadioGroupItem } from "workspace-packages/ui/radio-group";
import { Separator } from "workspace-packages/ui/separator";
import { Slider } from "workspace-packages/ui/slider";
import { Switch } from "workspace-packages/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "workspace-packages/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "workspace-packages/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { queryParams } from "@/wayfinder";
import FilesSearch from "@/pages/Spaces/partials/FilesSearch.vue";
import Breadcrumbs from "@/pages/Spaces/partials/Breadcrumbs.vue";
import FloatingActionBar from "@/pages/Spaces/partials/FloatingActionBar.vue";
import FloatingClipboardBar from "@/pages/Spaces/partials/FloatingClipboardBar.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import EmptyTrash from "@/pages/Spaces/partials/EmptyTrash.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import Thumbnail from "@/pages/Spaces/partials/Thumbnail.vue";
import LoadingContent from "@/pages/Spaces/partials/LoadingContent.vue";
import FilesGridView from "@/pages/Spaces/partials/FilesGridView.vue";
import FilesTableView from "@/pages/Spaces/partials/FilesTableView.vue";
import FilesSelection from "@/pages/Spaces/partials/FilesSelection.vue";
import MoveFiles from "@/pages/Spaces/partials/MoveFiles.vue";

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

    setViewMode(value: string | number): void {
        if (value === "grid" || value === "table") {
            preferences.viewMode = value;
        }
    },

    tableControlSize: computed(function (): keyof typeof tableSizes {
        const sizes = ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const;

        return sizes[preferences.tableSize[0]] ?? "default";
    }),
});

const sorting = reactive({
    labels: {
        name: "Name",
        type: "Type",
        size: "Size",
        created_at: "Created",
    },

    setField(value: unknown): void {
        if (typeof value !== "string" || !Object.hasOwn(sorting.labels, value)) {
            return;
        }

        sorting.apply(value as keyof typeof sorting.labels, props.filters.sortDirection);
    },

    setDirection(value: unknown): void {
        if (value !== "asc" && value !== "desc") return;

        sorting.apply(props.filters.sortBy, value);
    },

    apply(sortBy: typeof props.filters.sortBy, sortDirection?: typeof props.filters.sortDirection): void {
        let direction = sortDirection ?? props.filters.sortDirection;

        if (sortDirection === undefined && sortBy === props.filters.sortBy) {
            direction = direction === "asc" ? "desc" : "asc";
        }

        router.get(currentUrl.value + queryParams({
            mergeQuery: {
                sortBy: sortBy,
                sortDirection: direction,
            },
        }), {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,

            onError: function (errors) {
                toastFirstValidationError(errors);
            },
        });
    },
});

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

    gridElement: useTemplateRef<InstanceType<typeof FilesGridView>>("spaceGrid"),
    tableElement: useTemplateRef<InstanceType<typeof FilesTableView>>("spaceTable"),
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

const spacePage = useTemplateRef<InstanceType<typeof Page>>("spacePage");
const selection = useTemplateRef<InstanceType<typeof FilesSelection>>("selection");
const search = useTemplateRef<InstanceType<typeof FilesSearch>>("search");
const thumbnail = useTemplateRef<InstanceType<typeof Thumbnail>>("thumbnail");
const folderSidebar = useTemplateRef<InstanceType<typeof SidebarFolderNavigation>>("folderSidebar");
const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");

// region --- File Viewer ----------------------------------------------------------------------------------------------
const fileViewer = useFileViewer();
const fileViewerItems = computed(function () {
    return props.items.map(function (item) {
        return item.tags ? item : { ...item, tags: demo.tags };
    });
});

watch(
    function () { return props.selectedSpace.uid; },
    function () {
        fileViewer.close();
    },
);

// endregion

const detailsSidebar = useTemplateRef<InstanceType<typeof SidebarFileDetails>>("detailsSidebar");
const newFolderDialog = useTemplateRef<InstanceType<typeof DialogNewFolder>>("newFolderDialog");
const renameFileDialog = useTemplateRef<InstanceType<typeof DialogRenameFile>>("renameFileDialog");
const restoreFiles = useTemplateRef<InstanceType<typeof DialogRestoreFiles>>("restoreFiles");
const deleteFileAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogDeleteFile>>("deleteFileAlertDialog");
const deleteFilesAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogDeleteFiles>>("deleteFilesAlertDialog");
const purgeFileAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogPurgeFile>>("purgeFileAlertDialog");
const purgeFilesAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogPurgeFiles>>("purgeFilesAlertDialog");
const viewerActions = reactive({
    open(uid: string): void {
        fileViewer.open(fileViewerItems, uid, viewerActions.focusItem, {
            isTrash: props.isTrash,

            rename(fileUid) {
                const file = props.items.find(function (item) {
                    return item.uid === fileUid;
                });

                if (!file) return;

                fileViewer.close();

                void nextTick(function () {
                    renameFileDialog.value?.show(file);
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

                fileViewer.close();

                void nextTick(function () {
                    if (props.isTrash) {
                        purgeFileAlertDialog.value?.show(file);
                    } else {
                        deleteFileAlertDialog.value?.show(file);
                    }
                });
            },
        });
    },

    focusItem(uid: string): boolean {
        if (!selection.value?.focusItem(uid)) return false;

        detailsSidebar.value?.focus(uid);

        return true;
    },
});

const spaceShortcuts = reactive({
    allowed(event: KeyboardEvent, allowControls: boolean = false): boolean {
        const root = spacePage.value?.$el as HTMLElement | undefined;
        const target = event.target;

        if (!root || !(target instanceof HTMLElement) || (target !== root.ownerDocument.body && !root.contains(target))) {
            return false;
        }

        if (fileViewer.isOpen || root.ownerDocument.querySelector("dialog[open], [role=\"dialog\"][data-state=\"open\"], [role=\"alertdialog\"][data-state=\"open\"], [role=\"menu\"][data-state=\"open\"]")) {
            return false;
        }

        if (target.isContentEditable || target.closest("input, textarea, select, [role=\"textbox\"], [role=\"searchbox\"], [role=\"combobox\"], [contenteditable]:not([contenteditable=\"false\"])")) {
            return false;
        }

        const control = target.closest("button, a[href], [role=\"checkbox\"], [role=\"slider\"], [role=\"menuitem\"]");

        return allowControls || !control;
    },
});

const selectionFocus = reactive({
    clear(): void {
        selection.value?.engine?.clear();
        selection.value?.engine?.setFocused(null);
        detailsSidebar.value?.focus(null);
    },
});

const spaceHotkeys = useHotkeys({
    config: function () {
        return {
            input: {
                target: spacePage.value?.$el?.ownerDocument ?? null,
            },
        };
    },

    bindings: [
        {
            id: "focus-space-search",
            keys: ["ctrl+f", "meta+f", "ctrl+meta+f"],
            allowInEditable: true,
            allowInControls: true,
            repeat: true,
            preventDefault: false,

            handler: function ({ event }) {
                search.value?.focus(event);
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
                folderSidebar.value?.open(getFolderPath(props.folders, props.selectedFolder.uid).at(-2)?.uid ?? null);
            },
        },
        {
            id: "open-focused-item",
            keys: ["meta+arrowdown", "ctrl+arrowdown", "ctrl+meta+arrowdown"],
            allowInControls: true,
            preventDefault: false,

            handler: function ({ event }) {
                if (!spaceShortcuts.allowed(event)) return;

                const item = fileList.loadedItems.find(function (candidate) { return candidate.uid === detailsSidebar.value?.uid; });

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
                    folderSidebar.value?.open(item.uid);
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

                const selected = selection.value?.selected ?? [];
                const uid = selected[0] ?? detailsSidebar.value?.uid;

                if (!uid) return;

                const item = fileList.loadedItems.find(function (candidate) { return candidate.uid === uid; });

                if (!item) return;

                event.preventDefault();

                if (selected.length > 1) {
                    deleteFilesAlertDialog.value?.show({
                        uids: [...selected],
                    });
                } else {
                    deleteFileAlertDialog.value?.show({
                        uid: item.uid,
                        name: item.name,
                    });
                }
            },
        },
    ],
});

// region --- Clipboard ------------------------------------------------------------------------------------------------
const clipboard = useParagonClipboard();

useEventListener(
    function () {
        return spacePage.value?.$el?.ownerDocument as Document | undefined;
    },
    "keydown",
    function (event: KeyboardEvent) {
        if (event.defaultPrevented || event.repeat || event.shiftKey || !spaceShortcuts.allowed(event, true) || props.isTrash || !props.selectedCollection) {
            return;
        }

        const mac = spaceHotkeys.state.value?.platform === "mac";

        if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) {
            return;
        }

        if (event.code === "KeyC" && !event.altKey) {
            if (spacePage.value?.$el?.ownerDocument
                .getSelection()
                ?.toString()) {
                return;
            }

            let uids = selection.value?.selected ?? [];

            if (!uids.length && detailsSidebar.value?.uid) {
                uids = [detailsSidebar.value.uid];
            }

            if (!uids.length || clipboard.processing) {
                return;
            }

            event.preventDefault();
            clipboard.copy(uids);
        } else if (event.code === "KeyV" && clipboard.count) {
            event.preventDefault();
            clipboard.paste(props.selectedFolder?.uid ?? null, event.altKey);
        }
    },
);

// endregion

watch(
    function () {
        return [fileViewer.isOpen, fileViewer.currentUid] as const;
    },
    function ([isOpen, uid]) {
        if (isOpen && uid && fileViewer.onCloseFocus === viewerActions.focusItem) {
            detailsSidebar.value?.focus(uid);
        }
    },
);
</script>

<template>
    <Head :title="pageTitle" />

    <!-- Space content -->
    <Page ref="spacePage" class="[&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-accent [&_[data-drop-active]]:ring-inset" @pointerover="folderSidebar?.prefetch($event)"
          @pointerout="folderSidebar?.prefetch($event)" @dragstart.prevent>

        <!-- Folder Navigation -->
        <PageAside>
            <SidebarFolderNavigation
                ref="folderSidebar"
                :key="props.selectedSpace.uid"
                :folders="props.folders"
                :space="props.selectedSpace"
                :collection="props.selectedCollection"
                :collections="props.collections"
                :selected-folder="props.selectedFolder"
                @new-folder="newFolderDialog?.show({collectionUid: $event, parentUid: null})"
                :is-trash="props.isTrash">
                <template #context-menu="{ item }">
                    <ContextMenuFileItems
                        :processing-delete-file="deleteFileAlertDialog?.processing ?? false"
                        :processing-delete-files="false"
                        :processing-purge-file="false"
                        :processing-purge-files="false"
                        :processing-rename="renameFileDialog?.processing ?? false"
                        :processing-restore="false"
                        :clipboard-processing="clipboard.processing"
                        @copy="clipboard.copy($event)"
                        @close-auto-focus.prevent
                        :item="item"
                        :selected-uids="[]"
                        :is-trash="false"
                        @rename="renameFileDialog?.show($event)"
                        @download-zip="downloadFiles($event)"
                        @delete-file="deleteFileAlertDialog?.show($event)" />
                </template>
            </SidebarFolderNavigation>
        </PageAside>

        <!-- Main -->
        <PageMain :key="props.selectedSpace.uid">

            <!-- Space -->
            <ContextMenu>
                <ContextMenuTrigger as-child>

                    <!-- File views -->
                    <Tabs :as="PageSection" class="gap-0" :model-value="preferences.viewMode" @update:model-value="preferences.setViewMode">

                        <!-- Space Header -->
                        <PageSectionHeading class="border-b border-border">
                            <PageSectionHeadingTitle as="h1" class="min-w-16 flex-1">
                                <Breadcrumbs
                                    :folders="props.folders"
                                    :selected-space="props.selectedSpace"
                                    :selected-collection="props.selectedCollection"
                                    :selected-folder="props.selectedFolder"
                                    :sort-by="props.filters.sortBy"
                                    :sort-direction="props.filters.sortDirection"
                                    :is-trash="props.isTrash" />
                            </PageSectionHeadingTitle>

                            <PageSectionHeadingActions>
                                <div class="flex min-w-0 items-center gap-2 overflow-x-auto p-1">

                                    <!-- View mode -->
                                    <TabsList class="h-control-height shrink-0" aria-label="View mode">
                                        <TabsTrigger class="rounded-sm data-[state=active]:solid-surface data-[state=active]:noise-texture data-[state=active]:not-focus-visible:border-secondary-foreground/7 data-[state=active]:hover:brightness-90" value="grid">
                                            <Grid2X2 aria-hidden="true" />
                                            <span class="sr-only">Grid</span>
                                        </TabsTrigger>

                                        <TabsTrigger class="rounded-sm data-[state=active]:solid-surface data-[state=active]:noise-texture data-[state=active]:not-focus-visible:border-secondary-foreground/7 data-[state=active]:hover:brightness-90" value="table">
                                            <List aria-hidden="true" />
                                            <span class="sr-only">Table</span>
                                        </TabsTrigger>
                                    </TabsList>

                                    <!-- Filters -->
                                    <Popover>
                                        <PopoverTrigger as-child>

                                            <!-- Filters -->
                                            <Button type="button" variant="secondary" size="icon" title="Filters" aria-label="Filters">
                                                <SlidersHorizontal aria-hidden="true" />
                                                <span class="sr-only">Filters</span>
                                            </Button>
                                        </PopoverTrigger>

                                        <PopoverContent align="end" class="w-72" aria-label="Filters">
                                            <div class="grid gap-2 px-2 py-1">
                                                <span id="spaces-sort-by" class="text-xs font-medium text-foreground-muted">Sort by</span>

                                                <!-- Sort field -->
                                                <RadioGroup class="grid-cols-2 gap-2" :model-value="props.filters.sortBy" aria-labelledby="spaces-sort-by" @update:model-value="sorting.setField">

                                                    <!-- Sort option -->
                                                    <Field v-for="(label, field) in sorting.labels" :key="field" orientation="horizontal">
                                                        <RadioGroupItem :id="`spaces-sort-${field}`" :value="field" />
                                                        <FieldContent>
                                                            <FieldLabel :for="`spaces-sort-${field}`" class="w-full cursor-pointer">{{ label }}</FieldLabel>
                                                        </FieldContent>
                                                    </Field>
                                                </RadioGroup>
                                            </div>

                                            <div class="grid gap-2 px-2 py-1">
                                                <span id="spaces-sort-direction" class="text-xs font-medium text-foreground-muted">Direction</span>

                                                <!-- Sort direction -->
                                                <ToggleGroup type="single" variant="outline" size="sm" class="w-full" :model-value="props.filters.sortDirection" aria-labelledby="spaces-sort-direction" @update:model-value="sorting.setDirection">

                                                    <!-- Ascending -->
                                                    <ToggleGroupItem class="flex-1" value="asc">
                                                        <ArrowUp aria-hidden="true" />
                                                        <span>Ascending</span>
                                                    </ToggleGroupItem>

                                                    <!-- Descending -->
                                                    <ToggleGroupItem class="flex-1" value="desc">
                                                        <ArrowDown aria-hidden="true" />
                                                        <span>Descending</span>
                                                    </ToggleGroupItem>
                                                </ToggleGroup>
                                            </div>

                                            <!-- Separator -->
                                            <Separator />

                                            <div class="flex items-center justify-between gap-2 px-2 py-1 text-sm">
                                                <span id="spaces-show-all-files" class="text-foreground-muted">Show All Files</span>

                                                <!-- Show all files -->
                                                <Switch disabled aria-labelledby="spaces-show-all-files" />
                                            </div>
                                        </PopoverContent>
                                    </Popover>

                                    <!-- Upload Files -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <Button type="button" variant="secondary" size="icon" :disabled="!uploadPanel?.canPick" aria-label="Upload Files" @click.exact="uploadPanel?.showPicker()">
                                                <Upload aria-hidden="true" />
                                                <span class="sr-only">Upload Files</span>
                                            </Button>
                                        </TooltipTrigger>

                                        <TooltipContent>Upload Files</TooltipContent>
                                    </Tooltip>

                                    <!-- New Folder -->
                                    <Tooltip>
                                        <TooltipTrigger as-child>
                                            <Button type="button" variant="secondary" size="icon" :disabled="props.isTrash || !props.selectedCollection" aria-label="New Folder" @click.exact="newFolderDialog?.show()">
                                                <FolderPlus aria-hidden="true" />
                                                <span class="sr-only">New Folder</span>
                                            </Button>
                                        </TooltipTrigger>

                                        <TooltipContent>New Folder</TooltipContent>
                                    </Tooltip>
                                </div>

                                <FilesSearch ref="search" class="min-w-24" :search="props.filters.search" :url="currentUrl" />

                                <!-- File Details Trigger -->
                                <SidebarFileDetailsTrigger v-if="detailsSidebar && !detailsSidebar.isOpen && !detailsSidebar.isClosing" @toggle="detailsSidebar.toggle()" />
                            </PageSectionHeadingActions>
                        </PageSectionHeading>

                        <PageSectionContent class="space-view-content"
                                            :data-space-folder="props.isTrash ? undefined : props.selectedFolder?.uid"
                                            :data-space-collection="!props.isTrash && !props.selectedFolder ? props.selectedCollection?.uid : undefined">
                            <LoadingContent label="Searching files" :loading="search?.loading ?? false">

                                <!-- Space empty state -->
                                <template v-if="!fileList.loadedItems.length">
                                    <EmptySpace v-if="!props.isTrash && !props.selectedCollection" :collections="props.collections" @open-collection="folderSidebar?.openCollection($event)" @new-collection="folderSidebar?.newCollection()" />
                                    <EmptySearch v-else-if="props.filters.search" @clear="search?.submit('')" />
                                    <EmptyTrash v-else-if="props.isTrash" />
                                    <EmptyFolder v-else-if="props.selectedFolder" />
                                    <EmptyCollection v-else />
                                </template>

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
                                    <TabsContent v-if="fileList.loadedItems.length && preferences.viewMode === 'grid'" key="grid" as-child class="flex gap-4" value="grid" force-mount>
                                        <FilesGridView
                                            ref="spaceGrid"
                                            :item-size="preferences.gridSize[0]"
                                            :sections="fileList.sections"
                                            :focused-uid="detailsSidebar?.uid"
                                            :animated-uid="thumbnail?.enabled ? thumbnail.uid : null"
                                            :recently-copied-or-moved-item-uids="recentItems.uids"
                                            @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : viewerActions.open($event.uid)"
                                            @open-file-viewer="viewerActions.open($event)"
                                            @toggle="selection?.toggle"
                                            @select-range="selection?.selectRange($event)"
                                            @clear-focus="selectionFocus.clear()"
                                            @focus="detailsSidebar?.focus($event)"
                                            @hover="thumbnail?.play"
                                            @hover-end="thumbnail?.stop()"
                                            :selected-uids="selection?.selected ?? []">
                                            <template #context-menu="{ item }">
                                                <ContextMenuFileItems
                                                    :processing-delete-file="deleteFileAlertDialog?.processing ?? false"
                                                    :processing-delete-files="deleteFilesAlertDialog?.processing ?? false"
                                                    :processing-purge-file="purgeFileAlertDialog?.processing ?? false"
                                                    :processing-purge-files="purgeFilesAlertDialog?.processing ?? false"
                                                    :processing-rename="renameFileDialog?.processing ?? false"
                                                    :processing-restore="restoreFiles?.processing ?? false"
                                                    :clipboard-processing="clipboard.processing"
                                                    @open-file-viewer="viewerActions.open($event)"
                                                    @copy="clipboard.copy($event)"
                                                    @close-auto-focus.prevent
                                                    :item="item"
                                                    :selected-uids="selection?.selected ?? []"
                                                    :is-trash="props.isTrash"
                                                    @rename="renameFileDialog?.show($event)"
                                                    @download="downloadFile($event.uid, $event.format)"
                                                    @download-zip="downloadFiles($event)"
                                                    @delete-file="deleteFileAlertDialog?.show($event)"
                                                    @delete-files="deleteFilesAlertDialog?.show($event)"
                                                    @restore="restoreFiles?.handleSubmit($event)"
                                                    @purge-file="purgeFileAlertDialog?.show($event)"
                                                    @purge-files="purgeFilesAlertDialog?.show($event)" />
                                            </template>
                                        </FilesGridView>
                                    </TabsContent>

                                    <!-- Space table -->
                                    <TabsContent v-else-if="fileList.loadedItems.length && preferences.viewMode === 'table'" key="table" as-child class="block" value="table" force-mount>
                                        <FilesTableView
                                            ref="spaceTable"
                                            :size="preferences.tableControlSize"
                                            :items="fileList.loadedItems"
                                            :focused-uid="detailsSidebar?.uid"
                                            :recently-copied-or-moved-item-uids="recentItems.uids"
                                            :sort-by="props.filters.sortBy"
                                            :sort-direction="props.filters.sortDirection"
                                            @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : viewerActions.open($event.uid)"
                                            @open-file-viewer="viewerActions.open($event)"
                                            @toggle="selection?.engine?.toggle($event)"
                                            @toggle-all="(selection?.selected.length ?? 0) === fileList.loadedItems.length ? selection?.engine?.clear() : selection?.engine?.selectAll()"
                                            @select-range="selection?.selectRange($event)"
                                            @sort="sorting.apply($event)"
                                            @focus="detailsSidebar?.focus($event)"
                                            :selected-uids="selection?.selected ?? []">
                                            <template #context-menu="{ item }">
                                                <ContextMenuFileItems
                                                    :processing-delete-file="deleteFileAlertDialog?.processing ?? false"
                                                    :processing-delete-files="deleteFilesAlertDialog?.processing ?? false"
                                                    :processing-purge-file="purgeFileAlertDialog?.processing ?? false"
                                                    :processing-purge-files="purgeFilesAlertDialog?.processing ?? false"
                                                    :processing-rename="renameFileDialog?.processing ?? false"
                                                    :processing-restore="restoreFiles?.processing ?? false"
                                                    :clipboard-processing="clipboard.processing"
                                                    @open-file-viewer="viewerActions.open($event)"
                                                    @copy="clipboard.copy($event)"
                                                    @close-auto-focus.prevent
                                                    :item="item"
                                                    :selected-uids="selection?.selected ?? []"
                                                    :is-trash="props.isTrash"
                                                    @rename="renameFileDialog?.show($event)"
                                                    @download="downloadFile($event.uid, $event.format)"
                                                    @download-zip="downloadFiles($event)"
                                                    @delete-file="deleteFileAlertDialog?.show($event)"
                                                    @delete-files="deleteFilesAlertDialog?.show($event)"
                                                    @restore="restoreFiles?.handleSubmit($event)"
                                                    @purge-file="purgeFileAlertDialog?.show($event)"
                                                    @purge-files="purgeFilesAlertDialog?.show($event)" />
                                            </template>
                                        </FilesTableView>
                                    </TabsContent>
                                </Transition>

                                <FilesSelection
                                    ref="selection"
                                    :element="preferences.viewMode === 'grid' ? fileList.gridElement?.$el ?? null : fileList.tableElement?.$el ?? null"
                                    :view-mode="preferences.viewMode"
                                    :grid="preferences.viewMode === 'grid' ? fileList.gridElement : null"
                                    :items="fileList.loadedItems" />
                            </LoadingContent>
                        </PageSectionContent>

                        <FilesStatusBar :item-count="fileList.loadedItems.length">

                            <!-- Item size -->
                            <Slider
                                v-if="preferences.viewMode === 'grid'"
                                size="sm"
                                class="w-28 shrink-0"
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
                                class="w-28 shrink-0"
                                :model-value="preferences.tableSize"
                                :thumb-attrs="{'aria-label': 'Table item size'}"
                                :min="0"
                                :max="6"
                                :step="1"
                                @update:model-value="preferences.tableSize = $event ?? preferences.tableSize" />
                        </FilesStatusBar>
                    </Tabs>
                </ContextMenuTrigger>

                <ContextMenuFileArea
                    :folder-name="pageTitle"
                    :clipboard-count="clipboard.count"
                    :has-collection="Boolean(props.selectedCollection)"
                    :clipboard-processing="clipboard.processing"
                    :upload-disabled="!uploadPanel?.canPick"
                    @new-folder="newFolderDialog?.show()"
                    @move="clipboard.paste(props.selectedFolder?.uid ?? null, true)"
                    @paste="clipboard.paste(props.selectedFolder?.uid ?? null)"
                    @upload-files="uploadPanel?.showPicker()"
                    :is-trash="props.isTrash" />
            </ContextMenu>

            <TransitionGroup
                name="floating-bars"
                class="pointer-events-none absolute bottom-topbar-height-xs inset-x-2 z-20 mb-2 flex flex-col items-center gap-2"
                tag="div">
                <FloatingClipboardBar
                    v-if="clipboard.count"
                    key="clipboard"
                    class="pointer-events-auto"
                    :count="clipboard.count"
                    :mac="spaceHotkeys.state.value?.platform === 'mac'"
                    :processing="clipboard.processing"
                    :disabled="props.isTrash || !props.selectedCollection"
                    @clear="clipboard.clear()"
                    @move="clipboard.paste(props.selectedFolder?.uid ?? null, true)"
                    @paste="clipboard.paste(props.selectedFolder?.uid ?? null)" />

                <FloatingActionBar
                    v-if="selection?.selected.length"
                    key="selection"
                    class="pointer-events-auto"
                    :items="fileList.loadedItems"
                    :item-count="fileList.loadedItems.length"
                    :selected-count="selection?.selected.length ?? 0"
                    :processing="{
                        restore: restoreFiles?.processing ?? false,
                        purge: purgeFilesAlertDialog?.processing ?? false,
                        delete: deleteFilesAlertDialog?.processing ?? false,
                    }"
                    :clipboard-processing="clipboard.processing"
                    @select-all="selection?.engine?.selectAll()"
                    @clear="selection?.engine?.clear()"
                    @copy="clipboard.copy(selection?.selected ?? [])"
                    :selected-uids="selection?.selected ?? []"
                    :is-trash="props.isTrash"
                    @download="downloadFiles(selection?.selected ?? [])"
                    @delete="deleteFilesAlertDialog?.show({uids: [...(selection?.selected ?? [])]})"
                    @restore="restoreFiles?.handleSubmit(selection?.selected ?? [])"
                    @purge="purgeFilesAlertDialog?.show({uids: [...(selection?.selected ?? [])]})" />
            </TransitionGroup>
        </PageMain>

        <!-- File Details -->
        <PageAside>
            <SidebarFileDetails
                ref="detailsSidebar"
                :key="props.selectedSpace.uid"
                :items="props.items"
                :tags="demo.tags"
                @open-file-viewer="viewerActions.open($event)"
                :selected-uids="selection?.selected ?? []"
                :is-trash="props.isTrash"
                @rename="renameFileDialog?.show($event)"
                @download="$event.type === 'folder' ? downloadFiles([$event.uid]) : downloadFile($event.uid, 'original')"
                @delete-file="props.isTrash ? purgeFileAlertDialog?.show($event) : deleteFileAlertDialog?.show($event)" />
        </PageAside>

        <MoveFiles :key="`MoveFiles-${props.selectedSpace.uid}`" :element="spacePage?.$el ?? null" :items="fileList.loadedItems" :folders="props.folders" :collection="props.selectedCollection" :collections="props.collections" :space-uid="props.selectedSpace.uid" :selected-folder="props.selectedFolder"
                   @open-collection="folderSidebar?.openCollection($event, true)" @open-folder="folderSidebar?.open($event, true)" :selected-uids="selection?.selected ?? []" :is-trash="props.isTrash" />

        <AlertDialogDeleteFile ref="deleteFileAlertDialog" :key="`AlertDialogDeleteFile-${props.selectedSpace.uid}`" :folders="props.folders" :selected-folder="props.selectedFolder" />
        <AlertDialogDeleteFiles ref="deleteFilesAlertDialog" :key="`AlertDialogDeleteFiles-${props.selectedSpace.uid}`" />
        <AlertDialogPurgeFile ref="purgeFileAlertDialog" :key="`AlertDialogPurgeFile-${props.selectedSpace.uid}`" />
        <AlertDialogPurgeFiles ref="purgeFilesAlertDialog" :key="`AlertDialogPurgeFiles-${props.selectedSpace.uid}`" />
        <DialogRenameFile ref="renameFileDialog" :key="`DialogRenameFile-${props.selectedSpace.uid}`" />
        <DialogNewFolder ref="newFolderDialog" :key="`DialogNewFolder-${props.selectedSpace.uid}`" :collection-uid="props.selectedCollection?.uid ?? null" :space-uid="props.selectedSpace.uid" :selected-folder="props.selectedFolder" :is-trash="props.isTrash" />
        <DialogRestoreFiles ref="restoreFiles" :key="`DialogRestoreFiles-${props.selectedSpace.uid}`" :folders="props.folders" :collections="props.collections" />
        <UploadPanel ref="uploadPanel" :space="props.selectedSpace" :collection="props.selectedCollection" :selected-folder="props.selectedFolder" :disabled="props.isTrash" />
        <Thumbnail ref="thumbnail" :key="`Thumbnail-${props.selectedSpace.uid}`" :items="props.items" />
    </Page>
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
