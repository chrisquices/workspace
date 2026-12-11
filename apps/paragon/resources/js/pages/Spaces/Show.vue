<script setup lang="ts">
import { blockedHotkeys, useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import { reactive, useTemplateRef } from "vue";
import { router } from "@inertiajs/vue3";
import { generateTags, move, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { queryParams } from "@/wayfinder";
import { useLocalPreference } from "@/lib/local-preferences";
import { downloadFile, downloadFiles } from "@/lib/paragon";
import { FloatingActionBarStack } from "@/components/FloatingActionBar";
import { ChevronDown, Trash2, Layers } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SelectedSpace, Space, SpaceCollection, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import SpaceSidebar from "@/pages/Spaces/partials/SpaceSidebar.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptyTrash from "@/pages/Spaces/partials/EmptyTrash.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import SpaceBottomBar from "@/pages/Spaces/partials/SpaceBottomBar.vue";
import SpaceClipboardBar from "@/pages/Spaces/partials/SpaceClipboardBar.vue";
import SpaceSelectionBar from "@/pages/Spaces/partials/SpaceSelectionBar.vue";
import DialogNewCollection from "@/pages/Spaces/partials/DialogNewCollection.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
import AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import AlertDialogDeleteFiles from "@/pages/Spaces/partials/AlertDialogDeleteFiles.vue";
import AlertDialogDeleteFilePermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilePermanently.vue";
import AlertDialogDeleteFilesPermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilesPermanently.vue";
import ActionUploadFiles from "@/pages/Spaces/partials/ActionUploadFiles.vue";
import ActionUploadFolder from "@/pages/Spaces/partials/ActionUploadFolder.vue";
import ActionNewFolder from "@/pages/Spaces/partials/ActionNewFolder.vue";
import ActionNewCollection from "@/pages/Spaces/partials/ActionNewCollection.vue";
import ActionPaste from "@/pages/Spaces/partials/ActionPaste.vue";
import ActionMoveHere from "@/pages/Spaces/partials/ActionMoveHere.vue";
import ActionClearClipboard from "@/pages/Spaces/partials/ActionClearClipboard.vue";
import ActionEmptyTrash from "@/pages/Spaces/partials/ActionEmptyTrash.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import UploadPanel from "@/pages/Spaces/partials/UploadPanel.vue";
import { Folder, FolderInput } from "@lucide/vue";

const props = defineProps<{
    spaces: Space[]
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection | null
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

const { navigation, itemsGrid, cards, clipboard, pageSectionContent } = useSpaceNavigation(props);
const dialogNewCollection = useTemplateRef<InstanceType<typeof DialogNewCollection>>("dialogNewCollection");
const alertDialogEmptyTrash = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("alertDialogEmptyTrash");
const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");
const spaceSidebar = useTemplateRef<InstanceType<typeof SpaceSidebar>>("spaceSidebar");
const grid = reactive({
    size: useLocalPreference("space.grid-size"),
});

// region --- Grid Moves -----------------------------------------------------------------------------------------------
const gridMove = reactive({
    processing: false,

    canMove(uids: string[], target: string): boolean {
        const destination = navigation.destinations.get(target);

        if (gridMove.processing || props.isTrash || !destination) {
            return false;
        }

        let ancestor: string | null = destination.folderUid;

        while (ancestor !== null) {
            if (uids.includes(ancestor)) return false;

            ancestor = navigation.destinations.get(ancestor)?.parentUid ?? null;
        }
        return true;
    },

    submit(uids: string[], target: string): void {
        const destination = navigation.destinations.get(target);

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
            preserveScroll: true,
            preserveState: true,
            onError: toastFirstValidationError,

            onFinish: function () { gridMove.processing = false; },
        });
    },
});

// endregion

const search = reactive({
    clear(): void {
        const query = queryParams({
            mergeQuery: props.filters.types.length ? { types: null } : { search: null },
        });

        router.get(window.location.pathname + query, {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onError: toastFirstValidationError,
        });
    },
});

</script>

<template>
    <Page ref="page" key="page">
        <PageAside>
            <SpaceSidebar
                ref="spaceSidebar"
                :key="`space-sidebar-${props.selectedSpace.uid}`"
                :hovered-folder-uid="itemsGrid?.hoveredSidebarFolderUid"
                :selected-space="props.selectedSpace"
                :selected-collection="props.selectedCollection"
                :selected-folder="props.selectedFolder"
                @open-folder="navigation.openLocation"
                :is-trash="props.isTrash"
                @empty-trash="alertDialogEmptyTrash?.show()" />
        </PageAside>

        <PageMain :key="props.selectedSpace.uid">
            <PageSection>
                <PageSectionHeading>
                    <PageSectionHeadingTitle>

                        <!-- Space actions -->
                        <DropdownMenu>
                            <DropdownMenuTrigger as-child>
                                <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 p-0! text-sm" title="Space actions" aria-label="Space actions">
                                    <Layers v-if="!props.isTrash && !props.selectedFolder" class="size-4 text-foreground-muted" />
                                    <span class="sr-only">Space actions</span>
                                    <Folder v-if="!props.isTrash && props.selectedFolder" class="size-4 text-foreground-muted" />
                                    <span v-if="!props.isTrash && !props.selectedCollection && !props.selectedFolder">No Collection Selected</span>
                                    <span v-if="!props.isTrash && props.selectedCollection && !props.selectedFolder">{{ props.selectedCollection.name }}</span>
                                    <span v-if="!props.isTrash && props.selectedFolder">
                                        <template v-if="props.selectedCollection">{{ props.selectedCollection.name }} / </template>
                                        {{ props.selectedFolder.name }}
                                    </span>
                                    <Trash2 v-if="props.isTrash" class="size-4 text-foreground-muted" />
                                    <span v-if="props.isTrash">Trash</span>
                                    <ChevronDown class="text-foreground-muted" />
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent>

                                <!-- New Collection -->
                                <ActionNewCollection
                                    v-if="!props.selectedCollection && !props.selectedFolder && !props.isTrash"
                                    ref="actionNewCollection"
                                    key="action-new-collection"
                                    type="dropdownMenuItem"
                                    title="New Collection"
                                    aria-label="New Collection"
                                    :tooltip="false"
                                    @trigger="dialogNewCollection?.show()" />

                                <!-- Upload Files -->
                                <ActionUploadFiles
                                    v-if="props.selectedCollection && !props.isTrash"
                                    ref="actionUploadFiles"
                                    key="action-upload-files"
                                    type="dropdownMenuItem"
                                    title="Upload Files"
                                    aria-label="Upload Files"
                                    :tooltip="false"
                                    :disabled="!uploadPanel?.canPick"
                                    @trigger="uploadPanel?.openFilePicker()" />

                                <!-- Upload Folder -->
                                <ActionUploadFolder
                                    v-if="props.selectedCollection && !props.isTrash"
                                    ref="actionUploadFolder"
                                    key="action-upload-folder"
                                    type="dropdownMenuItem"
                                    title="Upload Folder"
                                    aria-label="Upload Folder"
                                    :tooltip="false"
                                    :disabled="!uploadPanel?.canPick"
                                    @trigger="uploadPanel?.openFolderPicker()" />

                                <!-- New Folder -->
                                <ActionNewFolder
                                    v-if="props.selectedCollection && !props.isTrash"
                                    ref="actionNewFolder"
                                    key="action-new-folder"
                                    type="dropdownMenuItem"
                                    title="New Folder"
                                    aria-label="New Folder"
                                    :tooltip="false"
                                    @trigger="navigation.newFolder" />

                                <!-- Paste -->
                                <ActionPaste
                                    v-if="clipboard.count && props.selectedCollection && !props.isTrash"
                                    ref="actionPaste"
                                    key="action-paste"
                                    type="dropdownMenuItem"
                                    title="Paste"
                                    aria-label="Paste"
                                    :tooltip="false"
                                    :disabled="clipboard.processing"
                                    @trigger="clipboard.paste(props.selectedFolder?.uid ?? null)" />

                                <!-- Move here -->
                                <ActionMoveHere
                                    v-if="clipboard.count && props.selectedCollection && !props.isTrash"
                                    ref="actionMoveHere"
                                    key="action-move-here"
                                    type="dropdownMenuItem"
                                    title="Move here"
                                    aria-label="Move here"
                                    :tooltip="false"
                                    :disabled="clipboard.processing"
                                    @trigger="clipboard.paste(props.selectedFolder?.uid ?? null, true)" />

                                <!-- Clear clipboard -->
                                <ActionClearClipboard
                                    v-if="clipboard.count"
                                    ref="actionClearClipboard"
                                    key="action-clear-clipboard"
                                    type="dropdownMenuItem"
                                    title="Clear clipboard"
                                    aria-label="Clear clipboard"
                                    :tooltip="false"
                                    :disabled="clipboard.processing"
                                    @trigger="clipboard.clear()" />

                                <!-- Empty Trash -->
                                <ActionEmptyTrash
                                    v-if="props.isTrash && props.items.length"
                                    ref="actionEmptyTrash"
                                    key="action-empty-trash"
                                    type="dropdownMenuItem"
                                    title="Empty Trash"
                                    aria-label="Empty Trash"
                                    :tooltip="false"
                                    @trigger="alertDialogEmptyTrash?.show()" />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </PageSectionHeadingTitle>

                    <SpaceSearch
                        v-if="props.selectedCollection && !props.isTrash"
                        ref="spaceSearch"
                        :key="`space-search-${props.selectedFolder?.uid ?? props.selectedCollection.uid}`"
                        :search="props.filters.search"
                        @exit="navigation.focusGrid" />
                </PageSectionHeading>

                <!-- Space background actions -->
                <ContextMenu>
                    <ContextMenuTrigger as-child>
                        <PageSectionContent ref="pageSectionContent" key="page-section-content" class="relative" tabindex="-1">
                            <EmptySpace
                                v-if="!props.isTrash && !props.selectedCollection"
                                ref="emptySpace"
                                key="empty-space"
                                :has-collections="props.selectedSpace.collections.length > 0"
                                @new-collection="dialogNewCollection?.show()" />

                            <EmptyCollection
                                v-if="props.selectedCollection !== null && !props.selectedFolder && !props.isTrash && !props.filters.search && props.filters.types.length === 0 && props.items.length === 0"
                                ref="emptyCollection"
                                key="empty-collection"
                                :can-upload="uploadPanel?.canPick ?? false"
                                @new-folder="navigation.newFolder"
                                @upload-files="uploadPanel?.openFilePicker()"
                                @upload-folder="uploadPanel?.openFolderPicker()" />

                            <EmptyFolder
                                v-if="props.selectedCollection !== null && props.selectedFolder && !props.isTrash && !props.filters.search && props.filters.types.length === 0 && props.items.length === 0"
                                ref="emptyFolder"
                                key="empty-folder"
                                :can-upload="uploadPanel?.canPick ?? false"
                                @new-folder="navigation.newFolder"
                                @upload-files="uploadPanel?.openFilePicker()"
                                @upload-folder="uploadPanel?.openFolderPicker()" />

                            <EmptyTrash
                                v-if="props.isTrash && !props.filters.search && props.filters.types.length === 0 && props.items.length === 0"
                                ref="emptyTrash"
                                key="empty-trash" />

                            <EmptySearch
                                v-if="(props.selectedCollection || props.isTrash) && (props.filters.search || props.filters.types.length > 0) && props.items.length === 0"
                                ref="emptySearch"
                                key="empty-search"
                                :is-filtered="props.filters.types.length > 0"
                                @clear="search.clear" />

                            <ItemsGrid
                                v-if="(props.selectedCollection || props.isTrash) && (props.items.length || itemsGrid?.dragging)"
                                ref="itemsGrid"
                                key="items-grid"
                                :item-size="grid.size[0]"
                                :hovered-folder-uid="uploadPanel?.hoveredFolderUid"
                                :selected-folder="props.selectedFolder"
                                :items="props.items"
                                :clipboard-processing="clipboard.processing"
                                :can-move="gridMove.canMove"
                                :can-paste="Boolean(clipboard.count && props.selectedCollection && !props.isTrash)"
                                @copy="clipboard.copy"
                                @move="gridMove.submit"
                                @paste="clipboard.paste($event.type === 'folder' ? $event.uid : props.selectedFolder?.uid ?? null)"
                                @pointerover="spaceSidebar?.prefetch($event)"
                                @pointerout="spaceSidebar?.prefetch($event)"
                                :is-trash="props.isTrash"
                                @generate-tags="router.visit(generateTags($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                @save-hash="router.visit(saveHash($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                @download="downloadFile"
                                @download-zip="downloadFiles" />

                            <template #footer>
                                <FloatingActionBarStack ref="floatingActionBarStack" key="floating-action-bar-stack">
                                    <SpaceClipboardBar
                                        v-if="clipboard.count"
                                        ref="spaceClipboardBar"
                                        key="space-clipboard-bar"
                                        :count="clipboard.count"
                                        :processing="clipboard.processing"
                                        :can-paste="clipboard.canPasteInto(props.selectedFolder?.uid ?? null)"
                                        @clear="clipboard.clear()"
                                        @move="clipboard.paste(props.selectedFolder?.uid ?? null, true)"
                                        @paste="clipboard.paste(props.selectedFolder?.uid ?? null)" />

                                    <SpaceSelectionBar
                                        v-if="cards?.hasSelection"
                                        ref="spaceSelectionBar"
                                        key="space-selection-bar"
                                        :selection-summary="cards.selectionSummary"
                                        :item-count="props.items.length"
                                        :is-trash="props.isTrash"
                                        :clipboard-processing="clipboard.processing"
                                        @select-all="cards?.selectAll()"
                                        @copy="cards && clipboard.copy(cards.targetUids)"
                                        @download="cards && downloadFiles(cards.targetUids)"
                                        @delete="navigation.deleteSelection"
                                        @clear="cards?.clearSelection()" />
                                </FloatingActionBarStack>

                                <SpaceBottomBar
                                    ref="spaceBottomBar"
                                    key="space-bottom-bar"
                                    :types="props.filters.types"
                                    v-model:grid-size="grid.size"
                                    :item-count="props.items.length"
                                    :sort-by="props.filters.sortBy"
                                    :sort-direction="props.filters.sortDirection" />

                                <Dropzone type="fullscreen" :visible="uploadPanel?.showAreaDropzone ?? false" class="pointer-events-none" />
                                <Dropzone type="fullscreen" :visible="itemsGrid?.movingToBackground ?? false" :icon="FolderInput" label="Move here" class="pointer-events-none" />
                            </template>
                        </PageSectionContent>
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
                                :disabled="!uploadPanel?.canPick"
                                @trigger="uploadPanel?.openFilePicker()" />

                            <!-- Upload Folder -->
                            <ActionUploadFolder
                                v-if="props.selectedCollection && !props.isTrash"
                                ref="actionUploadFolderBackground"
                                key="action-upload-folder-background"
                                type="contextMenuItem"
                                title="Upload Folder"
                                aria-label="Upload Folder"
                                :tooltip="true"
                                :disabled="!uploadPanel?.canPick"
                                @trigger="uploadPanel?.openFolderPicker()" />

                            <!-- New Folder -->
                            <ActionNewFolder
                                v-if="props.selectedCollection && !props.isTrash"
                                ref="actionNewFolderBackground"
                                key="action-new-folder-background"
                                type="contextMenuItem"
                                title="New Folder"
                                aria-label="New Folder"
                                :tooltip="true"
                                @trigger="navigation.newFolder" />

                            <!-- Paste here -->
                            <ActionPaste
                                ref="actionPasteBackground"
                                key="action-paste-background"
                                type="contextMenuItem"
                                title="Paste here"
                                aria-label="Paste here"
                                :tooltip="true"
                                :disabled="!clipboard.count || !props.selectedCollection || props.isTrash || clipboard.processing"
                                @trigger="clipboard.paste(props.selectedFolder?.uid ?? null)" />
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
                            @trigger="dialogNewCollection?.show()" />

                        <!-- Move here -->
                        <ActionMoveHere
                            v-if="clipboard.count && props.selectedCollection && !props.isTrash"
                            ref="actionMoveHereBackground"
                            key="action-move-here-background"
                            type="contextMenuItem"
                            title="Move here"
                            aria-label="Move here"
                            :tooltip="false"
                            :disabled="clipboard.processing"
                            @trigger="clipboard.paste(props.selectedFolder?.uid ?? null, true)" />

                        <!-- Clear clipboard -->
                        <ActionClearClipboard
                            v-if="clipboard.count"
                            ref="actionClearClipboardBackground"
                            key="action-clear-clipboard-background"
                            type="contextMenuItem"
                            title="Clear clipboard"
                            aria-label="Clear clipboard"
                            :tooltip="false"
                            :disabled="clipboard.processing"
                            @trigger="clipboard.clear()" />

                        <!-- Empty Trash -->
                        <ActionEmptyTrash
                            v-if="props.isTrash && props.items.length"
                            ref="actionEmptyTrashBackground"
                            key="action-empty-trash-background"
                            type="contextMenuItem"
                            title="Empty Trash"
                            aria-label="Empty Trash"
                            :tooltip="false"
                            @trigger="alertDialogEmptyTrash?.show()" />
                    </ContextMenuContent>
                </ContextMenu>
            </PageSection>
        </PageMain>
    </Page>

    <AlertDialogEmptyTrash
        ref="alertDialogEmptyTrash"
        :key="`alert-dialog-empty-trash-${props.selectedSpace.uid}`"
        :selected-space="props.selectedSpace" />

    <DialogNewCollection
        ref="dialogNewCollection"
        :key="`dialog-new-collection-${props.selectedSpace.uid}`"
        :selected-space="props.selectedSpace"
        :data-block-hotkeys="blockedHotkeys.overlay" />

    <DialogNewFolder
        v-if="props.selectedCollection && !props.isTrash"
        ref="dialogNewFolder"
        :key="`dialog-new-folder-${props.selectedFolder?.uid ?? props.selectedCollection.uid}`"
        :selected-space="props.selectedSpace"
        :selected-collection="props.selectedCollection"
        :selected-folder="props.selectedFolder"
        v-bind="navigation.newFolderDialog" />

    <DialogRenameFile
        v-if="!props.isTrash"
        ref="dialogRenameFile"
        :key="`dialog-rename-file-${props.selectedSpace.uid}`"
        v-bind="navigation.renameDialog" />

    <AlertDialogDeleteFile
        v-if="!props.isTrash"
        ref="alertDialogDeleteFile"
        :key="`alert-dialog-delete-file-${props.selectedSpace.uid}`"
        v-bind="navigation.deleteDialog" />

    <AlertDialogDeleteFiles
        v-if="!props.isTrash"
        ref="alertDialogDeleteFiles"
        :key="`alert-dialog-delete-files-${props.selectedSpace.uid}`"
        v-bind="navigation.deleteDialog" />

    <AlertDialogDeleteFilePermanently
        v-if="props.isTrash"
        ref="alertDialogDeleteFilePermanently"
        :key="`alert-dialog-delete-file-permanently-${props.selectedSpace.uid}`"
        v-bind="navigation.deleteDialog" />

    <AlertDialogDeleteFilesPermanently
        v-if="props.isTrash"
        ref="alertDialogDeleteFilesPermanently"
        :key="`alert-dialog-delete-files-permanently-${props.selectedSpace.uid}`"
        v-bind="navigation.deleteDialog" />

    <UploadPanel
        ref="uploadPanel"
        key="upload-panel"
        :drop-target="pageSectionContent?.$el ?? null"
        :selected-space="props.selectedSpace"
        :selected-collection="props.selectedCollection"
        :selected-folder="props.selectedFolder"
        :can-upload="!props.isTrash && props.selectedCollection !== null" />
</template>

<style scoped>
</style>
