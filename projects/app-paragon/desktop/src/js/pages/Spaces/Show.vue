<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from "vue";
import { usePreview } from "@/components/blocks/preview";
import { useSpaceBrowser } from "@/pages/Spaces/space-browser";
import SpaceItems from "@/pages/Spaces/partials/SpaceItems.vue";
import SpaceSelectionBar from "@/pages/Spaces/partials/SpaceSelectionBar.vue";
import { useDeleteFocus } from "@/pages/Spaces/space-selection";
import { useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import { provideSpaceActions, files } from "@/lib/file-actions";
import SpaceClipboardBar from "@/pages/Spaces/partials/SpaceClipboardBar.vue";
import { useEventListener, useMediaQuery } from "@vueuse/core";
import { useLocalPreference } from "@/lib/local-preferences";
import { ChevronDown, Trash2, Info, LayoutGrid, Table2, TriangleAlert } from "@lucide/vue";
import { Alert, AlertDescription, AlertTitle } from "@/components/primitives/alert";
import BadgeFileCount from "@/pages/Spaces/partials/BadgeFileCount.vue";
import { Slider } from "@/components/primitives/slider";
import { Toggle } from "@/components/primitives/toggle";
import { BottomBar, BottomBarSideLeft, BottomBarSideRight } from "@/components/blocks/bottom-bar";
import { Button } from "@/components/primitives/button";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "@/components/primitives/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/blocks/page";
import SpaceSidebar from "@/pages/Spaces/partials/SpaceSidebar.vue";
import EmptyNotSupported from "@/pages/Spaces/partials/EmptyNotSupported.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptyTrash from "@/pages/Spaces/partials/EmptyTrash.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import { useFileFilters } from "@/lib/file-filters";
import ActionToggleSortDirection from "@/components/blocks/actions/ActionToggleSortDirection.vue";
import DropdownMenuFileTypes from "@/pages/Spaces/partials/DropdownMenuFileTypes.vue";
import DropdownMenuSortBy from "@/pages/Spaces/partials/DropdownMenuSortBy.vue";
import ActionUploadFiles from "@/components/blocks/actions/ActionUploadFiles.vue";
import ActionUploadFolder from "@/components/blocks/actions/ActionUploadFolder.vue";
import ActionNewFolder from "@/components/blocks/actions/ActionNewFolder.vue";
import ActionNewCollection from "@/components/blocks/actions/ActionNewCollection.vue";
import ActionPasteHere from "@/components/blocks/actions/ActionPasteHere.vue";
import ActionMoveHere from "@/components/blocks/actions/ActionMoveHere.vue";
import ActionClearClipboard from "@/components/blocks/actions/ActionClearClipboard.vue";
import ActionEmptyTrash from "@/components/blocks/actions/ActionEmptyTrash.vue";
import ActionToggleDetails from "@/components/blocks/actions/ActionToggleDetails.vue";
import type { FolderEntry } from "@/types/bridge";
import { collectionIcon, spaceTypes } from "@/pages/Spaces/space-settings";
import { Folder, FolderInput } from "@lucide/vue";
import { useSpaceDrag } from "@/pages/Spaces/space-drag";
import { FloatingActionBarStack } from "@/components/blocks/floating-action-bar";
import SpaceUploads from "@/pages/Spaces/partials/SpaceUploads.vue";
import SpaceDragPreview from "@/pages/Spaces/partials/SpaceDragPreview.vue";
import { Dropzone } from "@/components/primitives/dropzone";
import type { SpaceFileTypeGroup, SpaceItem } from "@/types/space";

const props = defineProps<{
    space: FolderEntry,
    isTrash?: boolean
}>();

const emit = defineEmits<{ settings: [space: FolderEntry] }>();

const browser = useSpaceBrowser(function () { return (props.space); });
const actions = provideSpaceActions(props.space.name, function () { return (browser.location); });
const space = reactive(useSpaceNavigation(browser, actions, props));

const drag = useSpaceDrag(browser, actions, space);
const spaceUploads = useTemplateRef<InstanceType<typeof SpaceUploads>>("spaceUploads");

// region --- Folder shortcuts -----------------------------------------------------------------------------------------
useEventListener(
    window,
    "keydown",
    function (event) {
        if (!event.metaKey || event.repeat || files.prompt || files.trash.length || files.processing) {
            return;
        }

        if (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable], [role=dialog], [role=menu]")) {
            return;
        }

        const key = event.key.toLowerCase();

        if (event.shiftKey && key === "n") {
            event.preventDefault();
            actions.create();
        }
    },
);

