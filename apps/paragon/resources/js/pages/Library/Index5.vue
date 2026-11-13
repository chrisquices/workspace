<script setup lang="ts">
import { Head } from "@inertiajs/vue3";
import { Info, RotateCcw, Square, SquareCheck, Trash2, X } from "@lucide/vue";
import { computed, reactive, useTemplateRef } from "vue";
import type { tableSizes } from "workspace-packages/ui/table";
import { useLocalPreference } from "@/lib/local-preferences";
import type { LibraryFolder, LibraryItem } from "@/types/library";
import type { BreadcrumbItem as BreadcrumbItemData } from "@/types/navigation";
import { Button } from "workspace-packages/ui/button";
import { ButtonGroup } from "workspace-packages/ui/button-group";
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "workspace-packages/ui/page";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import ContextMenuItems from "@/pages/Library/newpartials/ContextMenuItems.vue";
import DetailsSidebar from "@/pages/Library/newpartials/DetailsSidebar.vue";
import DeleteFileAlertDialog from "@/pages/Library/newpartials/DeleteFileAlertDialog.vue";
import DeleteFilesAlertDialog from "@/pages/Library/newpartials/DeleteFilesAlertDialog.vue";
import DownloadFile from "@/pages/Library/newpartials/DownloadFile.vue";
import DownloadFiles from "@/pages/Library/newpartials/DownloadFiles.vue";
import RestoreFiles from "@/pages/Library/newpartials/RestoreFiles.vue";
import Preview from "@/pages/Library/newpartials/Preview.vue";
import FolderSidebar from "@/pages/Library/newpartials/FolderSidebar.vue";
import NewFolderDialog from "@/pages/Library/newpartials/NewFolderDialog.vue";
import RenameFileDialog from "@/pages/Library/newpartials/RenameFileDialog.vue";
import PurgeFileAlertDialog from "@/pages/Library/newpartials/PurgeFileAlertDialog.vue";
import PurgeFilesAlertDialog from "@/pages/Library/newpartials/PurgeFilesAlertDialog.vue";
import Search from "@/pages/Library/newpartials/Search.vue";
import Sort from "@/pages/Library/newpartials/Sort.vue";
import BottomBar from "@/pages/Library/newpartials/BottomBar.vue";
import EmptySearch from "@/pages/Library/newpartials/EmptySearch.vue";
import EmptyTrash from "@/pages/Library/newpartials/EmptyTrash.vue";
import EmptyFolder from "@/pages/Library/newpartials/EmptyFolder.vue";
import EmptyLibrary from "@/pages/Library/newpartials/EmptyLibrary.vue";
import Thumbnail from "@/pages/Library/newpartials/Thumbnail.vue";
import LoadingState from "@/pages/Library/newpartials/LoadingState.vue";
import GridView from "@/pages/Library/newpartials/GridView.vue";
import TableView from "@/pages/Library/newpartials/TableView.vue";
import Selection from "@/pages/Library/newpartials/Selection.vue";
import Virtualizer from "@/pages/Library/newpartials/Virtualizer.vue";

const props = defineProps<{
    folders: LibraryFolder[]
    selectedFolder: LibraryFolder[]
    breadcrumbs: BreadcrumbItemData[]
    items?: LibraryItem[]
    search: string
    sortBy: "name" | "type" | "size" | "created_at"
    sortDirection: "asc" | "desc"
    isTrash: boolean
}>();

// region --- Preferences #PUBLIC --------------------------------------------------------------------------------------
const preferences = reactive({
    viewMode: useLocalPreference("library.view-mode"),
    gridSize: useLocalPreference("library.grid-size"),
    tableSize: useLocalPreference("library.table-size"),

    tableControlSize: computed(function (): keyof typeof tableSizes {
        const sizes = ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const;

        return sizes[preferences.tableSize[0]] ?? "default";
    }),
});

// endregion

const virtualizer = useTemplateRef<InstanceType<typeof Virtualizer>>("virtualizer");

const selection = useTemplateRef<InstanceType<typeof Selection>>("selection");

// region --- Items #PUBLIC --------------------------------------------------------------------------------------------
const items = reactive({
    isLoading: computed(function () {
        return props.items === undefined;
    }),

    loadedItems: computed(function () {
        return props.items ?? [];
    }),

    gridElement: useTemplateRef<InstanceType<typeof GridView>>("libraryGrid"),
    tableElement: useTemplateRef<InstanceType<typeof TableView>>("libraryTable"),
});

// endregion

