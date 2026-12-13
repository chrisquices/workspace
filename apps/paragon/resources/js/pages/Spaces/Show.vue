<script setup lang="ts">
import { blockedHotkeys, useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import { useDeleteFocus } from "@/pages/Spaces/space-selection";
import { computed, reactive, useTemplateRef } from "vue";
import { useMediaQuery } from "@vueuse/core";
import { Head, router, usePage } from "@inertiajs/vue3";
import { generateTags, move, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { useLocalPreference } from "@/lib/local-preferences";
import { download, pendingDownloads } from "@/lib/paragon";
import { FloatingActionBarStack } from "@/components/FloatingActionBar";
import { FilePicker } from "@/components/FilePicker";
import { ChevronDown, Trash2, Layers, Info, LayoutGrid, Table2, TriangleAlert } from "@lucide/vue";
import { Alert, AlertDescription, AlertTitle } from "workspace-packages/ui/alert";
import BadgeFileCount from "@/pages/Spaces/partials/BadgeFileCount.vue";
import { Slider } from "workspace-packages/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "workspace-packages/ui/toggle-group";
import { BottomBar, BottomBarSideLeft, BottomBarSideRight } from "@/components/BottomBar";
import { Button } from "workspace-packages/ui/button";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { Space, SpaceCollection, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import SpaceSidebar from "@/pages/Spaces/partials/SpaceSidebar.vue";
import SpaceSidebarDetails from "@/pages/Spaces/partials/SpaceSidebarDetails.vue";
import EmptyNotSupported from "@/pages/Spaces/partials/EmptyNotSupported.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptyTrash from "@/pages/Spaces/partials/EmptyTrash.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import ItemsTable from "@/pages/Spaces/partials/ItemsTable.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import { useFileFilters } from "@/lib/file-filters";
import ActionToggleSortDirection from "@/components/Actions/ActionToggleSortDirection.vue";
import DropdownMenuFileTypes from "@/pages/Spaces/partials/DropdownMenuFileTypes.vue";
import DropdownMenuSortBy from "@/pages/Spaces/partials/DropdownMenuSortBy.vue";
import FloatingActionBarClipboard from "@/pages/Spaces/partials/SpaceClipboardBar.vue";
import SpaceSelectionBar from "@/pages/Spaces/partials/SpaceSelectionBar.vue";
import DialogNewCollection from "@/pages/Spaces/partials/DialogNewCollection.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import DialogRenameCollection from "@/pages/Spaces/partials/DialogRenameCollection.vue";
import DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
import DialogSpaceSettings from "@/pages/Spaces/partials/DialogSpaceSettings.vue";
import AlertDialogDeleteCollection from "@/pages/Spaces/partials/AlertDialogDeleteCollection.vue";
import AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import AlertDialogDeleteFiles from "@/pages/Spaces/partials/AlertDialogDeleteFiles.vue";
import AlertDialogDeleteFilePermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilePermanently.vue";
import AlertDialogDeleteFilesPermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilesPermanently.vue";
import ActionUploadFiles from "@/components/Actions/ActionUploadFiles.vue";
import ActionUploadFolder from "@/components/Actions/ActionUploadFolder.vue";
import ActionNewFolder from "@/components/Actions/ActionNewFolder.vue";
import ActionNewCollection from "@/components/Actions/ActionNewCollection.vue";
import ActionPasteHere from "@/components/Actions/ActionPasteHere.vue";
import ActionMoveHere from "@/components/Actions/ActionMoveHere.vue";
import ActionClearClipboard from "@/components/Actions/ActionClearClipboard.vue";
import ActionEmptyTrash from "@/components/Actions/ActionEmptyTrash.vue";
import ActionToggleDetails from "@/components/Actions/ActionToggleDetails.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import DownloadProgressBar from "@/pages/Spaces/partials/DownloadProgressBar.vue";
import SpaceUploads from "@/pages/Spaces/partials/SpaceUploads.vue";
import { Folder, FolderInput } from "@lucide/vue";

const props = defineProps<{
    spaces: Space[]
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    items: SpaceItem[]
    filters: {
        search: string
    }
    isTrash: boolean
}>();

const mobile = useMediaQuery("(width < 48rem), (any-pointer: coarse)");

const picker = reactive({
    open: false,
});

const details = reactive({
    open: useLocalPreference("spaces.sidebar-details.is-open"),

    toggle(): void {
        details.open = !details.open;
    },
});

const dialogNewCollection = useTemplateRef<InstanceType<typeof DialogNewCollection>>("dialogNewCollection");
const dialogNewFolder = useTemplateRef<InstanceType<typeof DialogNewFolder>>("dialogNewFolder");
const dialogRenameCollection = useTemplateRef<InstanceType<typeof DialogRenameCollection>>("dialogRenameCollection");
const dialogRenameFile = useTemplateRef<InstanceType<typeof DialogRenameFile>>("dialogRenameFile");
const dialogSpaceSettings = useTemplateRef<InstanceType<typeof DialogSpaceSettings>>("dialogSpaceSettings");
const alertDialogDeleteCollection = useTemplateRef<InstanceType<typeof AlertDialogDeleteCollection>>("alertDialogDeleteCollection");
const alertDialogDeleteFile = useTemplateRef<InstanceType<typeof AlertDialogDeleteFile>>("alertDialogDeleteFile");
const alertDialogDeleteFiles = useTemplateRef<InstanceType<typeof AlertDialogDeleteFiles>>("alertDialogDeleteFiles");
const alertDialogDeleteFilePermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilePermanently>>("alertDialogDeleteFilePermanently");
const alertDialogDeleteFilesPermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilesPermanently>>("alertDialogDeleteFilesPermanently");
const alertDialogEmptyTrash = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("alertDialogEmptyTrash");
const spaceUploads = useTemplateRef<InstanceType<typeof SpaceUploads>>("spaceUploads");
const fileFilters = reactive(useFileFilters(function () { return (props.items); }));

const space = reactive(useSpaceNavigation(props, details.toggle));

const view = reactive({
    mode: useLocalPreference("space.view-mode"),
    sizes: {
        grid: useLocalPreference("space.grid-size"),
        table: useLocalPreference("space.table-size"),
    },
    restoreDeleteFocus: useDeleteFocus(fileFilters),

    setMode(mode: unknown): void {
        if (mode === "grid" || mode === "table") {
            view.mode = mode;
        }
    },
});

// region --- Grid Moves -----------------------------------------------------------------------------------------------
const gridMove = reactive({
    processing: false,

    canMove(uids: string[], target: string): boolean {
        const destination = space.navigation.destinations.get(target);

        if (gridMove.processing || !destination) {
            return false;
        }

        let ancestor: string | null = destination.folderUid;

        while (ancestor !== null) {
            if (uids.includes(ancestor)) return false;

            ancestor = space.navigation.destinations.get(ancestor)?.parentUid ?? null;
        }
        return true;
    },

    submit(uids: string[], target: string): void {
        const destination = space.navigation.destinations.get(target);

        if (!destination || !gridMove.canMove(uids, target)) {
            return;
        }

        gridMove.processing = true;

        router.patch(move.url(), {
            uids: uids,
            sourceSpaceUid: props.selectedSpace.uid,
            destinationSpaceUid: props.selectedSpace.uid,
            destinationCollectionUid: destination.collectionUid,
            destinationFolderUid: destination.folderUid,
        }, {
            only: ["items", "selectedSpace", "selectedCollection"],
            invalidateCacheTags: ["space"],
            showProgress: false,
            preserveScroll: true,
            preserveState: true,
            onError: toastFirstValidationError,

            onFinish: function () { gridMove.processing = false; },
        });
    },
});

// endregion

const uploads = reactive({
    page: usePage(),
});

const emptyState = computed(() => {
    if (fileFilters.items.length) return null;
    if (props.items.length) return "filters";

    return props.filters.search ? "search" : "location";
});
const search = reactive({
    clear(): void {
        if (emptyState.value === "filters") {
            fileFilters.types = null;
            return;
        }

        space.spaceSearch?.clear();
    },
});
</script>

<template>
    <Head :title="props.isTrash ? 'Trash' : props.selectedFolder?.name ?? props.selectedCollection?.name ?? props.selectedSpace.name" />

    <EmptyNotSupported v-if="mobile" ref="emptyNotSupported" key="empty-not-supported" class="absolute inset-0 z-10 rounded-none bg-background" />

    <Page
        key="page"
        class="isolate"
        :inert="mobile"
        @dragstart.prevent>
        <PageAside>
            <SpaceSidebar
                ref="spaceSidebar"
                :key="`space-sidebar-${props.selectedSpace.uid}`"
                :selected-space="props.selectedSpace"
                :selected-collection="props.selectedCollection"
                :selected-folder="props.selectedFolder"
                :hovered-folder-uid="space.itemsGrid?.hoveredSidebarFolderUid"
                :clipboard="space.clipboard"
                @open-file-picker="picker.open = true"
                @open-folder="space.navigation.openLocation"
                @space-settings="dialogSpaceSettings?.show(props.selectedSpace)"
                @new-folder="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: $event.uid, folderUid: null })"
                @new-collection="dialogNewCollection?.show({ spaceUid: props.selectedSpace.uid })"
                :is-trash="props.isTrash"
                @rename-collection="dialogRenameCollection?.show({ spaceUid: props.selectedSpace.uid, uid: $event.uid, name: $event.name })"
                @rename-folder="dialogRenameFile?.show($event)"
                @delete-collection="alertDialogDeleteCollection?.show({ spaceUid: props.selectedSpace.uid, uid: $event.uid, name: $event.name })"
                @delete-folder="alertDialogDeleteFile?.show($event)"
                @empty-trash="alertDialogEmptyTrash?.show({ spaceUid: props.selectedSpace.uid })" />
        </PageAside>

        <PageMain>
            <PageSection>
                <PageSectionHeading class="border-b border-border">
                    <PageSectionHeadingTitle class="me-auto">
                        <span v-if="props.isTrash" class="flex items-center gap-2 text-sm">
                            <Trash2 class="size-4 text-foreground-muted" aria-hidden="true" />
                            Trash
                        </span>

                        <!-- Space actions -->
                        <DropdownMenu v-else>
                            <DropdownMenuTrigger as-child>
                                <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 max-w-full p-0! text-sm" title="Space actions" aria-label="Space actions">
                                    <Layers class="size-4 text-foreground-muted" />
                                    <span class="sr-only">Space actions</span>
                                    <span v-if="!props.selectedCollection && !props.selectedFolder">No Collection Selected</span>
                                    <span v-if="props.selectedCollection && props.selectedFolder" class="truncate text-foreground-muted">{{ props.selectedCollection.name }}</span>
                                    <span v-else-if="props.selectedCollection" class="truncate text-foreground">{{ props.selectedCollection.name }}</span>
                                    <span v-if="props.selectedCollection && props.selectedFolder" class="shrink-0 px-2 font-bold text-foreground-muted" aria-hidden="true">·</span>
                                    <Folder v-if="props.selectedFolder" class="size-4 text-foreground" />
                                    <span v-if="props.selectedFolder" class="truncate text-foreground">{{ props.selectedFolder.name }}</span>
                                    <ChevronDown class="text-foreground-muted" />
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent>

                                <!-- New Collection -->
                                <ActionNewCollection
                                    v-if="!props.selectedCollection && !props.selectedFolder"
                                    ref="actionNewCollection"
                                    key="action-new-collection"
                                    type="dropdownMenuItem"
                                    title="New Collection"
                                    aria-label="New Collection"
                                    :tooltip="false"
                                    @trigger="dialogNewCollection?.show({ spaceUid: props.selectedSpace.uid })" />

                                <!-- Upload Files -->
                                <ActionUploadFiles
                                    v-if="props.selectedCollection"
                                    ref="actionUploadFiles"
                                    key="action-upload-files"
                                    type="dropdownMenuItem"
                                    title="Upload Files"
                                    aria-label="Upload Files"
                                    :tooltip="false"
                                    :disabled="!spaceUploads?.canPick"
                                    @trigger="spaceUploads?.openFilePicker()" />

                                <!-- Upload Folder -->
                                <ActionUploadFolder
                                    v-if="props.selectedCollection"
                                    ref="actionUploadFolder"
                                    key="action-upload-folder"
                                    type="dropdownMenuItem"
                                    title="Upload Folder"
                                    aria-label="Upload Folder"
                                    :tooltip="false"
                                    :disabled="!spaceUploads?.canPick"
                                    @trigger="spaceUploads?.openFolderPicker()" />

                                <!-- New Folder -->
                                <ActionNewFolder
                                    v-if="props.selectedCollection"
                                    ref="actionNewFolder"
                                    key="action-new-folder"
                                    type="dropdownMenuItem"
                                    title="New Folder"
                                    aria-label="New Folder"
                                    :tooltip="false"
                                    @trigger="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: props.selectedCollection.uid, folderUid: props.selectedFolder?.uid ?? null })" />

                                <!-- Paste -->
                                <ActionPasteHere
                                    v-if="space.clipboard.showPasteActions"
                                    ref="actionPasteHere"
                                    key="action-paste-here"
                                    type="dropdownMenuItem"
                                    title="Paste"
                                    aria-label="Paste"
                                    :tooltip="false"
                                    :disabled="!space.clipboard.canPasteHere"
                                    @trigger="space.clipboard.pasteHere" />

                                <!-- Move here -->
                                <ActionMoveHere
                                    v-if="space.clipboard.showPasteActions"
                                    ref="actionMoveHere"
                                    key="action-move-here"
                                    type="dropdownMenuItem"
                                    title="Move here"
                                    aria-label="Move here"
                                    :tooltip="false"
                                    :disabled="!space.clipboard.canMoveHere"
                                    @trigger="space.clipboard.moveHere" />

                                <!-- Clear clipboard -->
                                <ActionClearClipboard
                                    v-if="space.clipboard.count"
                                    ref="actionClearClipboard"
                                    key="action-clear-clipboard"
                                    type="dropdownMenuItem"
                                    title="Clear clipboard"
                                    aria-label="Clear clipboard"
                                    :tooltip="false"
                                    :disabled="space.clipboard.processing"
                                    @trigger="space.clipboard.clear()" />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </PageSectionHeadingTitle>

                    <!-- Empty Trash -->
                    <ActionEmptyTrash
                        v-if="props.isTrash && props.items.length"
                        ref="actionEmptyTrash"
                        key="action-empty-trash"
                        type="button"
                        variant="primary"
                        size="sm"
                        title="Empty Trash"
                        aria-label="Empty Trash"
                        :tooltip="false"
                        @trigger="alertDialogEmptyTrash?.show({ spaceUid: props.selectedSpace.uid })" />

                    <SpaceSearch
                        ref="spaceSearch"
                        :key="`space-search-${props.selectedFolder?.uid ?? props.selectedCollection?.uid ?? `trash-${props.selectedSpace.uid}`}`"
                        :search="props.filters.search"
                        @exit="space.navigation.focusGrid" />

                    <Transition
                        enter-active-class="transition-[width,margin,opacity] duration-200 ease-out motion-reduce:transition-none"
                        enter-from-class="w-0! -ms-2 opacity-0"
                        leave-active-class="pointer-events-none transition-[width,margin,opacity] duration-250 ease-in motion-reduce:transition-none"
                        leave-to-class="w-0! -ms-2 opacity-0">
                        <div v-if="!details.open" class="flex w-control-height shrink-0 justify-end">

                            <!-- Details -->
                            <ActionToggleDetails
                                ref="actionToggleDetails"
                                key="action-toggle-details"
                                type="button"
                                variant="secondary"
                                size="icon"
                                title="Details"
                                :tooltip="false"
                                aria-controls="space-details-sidebar"
                                :aria-expanded="details.open"
                                @trigger="details.toggle" />
                        </div>
                    </Transition>
                </PageSectionHeading>

                <!-- Restore items from Trash -->
                <Alert v-if="props.isTrash" variant="primary" class="mx-4 mt-4 w-auto shrink-0 px-4 py-3">
                    <AlertTitle class="sr-only">Restore items from Trash</AlertTitle>
                    <AlertDescription class="flex items-center gap-3">
                        <Info class="size-4 shrink-0" aria-hidden="true" />
                        Drag items to a collection or folder to restore them.
                    </AlertDescription>
                </Alert>

                <Transition
                    v-if="props.isTrash"
                    appear
                    enter-active-class="transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none"
                    enter-from-class="grid-rows-[0fr]! opacity-0"
                    leave-active-class="transition-[grid-template-rows,opacity] duration-150 ease-in motion-reduce:transition-none"
                    leave-to-class="grid-rows-[0fr]! opacity-0">
                    <div v-if="props.filters.search || fileFilters.isFiltered" class="mx-4 grid shrink-0 grid-rows-[1fr]">
                        <div class="min-h-0 overflow-hidden">

                            <!-- Empty Trash includes hidden items -->
                            <Alert variant="warning" class="mt-2 px-4 py-3">
                                <AlertTitle class="sr-only">Empty Trash includes hidden items</AlertTitle>
                                <AlertDescription class="flex items-center gap-3">
                                    <TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
                                    Emptying Trash permanently deletes all items, including those hidden by your search or filters.
                                </AlertDescription>
                            </Alert>
                        </div>
                    </div>
                </Transition>

                <!-- Space background actions -->
                <ContextMenu>
                    <ContextMenuTrigger as-child>
                        <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                            <PageSectionContent ref="pageSectionContent" :key="`page-section-content-${props.selectedSpace.uid}`" class="pt-4" tabindex="-1">
                                <EmptySpace
                                    v-if="!props.isTrash && !props.selectedCollection"
                                    ref="emptySpace"
                                    key="empty-space"
                                    :show-actions="true"
                                    :has-collections="props.selectedSpace.collections.length > 0"
                                    @new-collection="dialogNewCollection?.show({ spaceUid: props.selectedSpace.uid })" />

                                <EmptyCollection
                                    v-if="props.selectedCollection !== null && !props.selectedFolder && !props.isTrash && emptyState === 'location'"
                                    ref="emptyCollection"
                                    key="empty-collection"
                                    :show-actions="true"
                                    :can-upload="spaceUploads?.canPick ?? false"
                                    @new-folder="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: props.selectedCollection.uid, folderUid: null })"
                                    @upload-files="spaceUploads?.openFilePicker()"
                                    @upload-folder="spaceUploads?.openFolderPicker()" />

                                <EmptyFolder
                                    v-if="props.selectedCollection !== null && props.selectedFolder && !props.isTrash && emptyState === 'location'"
                                    ref="emptyFolder"
                                    key="empty-folder"
                                    :show-actions="true"
                                    :can-upload="spaceUploads?.canPick ?? false"
                                    @new-folder="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: props.selectedCollection.uid, folderUid: props.selectedFolder.uid })"
                                    @upload-files="spaceUploads?.openFilePicker()"
                                    @upload-folder="spaceUploads?.openFolderPicker()" />

                                <EmptyTrash
                                    v-if="props.isTrash && emptyState === 'location'"
                                    ref="emptyTrash"
                                    key="empty-trash" />

                                <EmptySearch
                                    v-if="(props.selectedCollection || props.isTrash) && (emptyState === 'search' || emptyState === 'filters')"
                                    ref="emptySearch"
                                    key="empty-search"
                                    :is-filtered="emptyState === 'filters'"
                                    @clear="search.clear" />

                                <ItemsTable
                                    v-if="view.mode === 'table' && (props.selectedCollection || props.isTrash) && fileFilters.items.length"
                                    ref="itemsTable"
                                    key="items-table"
                                    :size="view.sizes.table[0]"
                                    :items="fileFilters.items"
                                    :sort-by="fileFilters.sortBy"
                                    :sort-direction="fileFilters.sortDirection"
                                    @sort="fileFilters.sortByColumn"
                                    @open="space.navigation.open"
                                    @delete-file="(props.isTrash ? alertDialogDeleteFilePermanently : alertDialogDeleteFile)?.show($event)"
                                    @delete-files="(props.isTrash ? alertDialogDeleteFilesPermanently : alertDialogDeleteFiles)?.show($event)" />

                                <ItemsGrid
                                    v-if="view.mode === 'grid' && (props.selectedCollection || props.isTrash) && (fileFilters.items.length || space.itemsGrid?.dragging)"
                                    ref="itemsGrid"
                                    key="items-grid"
                                    :item-size="view.sizes.grid[0]"
                                    :items="fileFilters.items"
                                    :selected-folder="props.selectedFolder"
                                    :hovered-folder-uid="spaceUploads?.hoveredFolderUid"
                                    :clipboard="space.clipboard"
                                    :processing="gridMove.processing"
                                    :can-move="gridMove.canMove"
                                    @open="space.navigation.open"
                                    @open-folder="space.navigation.openLocation"
                                    @move="gridMove.submit"
                                    :is-trash="props.isTrash"
                                    @rename="dialogRenameFile?.show($event)"
                                    @generate-tags="router.visit(generateTags($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                    @save-hash="router.visit(saveHash($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                    @delete-file="(props.isTrash ? alertDialogDeleteFilePermanently : alertDialogDeleteFile)?.show($event)"
                                    @delete-files="(props.isTrash ? alertDialogDeleteFilesPermanently : alertDialogDeleteFiles)?.show($event)" />
                            </PageSectionContent>

                            <FloatingActionBarStack ref="floatingActionBarStack" key="floating-action-bar-stack">
                                <DownloadProgressBar
                                    v-if="pendingDownloads"
                                    ref="downloadProgressBar"
                                    key="download-progress-bar" />

                                <SpaceUploads
                                    ref="spaceUploads"
                                    key="space-uploads"
                                    :selected-space="props.selectedSpace"
                                    :selected-collection="props.selectedCollection"
                                    :selected-folder="props.selectedFolder"
                                    :drop-target="space.pageSectionContent?.$el ?? null"
                                    :can-upload="!mobile && !props.isTrash && props.selectedCollection !== null && uploads.page.props.config.spaceTypes[props.selectedSpace.type]?.allowsUploads === true" />

                                <FloatingActionBarClipboard
                                    v-if="space.clipboard.count"
                                    ref="floatingActionBarClipboard"
                                    key="floating-action-bar-clipboard-space-clipboard-bar"
                                    :clipboard="space.clipboard"
                                    :shortcuts="space.clipboardShortcuts" />

                                <SpaceSelectionBar
                                    v-if="space.cards && space.cards.selectionSummary.count > 1"
                                    ref="spaceSelectionBar"
                                    key="space-selection-bar"
                                    :item-count="fileFilters.items.length"
                                    :selection-summary="space.cards.selectionSummary"
                                    :can-copy="space.clipboard.canCopy"
                                    @select-all="space.cards?.selectAll()"
                                    @clear="space.cards?.clear()"
                                    @copy="space.navigation.copySelection"
                                    :is-trash="props.isTrash"
                                    @download="space.cards && download(space.cards.selectedUids)"
                                    @delete="space.cards?.requestDelete()" />
                            </FloatingActionBarStack>

                            <BottomBar ref="bottomBar" key="bottom-bar">
                                <BottomBarSideLeft
                                    ref="bottomBarSideLeft"
                                    key="bottom-bar-side-left"
                                    class="scrollbar-none overflow-x-auto py-1">

                                    <!-- Sort by -->
                                    <DropdownMenuSortBy
                                        ref="dropdownMenuSortBy"
                                        key="dropdown-menu-sort-by"
                                        v-model:sort-by="fileFilters.sortBy"
                                        :options="fileFilters.sortOptions" />

                                    <!-- Toggle sort direction -->
                                    <ActionToggleSortDirection
                                        ref="actionToggleSortDirection"
                                        key="action-toggle-sort-direction"
                                        type="button"
                                        variant="ghost"
                                        variant-on-hover="ghost"
                                        size="xs"
                                        :direction="fileFilters.sortDirection"
                                        class="rounded-full text-foreground-subtle"
                                        title="Toggle sort direction"
                                        :tooltip="false"
                                        @trigger="fileFilters.sortDirection = $event" />

                                    <!-- Filter by file type -->
                                    <DropdownMenuFileTypes
                                        ref="dropdownMenuFileTypes"
                                        key="dropdown-menu-file-types"
                                        v-model:types="fileFilters.types" />
                                </BottomBarSideLeft>

                                <BottomBarSideRight ref="bottomBarSideRight" key="bottom-bar-side-right">

                                    <!-- Item count -->
                                    <BadgeFileCount
                                        ref="badgeFileCount"
                                        key="badge-file-count"
                                        :count="fileFilters.items.length" />

                                    <!-- Item size -->
                                    <Slider
                                        v-model="view.sizes[view.mode]"
                                        size="sm"
                                        class="w-28"
                                        :thumb-attrs="{ 'aria-label': view.mode === 'grid' ? 'Grid item size' : 'Table row size' }"
                                        :min="view.mode === 'grid' ? 8 : 0"
                                        :max="view.mode === 'grid' ? 20 : 6"
                                        :step="1" />

                                    <!-- View mode -->
                                    <ToggleGroup type="single" variant="ghost" size="xs" aria-label="View mode" :model-value="view.mode" @update:model-value="view.setMode">
                                        <ToggleGroupItem value="grid" title="Grid view" aria-label="Grid view">
                                            <LayoutGrid aria-hidden="true" />
                                        </ToggleGroupItem>
                                        <ToggleGroupItem value="table" title="Table view" aria-label="Table view">
                                            <Table2 aria-hidden="true" />
                                        </ToggleGroupItem>
                                    </ToggleGroup>
                                </BottomBarSideRight>
                            </BottomBar>

                            <Dropzone type="fullscreen" class="pointer-events-none" :visible="spaceUploads?.showAreaDropzone ?? false" />
                            <Dropzone type="fullscreen" class="pointer-events-none" :icon="FolderInput" label="Move here" :visible="space.itemsGrid?.movingToBackground ?? false" />
                        </div>
                    </ContextMenuTrigger>

                    <ContextMenuContent :data-block-hotkeys="blockedHotkeys.overlay">

                        <!-- Labels -->
                        <ContextMenuLabelContainer>

                            <!-- Label -->
                            <ContextMenuLabel>
                                <Trash2 v-if="props.isTrash" />
                                <Folder v-else-if="props.selectedFolder" />
                                <Layers v-else />
                                <span>{{ props.isTrash ? "Trash" : props.selectedFolder?.name ?? props.selectedCollection?.name ?? props.selectedSpace.name }}</span>
                            </ContextMenuLabel>
                        </ContextMenuLabelContainer>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <ContextMenuIconRow
                            ref="contextMenuIconRowBackground"
                            key="context-menu-icon-row-background">

                            <!-- Upload Files -->
                            <ActionUploadFiles
                                v-if="props.selectedCollection && !props.isTrash"
                                ref="actionUploadFilesBackground"
                                key="action-upload-files-background"
                                type="contextMenuItem"
                                title="Upload Files"
                                aria-label="Upload Files"
                                :tooltip="true"
                                :disabled="!spaceUploads?.canPick"
                                @trigger="spaceUploads?.openFilePicker()" />

                            <!-- Upload Folder -->
                            <ActionUploadFolder
                                v-if="props.selectedCollection && !props.isTrash"
                                ref="actionUploadFolderBackground"
                                key="action-upload-folder-background"
                                type="contextMenuItem"
                                title="Upload Folder"
                                aria-label="Upload Folder"
                                :tooltip="true"
                                :disabled="!spaceUploads?.canPick"
                                @trigger="spaceUploads?.openFolderPicker()" />

                            <!-- New Folder -->
                            <ActionNewFolder
                                v-if="props.selectedCollection && !props.isTrash"
                                ref="actionNewFolderBackground"
                                key="action-new-folder-background"
                                type="contextMenuItem"
                                title="New Folder"
                                aria-label="New Folder"
                                :tooltip="true"
                                @trigger="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: props.selectedCollection.uid, folderUid: props.selectedFolder?.uid ?? null })" />

                            <!-- Paste here -->
                            <ActionPasteHere
                                ref="actionPasteHereBackground"
                                key="action-paste-here-background"
                                type="contextMenuItem"
                                title="Paste here"
                                aria-label="Paste here"
                                :tooltip="true"
                                :disabled="!space.clipboard.canPasteHere"
                                @trigger="space.clipboard.pasteHere" />
                        </ContextMenuIconRow>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <!-- New Collection -->
                        <ActionNewCollection
                            v-if="!props.selectedCollection && !props.selectedFolder && !props.isTrash"
                            ref="actionNewCollectionBackground"
                            key="action-new-collection-background"
                            type="contextMenuItem"
                            title="New Collection"
                            aria-label="New Collection"
                            :tooltip="false"
                            @trigger="dialogNewCollection?.show({ spaceUid: props.selectedSpace.uid })" />

                        <!-- Move here -->
                        <ActionMoveHere
                            v-if="space.clipboard.showPasteActions"
                            ref="actionMoveHereBackground"
                            key="action-move-here-background"
                            type="contextMenuItem"
                            title="Move here"
                            aria-label="Move here"
                            :tooltip="false"
                            :disabled="!space.clipboard.canMoveHere"
                            @trigger="space.clipboard.moveHere" />

                        <!-- Clear clipboard -->
                        <ActionClearClipboard
                            v-if="space.clipboard.count"
                            ref="actionClearClipboardBackground"
                            key="action-clear-clipboard-background"
                            type="contextMenuItem"
                            title="Clear clipboard"
                            aria-label="Clear clipboard"
                            :tooltip="false"
                            :disabled="space.clipboard.processing"
                            @trigger="space.clipboard.clear()" />

                        <!-- Empty Trash -->
                        <ActionEmptyTrash
                            v-if="props.isTrash && props.items.length"
                            ref="actionEmptyTrashBackground"
                            key="action-empty-trash-background"
                            type="contextMenuItem"
                            title="Empty Trash"
                            aria-label="Empty Trash"
                            :tooltip="false"
                            @trigger="alertDialogEmptyTrash?.show({ spaceUid: props.selectedSpace.uid })" />
                    </ContextMenuContent>
                </ContextMenu>
            </PageSection>
        </PageMain>

        <Transition
            enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
            enter-from-class="w-0! opacity-0"
            leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
            leave-to-class="w-0! opacity-0">
            <PageAside v-if="details.open" class="w-sidebar-width max-w-full overflow-hidden">
                <SpaceSidebarDetails
                    ref="spaceSidebarDetails"
                    :key="`space-sidebar-details-${props.selectedSpace.uid}`"
                    :selected-files="space.cards?.selectedFiles ?? []"
                    :selection-summary="space.cards?.selectionSummary"
                    @open="space.navigation.open"
                    @close="details.toggle"
                    :is-trash="props.isTrash"
                    @rename="dialogRenameFile?.show($event)"
                    @download="download"
                    @delete="space.cards?.requestDelete()" />
            </PageAside>
        </Transition>
    </Page>

    <FilePicker
        v-if="picker.open"
        ref="filePicker"
        key="file-picker"
        :spaces="props.spaces"
        @update:open="picker.open = $event" />

    <AlertDialogEmptyTrash
        ref="alertDialogEmptyTrash"
        :key="`alert-dialog-empty-trash-${props.selectedSpace.uid}`" />

    <DialogNewCollection
        ref="dialogNewCollection"
        key="dialog-new-collection"
        :data-block-hotkeys="blockedHotkeys.overlay" />

    <DialogNewFolder
        ref="dialogNewFolder"
        key="dialog-new-folder"
        :data-block-hotkeys="blockedHotkeys.overlay" />

    <DialogRenameCollection
        ref="dialogRenameCollection"
        :key="`dialog-rename-collection-${props.selectedSpace.uid}`" />

    <DialogRenameFile
        ref="dialogRenameFile"
        :key="`dialog-rename-file-${props.selectedSpace.uid}`"
        :data-block-hotkeys="blockedHotkeys.overlay" />

    <DialogSpaceSettings
        ref="dialogSpaceSettings"
        :key="`dialog-space-settings-${props.selectedSpace.uid}`"
        :data-block-hotkeys="blockedHotkeys.overlay" />

    <AlertDialogDeleteCollection
        ref="alertDialogDeleteCollection"
        :key="`alert-dialog-delete-collection-${props.selectedSpace.uid}`" />

    <AlertDialogDeleteFile
        ref="alertDialogDeleteFile"
        :key="`alert-dialog-delete-file-${props.selectedSpace.uid}`"
        :data-block-hotkeys="blockedHotkeys.overlay"
        @close-auto-focus="view.restoreDeleteFocus" />

    <AlertDialogDeleteFiles
        v-if="!props.isTrash"
        ref="alertDialogDeleteFiles"
        :key="`alert-dialog-delete-files-${props.selectedSpace.uid}`"
        :data-block-hotkeys="blockedHotkeys.overlay"
        @close-auto-focus="view.restoreDeleteFocus" />

    <AlertDialogDeleteFilePermanently
        v-if="props.isTrash"
        ref="alertDialogDeleteFilePermanently"
        :key="`alert-dialog-delete-file-permanently-${props.selectedSpace.uid}`"
        :data-block-hotkeys="blockedHotkeys.overlay"
        @close-auto-focus="view.restoreDeleteFocus" />

    <AlertDialogDeleteFilesPermanently
        v-if="props.isTrash"
        ref="alertDialogDeleteFilesPermanently"
        :key="`alert-dialog-delete-files-permanently-${props.selectedSpace.uid}`"
        :data-block-hotkeys="blockedHotkeys.overlay"
        @close-auto-focus="view.restoreDeleteFocus" />
</template>

<style scoped>
</style>