// endregion

// region --- Directory search and filters -----------------------------------------------------------------------------
const query = ref("");
const fileFilters = useFileFilters(function () {
    const term = query.value
        .trim()
        .toLocaleLowerCase();

    return term
        ? browser.items.filter(function (item) {
                return (item.name
                    .toLocaleLowerCase()
                    .includes(term));
            })
        : browser.items;
});

useDeleteFocus(fileFilters, browser);

watch(
    function () { return (browser.location); },
    function () {
        query.value = "";
        fileFilters.types = null;
    },
);

const fileTypeGroups = computed(() => {
    const groups = new Map<string, SpaceFileTypeGroup>();
    const seen = new Set<string>();
    const labels = {
        image: "Images",
        audio: "Audio",
        video: "Videos",
        file: "Files",
    };

    for (const { type, extension } of browser.items) {
        if (type === "folder" || seen.has(extension)) {
            continue;
        }

        seen.add(extension);

        if (!groups.has(type)) {
            groups.set(type, {
                type: type,
                label: labels[type],
                formats: [],
            });
        }

        groups
            .get(type)!.formats
            .push({
                key: "extension:" + extension,
                label: extension.toUpperCase() || "No extension",
            });
    }

    return [...groups.values()];
});
const emptyState = computed(() => {
    if (fileFilters.items.length) return null;
    if (fileFilters.isFiltered) return "filters";

    return query.value.trim() ? "search" : "location";
});

function clearSearch() {
    if (fileFilters.isFiltered) {
        fileFilters.types = null;
    } else {
        query.value = "";
    }
}

// endregion

// region --- Item presentation and opening ----------------------------------------------------------------------------
const view = reactive({
    preview: usePreview(),
    mobile: useMediaQuery("(width < 48rem), (any-pointer: coarse)"),
    mode: useLocalPreference("space.view-mode"),

    sizes: {
        grid: useLocalPreference("space.grid-size"),
        table: useLocalPreference("space.table-size"),
    },

    open(item: SpaceItem): void {
        if (item.type === "folder") {
            space.navigation.openFolder(item.uid);

            return;
        }

        space.navigation.focusCard(item.uid);
        view.preview.open(
            function () { return (space.cards?.orderedItems ?? []); },
            item.uid,
            {
                get isTrash() { return !!props.isTrash; },

                rename(file) { actions.rename(file.uid); },

                deleteFile(file) { actions.remove([file.uid]); },
            },
            space.navigation.focusCard,
        );
    },
});
// endregion

</script>

