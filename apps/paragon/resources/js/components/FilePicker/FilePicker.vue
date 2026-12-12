<script setup lang="ts">
import { blockedHotkeys, useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import { useDeleteFocus } from "@/pages/Spaces/space-selection";
import { reactive, useTemplateRef } from "vue";
import { Head, router } from "@inertiajs/vue3";
import { generateTags, move, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { queryParams } from "@/wayfinder";
import { useLocalPreference } from "@/lib/local-preferences";
import { FloatingActionBarStack } from "@/components/FloatingActionBar";
import { ChevronDown, Trash2, Layers } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogTitle } from "workspace-packages/ui/dialog";
import { Dropzone } from "workspace-packages/ui/dropzone";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SelectedSpace, Space, SpaceCollection, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import FilePickerSidebarNodes from "@/components/FilePicker/FilePickerSidebarNodes.vue";
import FilePickerSidebarDetails from "@/components/FilePicker/FilePickerSidebarDetails.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptyTrash from "@/pages/Spaces/partials/EmptyTrash.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import SpaceStatusBar from "@/pages/Spaces/partials/SpaceStatusBar.vue";
import FloatingActionBarClipboard from "@/pages/Spaces/partials/SpaceClipboardBar.vue";
import SpaceSelectionBar from "@/pages/Spaces/partials/SpaceSelectionBar.vue";
import DialogNewCollection from "@/pages/Spaces/partials/DialogNewCollection.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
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

const detailsOpen = useLocalPreference("spaces.sidebar-details.is-open");

function toggleDetails(): void {
    detailsOpen.value = !detailsOpen.value;
}

const dialogNewCollection = useTemplateRef<InstanceType<typeof DialogNewCollection>>("dialogNewCollection");
const dialogNewFolder = useTemplateRef<InstanceType<typeof DialogNewFolder>>("dialogNewFolder");
const dialogRenameFile = useTemplateRef<InstanceType<typeof DialogRenameFile>>("dialogRenameFile");
const alertDialogDeleteFile = useTemplateRef<InstanceType<typeof AlertDialogDeleteFile>>("alertDialogDeleteFile");
const alertDialogDeleteFiles = useTemplateRef<InstanceType<typeof AlertDialogDeleteFiles>>("alertDialogDeleteFiles");
const alertDialogDeleteFilePermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilePermanently>>("alertDialogDeleteFilePermanently");
const alertDialogDeleteFilesPermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilesPermanently>>("alertDialogDeleteFilesPermanently");
const alertDialogEmptyTrash = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("alertDialogEmptyTrash");
const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");
const filePickerSidebarNodes = useTemplateRef<InstanceType<typeof FilePickerSidebarNodes>>("filePickerSidebarNodes");
const restoreDeleteFocus = useDeleteFocus(props);
const space = reactive(useSpaceNavigation(props, toggleDetails));

const grid = reactive({
    size: useLocalPreference("space.grid-size"),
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

    <!-- File Picker -->
    <Dialog default-open>
        <DialogContent class="flex h-[90dvh] w-[95vw] flex-col overflow-hidden p-0 sm:max-w-none">
            <DialogTitle class="sr-only">File Picker</DialogTitle>

            <Page
                key="page"
                @pointerover="filePickerSidebarNodes?.prefetch($event)"
                @pointerout="filePickerSidebarNodes?.prefetch($event)"
                @dragstart.prevent>
                <PageAside>
                    <FilePickerSidebarNodes
                        ref="filePickerSidebarNodes"
                        :key="`file-picker-sidebar-nodes-${props.selectedSpace.uid}`"
                        :selected-space="props.selectedSpace"
                        :selected-collection="props.selectedCollection"
                        :selected-folder="props.selectedFolder"
                        @open-folder="space.navigation.openLocation" />
                </PageAside>

                <PageMain :key="props.selectedSpace.uid">
                    <PageSection>
                        <PageSectionHeading>
                            <PageSectionHeadingTitle>

                                <!-- Space actions -->
                                <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 max-w-full p-0! text-sm" title="Space actions" aria-label="Space actions">
                                    <Layers v-if="!props.isTrash && (props.selectedCollection || !props.selectedFolder)" class="size-4 text-foreground-muted" />
                                    <span class="sr-only">Space actions</span>
                                    <span v-if="!props.isTrash && !props.selectedCollection && !props.selectedFolder">No Collection Selected</span>
                                    <span v-if="!props.isTrash && props.selectedCollection" class="truncate" :class="props.selectedFolder ? 'text-foreground-muted' : 'text-foreground'">{{ props.selectedCollection.name }}</span>
                                    <span v-if="!props.isTrash && props.selectedCollection && props.selectedFolder" class="shrink-0 px-2 font-bold text-foreground-muted" aria-hidden="true">·</span>
                                    <Folder v-if="!props.isTrash && props.selectedFolder" class="size-4 text-foreground" />
                                    <span v-if="!props.isTrash && props.selectedFolder" class="truncate text-foreground">{{ props.selectedFolder.name }}</span>
                                    <Trash2 v-if="props.isTrash" class="size-4 text-foreground-muted" />
                                    <span v-if="props.isTrash">Trash</span>
                                    <ChevronDown class="text-foreground-muted" />
                                </Button>
                            </PageSectionHeadingTitle>

                            <SpaceSearch
                                ref="spaceSearch"
                                :key="`space-search-${props.selectedFolder?.uid ?? props.selectedCollection?.uid ?? `trash-${props.selectedSpace.uid}`}`"
                                class="ms-auto"
                                :search="props.filters.search"
                                @exit="space.navigation.focusGrid" />
                        </PageSectionHeading>

                        <!-- Space background actions -->
                                <PageSectionContent ref="pageSectionContent" key="page-section-content" tabindex="-1">
                                    <EmptySpace
                                        v-if="!props.isTrash && !props.selectedCollection"
                                        ref="emptySpace"
                                        key="empty-space"
                                        :has-collections="props.selectedSpace.collections.length > 0"
                                        @new-collection="dialogNewCollection?.show({ spaceUid: props.selectedSpace.uid })" />

                                    <EmptyCollection
                                        v-if="props.selectedCollection !== null && !props.selectedFolder && !props.isTrash && !props.filters.search && props.filters.types.length === 0 && props.items.length === 0"
                                        ref="emptyCollection"
                                        key="empty-collection"
                                        :can-upload="uploadPanel?.canPick ?? false"
                                        @new-folder="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: props.selectedCollection.uid, folderUid: null })"
                                        @upload-files="uploadPanel?.openFilePicker()"
                                        @upload-folder="uploadPanel?.openFolderPicker()" />

                                    <EmptyFolder
                                        v-if="props.selectedCollection !== null && props.selectedFolder && !props.isTrash && !props.filters.search && props.filters.types.length === 0 && props.items.length === 0"
                                        ref="emptyFolder"
                                        key="empty-folder"
                                        :can-upload="uploadPanel?.canPick ?? false"
                                        @new-folder="dialogNewFolder?.show({ spaceUid: props.selectedSpace.uid, collectionUid: props.selectedCollection.uid, folderUid: props.selectedFolder.uid })"
                                        @upload-files="uploadPanel?.openFilePicker()"
                                        @upload-folder="uploadPanel?.openFolderPicker()" />

                                    <EmptySearch
                                        v-if="(props.selectedCollection || props.isTrash) && (props.filters.search || props.filters.types.length > 0) && props.items.length === 0"
                                        ref="emptySearch"
                                        key="empty-search"
                                        :is-filtered="props.filters.types.length > 0"
                                        @clear="search.clear" />

                                    <ItemsGrid
                                        v-if="(props.selectedCollection || props.isTrash) && (props.items.length || space.itemsGrid?.dragging)"
                                        ref="itemsGrid"
                                        key="items-grid"
                                        :item-size="grid.size[0]"
                                        :items="props.items"
                                        :selected-folder="props.selectedFolder"
                                        :hovered-folder-uid="uploadPanel?.hoveredFolderUid"
                                        :clipboard="space.clipboard"
                                        :processing="gridMove.processing"
                                        :can-move="gridMove.canMove"
                                        @move="gridMove.submit"
                                        :is-trash="props.isTrash"
                                        @rename="dialogRenameFile?.show($event)"
                                        @generate-tags="router.visit(generateTags($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                        @save-hash="router.visit(saveHash($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                        @delete-file="(props.isTrash ? alertDialogDeleteFilePermanently : alertDialogDeleteFile)?.show($event)"
                                        @delete-files="(props.isTrash ? alertDialogDeleteFilesPermanently : alertDialogDeleteFiles)?.show($event)" />

                                    <template #footer>
                                        <SpaceStatusBar
                                            ref="spaceStatusBar"
                                            key="space-status-bar-space-bottom-bar"
                                            :types="props.filters.types"
                                            v-model:grid-size="grid.size"
                                            :item-count="props.items.length"
                                            :sort-by="props.filters.sortBy"
                                            :sort-direction="props.filters.sortDirection" />
                                    </template>
                                </PageSectionContent>
                    </PageSection>
                </PageMain>

                <Transition
                    enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
                    enter-from-class="w-0! opacity-0"
                    leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
                    leave-to-class="w-0! opacity-0">
                    <PageAside v-if="detailsOpen" class="w-sidebar-width max-w-full overflow-hidden">
                        <FilePickerSidebarDetails
                            ref="filePickerSidebarDetails"
                            :key="`file-picker-sidebar-details-${props.selectedSpace.uid}`"
                            :selected-files="space.cards?.selectedFiles ?? []" />
                    </PageAside>
                </Transition>
            </Page>

        </DialogContent>
    </Dialog>
</template>

<style scoped>
</style>