const search = useTemplateRef<InstanceType<typeof Search>>("search");
const sorting = useTemplateRef<InstanceType<typeof Sort>>("sorting");
const thumbnail = useTemplateRef<InstanceType<typeof Thumbnail>>("thumbnail");
const folderSidebar = useTemplateRef<InstanceType<typeof FolderSidebar>>("folderSidebar");
const filePreview = useTemplateRef<InstanceType<typeof Preview>>("filePreview");
const detailsSidebar = useTemplateRef<InstanceType<typeof DetailsSidebar>>("detailsSidebar");
const newFolderDialog = useTemplateRef<InstanceType<typeof NewFolderDialog>>("newFolderDialog");
const renameFileDialog = useTemplateRef<InstanceType<typeof RenameFileDialog>>("renameFileDialog");
const restoreFiles = useTemplateRef<InstanceType<typeof RestoreFiles>>("restoreFiles");
const deleteFileAlertDialog = useTemplateRef<InstanceType<typeof DeleteFileAlertDialog>>("deleteFileAlertDialog");
const deleteFilesAlertDialog = useTemplateRef<InstanceType<typeof DeleteFilesAlertDialog>>("deleteFilesAlertDialog");
const purgeFileAlertDialog = useTemplateRef<InstanceType<typeof PurgeFileAlertDialog>>("purgeFileAlertDialog");
const purgeFilesAlertDialog = useTemplateRef<InstanceType<typeof PurgeFilesAlertDialog>>("purgeFilesAlertDialog");
const downloadFile = useTemplateRef<InstanceType<typeof DownloadFile>>("downloadFile");
const downloadFiles = useTemplateRef<InstanceType<typeof DownloadFiles>>("downloadFiles");

</script>