<template>
    <EmptyNotSupported
        v-if="view.mobile"
        ref="emptyNotSupported"
        key="empty-not-supported"
        class="absolute inset-0 z-10 rounded-none bg-background" />

    <Page
        ref="page"
        key="page"
        class="isolate"
        :inert="view.mobile"
        @dragstart.prevent>
        <PageAside>
            <SpaceSidebar
                ref="spaceSidebar"
                :key="`space-sidebar-${browser.selectedSpace.uid}`"
                :selected-space="browser.selectedSpace"
                :selected-collection="browser.selectedCollection"
                :selected-folder="browser.selectedFolder"
                :hovered-folder-uid="drag.sidebarRow?.dataset.treeId"
                @settings="emit('settings', props.space)"
                @browse="browser.browse" />
        </PageAside>

        <PageMain>
            <PageSection>
                <PageSectionHeading class="border-b border-border">
                    <PageSectionHeadingTitle class="me-auto">
                        <span v-if="props.isTrash" class="flex items-center gap-2 text-sm">
                            <Trash2 class="size-4 text-foreground-muted" aria-hidden="true" />
                            Trash
                        </span>

                        <!-- Space Actions -->
                        <DropdownMenu v-else>
                            <DropdownMenuTrigger as-child>
                                <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 max-w-full p-0! text-sm" title="Space Actions" aria-label="Space Actions">
                                    <component :is="collectionIcon(browser.selectedCollection?.icon)" class="size-4 text-foreground-muted" aria-hidden="true" />
                                    <span class="sr-only">Space Actions</span>
                                    <span v-if="!browser.selectedCollection && !browser.selectedFolder">No Collection Selected</span>
                                    <span v-if="browser.selectedCollection && browser.selectedFolder" class="truncate text-foreground-muted">{{ browser.selectedCollection.name }}</span>
                                    <span v-else-if="browser.selectedCollection" class="truncate text-foreground">{{ browser.selectedCollection.name }}</span>
                                    <span v-if="browser.selectedCollection && browser.selectedFolder" class="shrink-0 px-2 font-bold text-foreground-muted" aria-hidden="true">·</span>
                                    <Folder v-if="browser.selectedFolder" class="size-4 text-foreground" />
                                    <span v-if="browser.selectedFolder" class="truncate text-foreground">{{ browser.selectedFolder.name }}</span>
                                    <ChevronDown class="text-foreground-muted" />
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent>

                                <!-- New Collection -->
                                <ActionNewCollection
                                    v-if="!browser.selectedCollection && !browser.selectedFolder"
                                    ref="actionNewCollection"
                                    key="action-new-collection"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="actions.processing"
                                    title="New Collection"
                                    aria-label="New Collection"
                                    @trigger="actions.create('')" />

                                <!-- Upload Files -->
                                <ActionUploadFiles
                                    v-if="browser.selectedCollection"
                                    ref="actionUploadFiles"
                                    key="action-upload-files"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="!spaceUploads?.canPick"
                                    title="Upload Files"
                                    aria-label="Upload Files"
                                    @trigger="spaceUploads?.openFilePicker()" />

                                <!-- Upload Folder -->
                                <ActionUploadFolder
                                    v-if="browser.selectedCollection"
                                    ref="actionUploadFolder"
                                    key="action-upload-folder"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="!spaceUploads?.canPick"
                                    title="Upload Folder"
                                    aria-label="Upload Folder"
                                    @trigger="spaceUploads?.openFolderPicker()" />

                                <!-- New Folder -->
                                <ActionNewFolder
                                    v-if="browser.selectedCollection"
                                    ref="actionNewFolder"
                                    key="action-new-folder"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="actions.processing"
                                    title="New Folder"
                                    aria-label="New Folder"
                                    @trigger="actions.create()" />

                                <!-- Paste -->
                                <ActionPasteHere
                                    v-if="browser.selectedCollection"
                                    ref="actionPasteHere"
                                    key="action-paste-here"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="!actions.canPasteHere"
                                    title="Paste"
                                    aria-label="Paste"
                                    @trigger="actions.pasteHere()" />

                                <!-- Move Here -->
                                <ActionMoveHere
                                    v-if="browser.selectedCollection"
                                    ref="actionMoveHere"
                                    key="action-move-here"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="!actions.canMoveHere"
                                    title="Move Here"
                                    aria-label="Move Here"
                                    @trigger="actions.moveHere()" />

                                <!-- Clear Clipboard -->
                                <ActionClearClipboard
                                    v-if="browser.selectedCollection"
                                    ref="actionClearClipboard"
                                    key="action-clear-clipboard"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="!actions.count || actions.processing"
                                    title="Clear Clipboard"
                                    aria-label="Clear Clipboard"
                                    @trigger="actions.clear()" />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </PageSectionHeadingTitle>

                    <!-- Empty Trash -->
                    <ActionEmptyTrash
                        v-if="props.isTrash && browser.items.length"
                        ref="actionEmptyTrash"
                        key="action-empty-trash"
                        type="button"
                        variant="primary"
                        size="sm"
                        :tooltip="false"
                        disabled
                        title="Empty Trash"
                        aria-label="Empty Trash" />

                    <SpaceSearch
                        ref="spaceSearch"
                        :key="`space-search-${browser.selectedFolder?.uid ?? browser.selectedCollection?.uid ?? `trash-${browser.selectedSpace.uid}`}`"
                        v-model:search="query"
                        @exit="space.navigation.focusGrid" />

                    <Transition
                        enter-active-class="transition-[width,margin,opacity] duration-200 ease-out motion-reduce:transition-none"
                        enter-from-class="w-0! -ms-2 opacity-0"
                        leave-active-class="pointer-events-none transition-[width,margin,opacity] duration-250 ease-in motion-reduce:transition-none"
                        leave-to-class="w-0! -ms-2 opacity-0">
                        <div class="flex w-control-height shrink-0 justify-end">

                            <!-- Details -->
                            <ActionToggleDetails
                                ref="actionToggleDetails"
                                key="action-toggle-details"
                                type="button"
                                variant="secondary"
                                size="icon"
                                :tooltip="false"
                                disabled
                                title="Details"
                                aria-controls="space-details-sidebar"
                                :aria-expanded="false" />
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
                    <div v-if="query || fileFilters.isFiltered" class="mx-4 grid shrink-0 grid-rows-[1fr]">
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

                <!-- Space Background Actions -->
                <ContextMenu>
                    <ContextMenuTrigger as-child>
                        <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                            <PageSectionContent ref="pageSectionContent" :key="browser.location" class="pt-4" tabindex="-1">
                                <p v-if="browser.error" class="m-auto text-sm" role="alert">{{ browser.error }}</p>
                                <p v-else-if="browser.loading && !browser.items.length" class="m-auto text-sm text-foreground-muted" role="status">Loading…</p>
                                <EmptySpace
                                    v-else-if="!props.isTrash && !browser.selectedCollection"
                                    ref="emptySpace"
                                    key="empty-space"
                                    :show-actions="true"
                                    :has-collections="browser.selectedSpace.collections.length > 0"
                                    @new-collection="actions.create('')" />

                                <EmptyCollection
                                    v-else-if="browser.selectedCollection !== null && !browser.selectedFolder && !props.isTrash && emptyState === 'location'"
                                    ref="emptyCollection"
                                    key="empty-collection"
                                    :icon="browser.selectedCollection.icon"
                                    :show-actions="true"
                                    :can-upload="spaceUploads?.canPick ?? false"
                                    @new-folder="actions.create()"
                                    @upload-files="spaceUploads?.openFilePicker()"
                                    @upload-folder="spaceUploads?.openFolderPicker()" />

                                <EmptyFolder
                                    v-else-if="browser.selectedCollection !== null && browser.selectedFolder && !props.isTrash && emptyState === 'location'"
                                    ref="emptyFolder"
                                    key="empty-folder"
                                    :show-actions="true"
                                    :can-upload="spaceUploads?.canPick ?? false"
                                    @new-folder="actions.create()"
                                    @upload-files="spaceUploads?.openFilePicker()"
                                    @upload-folder="spaceUploads?.openFolderPicker()" />

                                <EmptyTrash
                                    v-else-if="props.isTrash && emptyState === 'location'"
                                    ref="emptyTrash"
                                    key="empty-trash" />

                                <EmptySearch
                                    v-else-if="(browser.selectedCollection || props.isTrash) && (emptyState === 'search' || emptyState === 'filters')"
                                    ref="emptySearch"
                                    key="empty-search"
                                    :is-filtered="emptyState === 'filters'"
                                    @clear="clearSearch" />

                                <SpaceItems
                                    v-else-if="fileFilters.items.length"
                                    ref="spaceItems"
                                    :size="view.sizes[view.mode][0]"
                                    :mode="view.mode"
                                    :items="fileFilters.items"
                                    :hovered-folder-uid="spaceUploads?.hoveredFolderUid"
                                    :move-folder-uid="drag.folderUid"
                                    :clipboard="actions"
                                    :sort-by="fileFilters.sortBy"
                                    :sort-direction="fileFilters.sortDirection"
                                    @open="view.open"
                                    @sort="fileFilters.sortByColumn"
                                    :is-trash="!!props.isTrash"
                                    @delete-file="actions.remove([$event.uid])"
                                    @delete-files="actions.remove($event.uids)" />
                            </PageSectionContent>

                            <FloatingActionBarStack ref="floatingActionBarStack" key="floating-action-bar-stack">

                                <!--
                                <DownloadProgressBar
                                    v-if="pendingDownloads"
                                    ref="downloadProgressBar"
                                    key="download-progress-bar" />

                                -->
                                <SpaceUploads
                                    ref="spaceUploads"
                                    key="space-uploads"
                                    :items="browser.items"
                                    :selected-space="browser.selectedSpace"
                                    :selected-collection="browser.selectedCollection"
                                    :selected-folder="browser.selectedFolder"
                                    :drop-target="space.pageSectionContent?.$el ?? null"
                                    :can-upload="!view.mobile && !props.isTrash && browser.selectedCollection !== null && spaceTypes[props.space.spaceType ?? 'multimedia'].allowsUploads" />

                                <!--

                                <FloatingActionBarClipboard
                                    v-if="space.clipboard.count"
                                    ref="floatingActionBarClipboard"
                                    key="floating-action-bar-clipboard-space-clipboard-bar"
                                    :clipboard="space.clipboard"
                                    :shortcuts="space.clipboardShortcuts" />

                                -->
                                <SpaceSelectionBar
                                    v-if="space.cards && space.cards.selectionSummary.count > 1"
                                    ref="spaceSelectionBar"
                                    key="space-selection-bar"
                                    :item-count="fileFilters.items.length"
                                    :selection-summary="space.cards.selectionSummary"
                                    :can-copy="!actions.processing"
                                    @select-all="space.cards?.selectAll()"
                                    @clear="space.cards?.clear()"
                                    @copy="space.navigation.copySelection"
                                    :is-trash="!!props.isTrash"
                                    @delete="space.cards?.requestDelete()" />

                                <SpaceClipboardBar
                                    v-if="actions.count"
                                    key="space-clipboard-bar-clipboard"
                                    :clipboard="actions"
                                    :shortcuts="space.clipboardShortcuts" />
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

                                    <!-- Toggle Sort Direction -->
                                    <ActionToggleSortDirection
                                        ref="actionToggleSortDirection"
                                        key="action-toggle-sort-direction"
                                        type="button"
                                        variant="ghost"
                                        variant-on-hover="ghost"
                                        size="xs"
                                        :direction="fileFilters.sortDirection"
                                        class="rounded-full text-foreground-subtle"
                                        :tooltip="false"
                                        title="Toggle Sort Direction"
                                        @trigger="fileFilters.sortDirection = $event" />

                                    <!-- Filter by file type -->
                                    <DropdownMenuFileTypes
                                        ref="dropdownMenuFileTypes"
                                        key="dropdown-menu-file-types"
                                        :file-type-groups="fileTypeGroups"
                                        v-model:types="fileFilters.types" />
                                </BottomBarSideLeft>

                                <BottomBarSideRight ref="bottomBarSideRight" key="bottom-bar-side-right">

                                    <!-- Item count -->
                                    <BadgeFileCount
                                        ref="badgeFileCount"
                                        key="badge-file-count"
                                        :count="fileFilters.items.length" />

                                    <!-- Toggle table view -->
                                    <Toggle
                                        variant="ghost"
                                        size="icon-xs"
                                        class="text-foreground-subtle"
                                        :model-value="view.mode === 'table'"
                                        :title="view.mode === 'grid' ? 'Switch to table view' : 'Switch to grid view'"
                                        aria-label="Table view"
                                        @update:model-value="view.mode = $event ? 'table' : 'grid'">
                                        <Table2 v-if="view.mode === 'grid'" aria-hidden="true" />
                                        <LayoutGrid v-else aria-hidden="true" />
                                    </Toggle>

                                    <!-- Item size -->
                                    <Slider
                                        size="sm"
                                        class="w-28"
                                        v-model="view.sizes[view.mode]"
                                        :thumb-attrs="{ 'aria-label': view.mode === 'grid' ? 'Grid item size' : 'Table row size' }"
                                        :min="view.mode === 'grid' ? 8 : 0"
                                        :max="view.mode === 'grid' ? 20 : 6"
                                        :step="1" />
                                </BottomBarSideRight>
                            </BottomBar>

                            <SpaceDragPreview
                                ref="spaceDragPreview"
                                key="space-drag-preview"
                                :drag="drag" />

                            <Dropzone type="fullscreen" class="pointer-events-none" :visible="spaceUploads?.showAreaDropzone ?? false" />
                            <Dropzone type="fullscreen" class="pointer-events-none" :icon="FolderInput" label="Move here" :visible="drag.movingToBackground" />
                        </div>
                    </ContextMenuTrigger>

                    <ContextMenuContent>

                        <!-- Labels -->
                        <ContextMenuLabelContainer>

                            <!-- Label -->
                            <ContextMenuLabel>
                                <Trash2 v-if="props.isTrash" />
                                <Folder v-else-if="browser.selectedFolder" />
                                <component v-else :is="collectionIcon(browser.selectedCollection?.icon)" aria-hidden="true" />
                                <span>{{ props.isTrash ? "Trash" : browser.selectedFolder?.name ?? browser.selectedCollection?.name ?? browser.selectedSpace.name }}</span>
                            </ContextMenuLabel>
                        </ContextMenuLabelContainer>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <ContextMenuIconRow
                            ref="contextMenuIconRowBackground"
                            key="context-menu-icon-row-background">

                            <!-- Upload Files -->
                            <ActionUploadFiles
                                v-if="browser.selectedCollection && !props.isTrash"
                                ref="actionUploadFilesBackground"
                                key="action-upload-files-background"
                                type="contextMenuItem"
                                :tooltip="true"
                                :disabled="!spaceUploads?.canPick"
                                title="Upload Files"
                                aria-label="Upload Files"
                                @trigger="spaceUploads?.openFilePicker()" />

                            <!-- Upload Folder -->
                            <ActionUploadFolder
                                v-if="browser.selectedCollection && !props.isTrash"
                                ref="actionUploadFolderBackground"
                                key="action-upload-folder-background"
                                type="contextMenuItem"
                                :tooltip="true"
                                :disabled="!spaceUploads?.canPick"
                                title="Upload Folder"
                                aria-label="Upload Folder"
                                @trigger="spaceUploads?.openFolderPicker()" />

                            <!-- New Folder -->
                            <ActionNewFolder
                                v-if="browser.selectedCollection && !props.isTrash"
                                ref="actionNewFolderBackground"
                                key="action-new-folder-background"
                                type="contextMenuItem"
                                :tooltip="true"
                                :disabled="actions.processing"
                                title="New Folder"
                                aria-label="New Folder"
                                @trigger="actions.create()" />

                            <!-- Paste Here -->
                            <ActionPasteHere
                                ref="actionPasteHereBackground"
                                key="action-paste-here-background"
                                type="contextMenuItem"
                                :tooltip="true"
                                :disabled="!actions.canPasteHere"
                                title="Paste Here"
                                aria-label="Paste Here"
                                @trigger="actions.pasteHere()" />
                        </ContextMenuIconRow>

                        <!-- Separator -->
                        <ContextMenuSeparator />

                        <!-- New Collection -->
                        <ActionNewCollection
                            v-if="!browser.selectedCollection && !browser.selectedFolder && !props.isTrash"
                            ref="actionNewCollectionBackground"
                            key="action-new-collection-background"
                            type="contextMenuItem"
                            :tooltip="false"
                            :disabled="actions.processing"
                            title="New Collection"
                            aria-label="New Collection"
                            @trigger="actions.create('')" />

                        <!-- Move Here -->
                        <ActionMoveHere
                            v-if="browser.selectedCollection"
                            ref="actionMoveHereBackground"
                            key="action-move-here-background"
                            type="contextMenuItem"
                            :tooltip="false"
                            :disabled="!actions.canMoveHere"
                            title="Move Here"
                            aria-label="Move Here"
                            @trigger="actions.moveHere()" />

                        <!-- Clear Clipboard -->
                        <ActionClearClipboard
                            v-if="browser.selectedCollection"
                            ref="actionClearClipboardBackground"
                            key="action-clear-clipboard-background"
                            type="contextMenuItem"
                            :tooltip="false"
                            :disabled="!actions.count || actions.processing"
                            title="Clear Clipboard"
                            aria-label="Clear Clipboard"
                            @trigger="actions.clear()" />

                        <!-- Empty Trash -->
                        <ActionEmptyTrash
                            v-if="props.isTrash && browser.items.length"
                            ref="actionEmptyTrashBackground"
                            key="action-empty-trash-background"
                            type="contextMenuItem"
                            :tooltip="false"
                            disabled
                            title="Empty Trash"
                            aria-label="Empty Trash" />
                    </ContextMenuContent>
                </ContextMenu>
            </PageSection>
        </PageMain>

        <!--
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
                    @open="view.open"
                    @close="details.toggle"
                    :is-trash="props.isTrash"
                    @rename="dialogRenameFile?.show($event)"
                    @download="download"
                    @delete="space.cards?.requestDelete()" />
            </PageAside>
        </Transition>
        -->
    </Page>

    <!--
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
        />

    <DialogNewFolder
        ref="dialogNewFolder"
        key="dialog-new-folder"
        />

    <DialogRenameCollection
        ref="dialogRenameCollection"
        :key="`dialog-rename-collection-${props.selectedSpace.uid}`" />

    <DialogEditCollectionIcon
        ref="dialogEditCollectionIcon"
        :key="`dialog-edit-collection-icon-${props.selectedSpace.uid}`" />

    <DialogRenameFile
        ref="dialogRenameFile"
        :key="`dialog-rename-file-${props.selectedSpace.uid}`"
        />

    <DialogSpaceSettings
        ref="dialogSpaceSettings"
        :key="`dialog-space-settings-${props.selectedSpace.uid}`"
        />

    <AlertDialogDeleteCollection
        ref="alertDialogDeleteCollection"
        :key="`alert-dialog-delete-collection-${props.selectedSpace.uid}`" />

    <AlertDialogDeleteFile
        ref="alertDialogDeleteFile"
        :key="`alert-dialog-delete-file-${props.selectedSpace.uid}`"

        @close-auto-focus="view.restoreDeleteFocus" />

    <AlertDialogDeleteFiles
        v-if="!props.isTrash"
        ref="alertDialogDeleteFiles"
        :key="`alert-dialog-delete-files-${props.selectedSpace.uid}`"

        @close-auto-focus="view.restoreDeleteFocus" />

    <AlertDialogDeleteFilePermanently
        v-if="props.isTrash"
        ref="alertDialogDeleteFilePermanently"
        :key="`alert-dialog-delete-file-permanently-${props.selectedSpace.uid}`"

        @close-auto-focus="view.restoreDeleteFocus" />

    <AlertDialogDeleteFilesPermanently
        v-if="props.isTrash"
        ref="alertDialogDeleteFilesPermanently"
        :key="`alert-dialog-delete-files-permanently-${props.selectedSpace.uid}`"

        @close-auto-focus="view.restoreDeleteFocus" />
    -->
</template>

<style scoped>
</style>
