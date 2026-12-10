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
import AlertDialogPurgeFile from "@/pages/Spaces/partials/AlertDialogPurgeFile.vue";
import AlertDialogPurgeFiles from "@/pages/Spaces/partials/AlertDialogPurgeFiles.vue";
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
</script>

<template>
  <Page>
    <PageAside>
      <SidebarSpace
          ref="sidebarSpace"
          :key="props.selectedSpace.uid"
          :space="props.selectedSpace"


          :folders="props.folders"
          :collection="props.selectedCollection"
          :collections="props.collections"
          :selected-folder="props.selectedFolder"
          :new-folder-action="fileActions.newFolder"
          :config="folderItemMenu"
          :is-trash="props.isTrash" />
    </PageAside>

    <PageMain :key="props.selectedSpace.uid">

    </PageMain>
  </Page>
</template>

<style scoped>
</style>