<template>
    <Head :title="props.isTrash ? 'Trash' : 'Library'" />

    <div class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">

        <!-- Library sidebar -->
        <FolderSidebar
            ref="folderSidebar"
            :folders="props.folders"
            :selected-folder="props.selectedFolder"
            :is-trash="props.isTrash"
            :sort-by="props.sortBy"
            :sort-direction="props.sortDirection"
            :search="props.search"
            @new-folder="newFolderDialog?.show()" />

        <div class="relative flex min-h-0 min-w-0 flex-1 flex-col">

            <!-- Library browser -->
            <Page class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

                <!-- Library -->
                <PageSection class="min-h-0 flex-1 gap-0 mb-0 overflow-hidden sm:gap-0 sm:mb-0">
                    <PageSectionHeading class="relative shrink-0 px-4 py-4 pb-4 sm:flex-wrap h-auto!">
                        <PageSectionHeadingTitle as="div" class="h-auto min-w-0">{{ props.breadcrumbs.at(-1)?.title }}</PageSectionHeadingTitle>
                        <PageSectionHeadingActions class="contents">
                            <div class="flex flex-wrap items-center justify-end gap-2">

                                <!-- Search items -->
                                <Search ref="search" :search="props.search" :is-trash="props.isTrash" />

                                <!-- Details -->
                                <Tooltip>
                                    <TooltipTrigger as-child>

                                        <!-- Details -->
                                        <Button type="button" variant="secondary" size="icon-xs" title="Details" aria-label="Details" @click.exact="detailsSidebar?.toggle()">
                                            <Info />
                                            <span class="sr-only">Details</span>
                                        </Button>
                                    </TooltipTrigger>

                                    <TooltipContent>Details</TooltipContent>
                                </Tooltip>
                            </div>
                            <!-- Library sorting -->
                            <Sort ref="sorting" :is-trash="props.isTrash" :sort-by="props.sortBy" :sort-direction="props.sortDirection" />
                        </PageSectionHeadingActions>
                    </PageSectionHeading>

                    <PageSectionContent class="library-view-content flex-1 gap-0 overflow-hidden" :content-class="['pt-[2px] pb-2', {'px-4': preferences.viewMode === 'grid'}]">

                        <!-- Library items -->
                        <LoadingState
                            :loading="items.isLoading || (search?.processing ?? false)"
                            :label="items.isLoading ? 'Loading files' : 'Searching files'">
                            <!-- Library empty state -->
                            <template v-if="!items.loadedItems.length">
                                <EmptySearch v-if="props.search" />
                                <EmptyTrash v-else-if="props.isTrash" />
                                <EmptyFolder v-else-if="props.selectedFolder.length" @new-folder="newFolderDialog?.show()" />
                                <EmptyLibrary v-else @new-folder="newFolderDialog?.show()" />
                            </template>

                            <!-- Library view transition -->
                            <Transition
                                mode="out-in"
                                enter-active-class="transition-opacity duration-160 ease-out motion-reduce:transition-none"
                                enter-from-class="opacity-0"
                                enter-to-class="opacity-100"
                                leave-active-class="pointer-events-none transition-opacity duration-120 ease-in motion-reduce:transition-none"
                                leave-from-class="opacity-100"
                                leave-to-class="opacity-0">

                                <!-- Library files -->
                                <GridView
                                    v-if="items.loadedItems.length && preferences.viewMode === 'grid'"
                                    ref="libraryGrid"
                                    key="grid"
                                    :state="virtualizer?.state ?? null"
                                    :item-size="preferences.gridSize[0]"
                                    :selected-uids="selection?.selected ?? []"
                                    :focused-uid="detailsSidebar?.uid"
                                    :animated-uid="thumbnail?.enabled ? thumbnail.uid : null"
                                    @focus="detailsSidebar?.focus($event)"
                                    @toggle="selection?.engine?.toggle($event)"
                                    @hover="thumbnail?.play"
                                    @hover-end="thumbnail?.stop()"
                                    @animation-error="thumbnail?.stop()"
                                    @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : filePreview?.open($event.uid)">
                                    <template #context-menu="{ item }">
                                        <ContextMenuItems
                                            :processing="{
                                                rename: renameFileDialog?.processing ?? false,
                                                deleteFile: deleteFileAlertDialog?.processing ?? false,
                                                deleteFiles: deleteFilesAlertDialog?.processing ?? false,
                                                restore: restoreFiles?.processing ?? false,
                                                purgeFile: purgeFileAlertDialog?.processing ?? false,
                                                purgeFiles: purgeFilesAlertDialog?.processing ?? false,
                                            }"
                                            @close-auto-focus="event => { if (filePreview?.isOpen || renameFileDialog?.isOpen || deleteFileAlertDialog?.isOpen || deleteFilesAlertDialog?.isOpen || purgeFileAlertDialog?.isOpen || purgeFilesAlertDialog?.isOpen) {
                                                event.preventDefault();
                                            } }"
                                            :item="item"
                                            :selected-uids="selection?.selected ?? []"
                                            :is-trash="props.isTrash"
                                            @preview="filePreview?.open($event)"
                                            @rename="renameFileDialog?.show($event)"
                                            @download="downloadFile?.submit($event.uid, $event.format)"
                                            @download-zip="downloadFiles?.submit($event)"
                                            @delete-file="deleteFileAlertDialog?.show($event)"
                                            @delete-files="deleteFilesAlertDialog?.show($event)"
                                            @restore="restoreFiles?.handleSubmit($event)"
                                            @purge-file="purgeFileAlertDialog?.show($event)"
                                            @purge-files="purgeFilesAlertDialog?.show($event)" />
                                    </template>
                                </GridView>

                                <!-- Library table -->
                                <TableView
                                    v-else-if="items.loadedItems.length && preferences.viewMode === 'table'"
                                    ref="libraryTable"
                                    key="table"
                                    :items="items.loadedItems"
                                    :size="preferences.tableControlSize"
                                    :selected-uids="selection?.selected ?? []"
                                    :focused-uid="detailsSidebar?.uid"
                                    :sort-by="props.sortBy"
                                    :sort-direction="props.sortDirection"
                                    @sort="sorting?.apply($event)"
                                    @focus="detailsSidebar?.focus($event)"
                                    @toggle="selection?.engine?.toggle($event)"
                                    @toggle-all="(selection?.selected.length ?? 0) === items.loadedItems.length ? selection?.engine?.clear() : selection?.engine?.selectAll()"
                                    @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : filePreview?.open($event.uid)">
                                    <template #context-menu="{ item }">
                                        <ContextMenuItems
                                            :processing="{
                                                rename: renameFileDialog?.processing ?? false,
                                                deleteFile: deleteFileAlertDialog?.processing ?? false,
                                                deleteFiles: deleteFilesAlertDialog?.processing ?? false,
                                                restore: restoreFiles?.processing ?? false,
                                                purgeFile: purgeFileAlertDialog?.processing ?? false,
                                                purgeFiles: purgeFilesAlertDialog?.processing ?? false,
                                            }"
                                            @close-auto-focus="event => { if (filePreview?.isOpen || renameFileDialog?.isOpen || deleteFileAlertDialog?.isOpen || deleteFilesAlertDialog?.isOpen || purgeFileAlertDialog?.isOpen || purgeFilesAlertDialog?.isOpen) {
                                                event.preventDefault();
                                            } }"
                                            :item="item"
                                            :selected-uids="selection?.selected ?? []"
                                            :is-trash="props.isTrash"
                                            @preview="filePreview?.open($event)"
                                            @rename="renameFileDialog?.show($event)"
                                            @download="downloadFile?.submit($event.uid, $event.format)"
                                            @download-zip="downloadFiles?.submit($event)"
                                            @delete-file="deleteFileAlertDialog?.show($event)"
                                            @delete-files="deleteFilesAlertDialog?.show($event)"
                                            @restore="restoreFiles?.handleSubmit($event)"
                                            @purge-file="purgeFileAlertDialog?.show($event)"
                                            @purge-files="purgeFilesAlertDialog?.show($event)" />
                                    </template>
                                </TableView>
                            </Transition>

                            <Selection
                                ref="selection"
                                :element="preferences.viewMode === 'grid' ? items.gridElement?.$el ?? null : items.tableElement?.bodyElement ?? null"
                                :items="items.loadedItems"
                                :view-mode="preferences.viewMode"
                                :virtualizer="virtualizer?.engine ?? null"
                                :columns="virtualizer?.state?.columns ?? 1" />
                        </LoadingState>
                    </PageSectionContent>
                </PageSection>
            </Page>

            <!-- Library status bar -->
            <BottomBar
                :breadcrumbs="props.breadcrumbs"
                :sort-by="props.sortBy"
                :sort-direction="props.sortDirection"
                :item-count="items.loadedItems.length"
                v-model:view-mode="preferences.viewMode"
                v-model:grid-size="preferences.gridSize"
                v-model:table-size="preferences.tableSize">
                <!-- Floating selection toolbar -->
                <div v-if="(selection?.selected.length ?? 0)" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group">

                    <!-- Selection count -->
                    <span class="px-2 text-xs font-medium whitespace-nowrap" role="status">
                        {{ (selection?.selected.length ?? 0) }} of {{ items.loadedItems.length }} selected
                    </span>

                    <!-- Deselect All -->
                    <Button v-if="(selection?.selected.length ?? 0) === items.loadedItems.length" type="button" variant="secondary" size="sm" title="Deselect All" aria-label="Deselect All" @click.exact="selection?.engine?.clear()">
                        <Square />
                        <span>Deselect All</span>
                    </Button>

                    <!-- Select All -->
                    <Button v-else type="button" variant="secondary" size="sm" title="Select All" aria-label="Select All" @click.exact="selection?.engine?.selectAll()">
                        <SquareCheck />
                        <span>Select All</span>
                    </Button>

                    <!-- Selected Media Actions -->
                    <ButtonGroup v-if="props.isTrash">

                        <!-- Restore -->
                        <Button type="button" variant="secondary" size="sm" :disabled="(restoreFiles?.processing ?? false) || (purgeFilesAlertDialog?.processing ?? false)" title="Restore" aria-label="Restore" @click.exact="restoreFiles?.handleSubmit(selection?.selected ?? [])">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="sm" :disabled="(restoreFiles?.processing ?? false) || (purgeFilesAlertDialog?.processing ?? false)" title="Delete permanently" aria-label="Delete permanently" @click.exact="purgeFilesAlertDialog?.show({uids: [...(selection?.selected ?? [])]})">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Move selected files to Trash -->
                    <ButtonGroup v-else-if="!props.isTrash">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="sm" :disabled="deleteFilesAlertDialog?.processing ?? false" title="Move to Trash" aria-label="Move to Trash" @click.exact="deleteFilesAlertDialog?.show({uids: [...(selection?.selected ?? [])]})">
                            <Trash2 />
                            <span class="sm:not-sr-only">Move to Trash</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Clear Selection -->
                    <Button type="button" variant="ghost" size="icon-sm" title="Clear Selection" aria-label="Clear Selection" @click.exact="selection?.engine?.clear()">
                        <X />
                        <span class="sr-only">Clear Selection</span>
                    </Button>
                </div>
            </BottomBar>
        </div>

        <!-- File details sidebar -->
        <DetailsSidebar ref="detailsSidebar" :items="props.items" :is-trash="props.isTrash" />

        <!-- Confirm file deletion -->
        <DeleteFileAlertDialog ref="deleteFileAlertDialog" />

        <!-- Confirm selected file deletion -->
        <DeleteFilesAlertDialog ref="deleteFilesAlertDialog" />

        <!-- Confirm permanent file deletion -->
        <PurgeFileAlertDialog ref="purgeFileAlertDialog" />

        <!-- Confirm permanent selected file deletion -->
        <PurgeFilesAlertDialog ref="purgeFilesAlertDialog" />

        <!-- Rename -->
        <RenameFileDialog ref="renameFileDialog" />

        <!-- New Folder -->
        <NewFolderDialog ref="newFolderDialog" :selected-folder="props.selectedFolder" />

        <DownloadFile ref="downloadFile" />
        <DownloadFiles ref="downloadFiles" />
        <RestoreFiles ref="restoreFiles" />
        <Preview ref="filePreview" :items="props.items" />
        <Thumbnail ref="thumbnail" :items="props.items" />
        <Virtualizer ref="virtualizer" :element="items.gridElement?.$el ?? null" :items="items.loadedItems" />
    </div>
</template>

<style scoped>
/* Keep this block available to Vite during hot updates. */
</style>
