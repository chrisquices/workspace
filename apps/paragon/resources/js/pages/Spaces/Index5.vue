<script setup lang="ts">
import {Head, usePage} from "@inertiajs/vue3";
import {useEventListener, useTimeoutFn} from "@vueuse/core";
import {Folder} from "@lucide/vue";
import {computed, reactive, toRef, useTemplateRef, watch} from "vue";
import type {tableSizes} from "workspace-packages/ui/table";
import {useHotkeys} from "workspace-packages/ui-engines/hotkeys/vue";
import {ContextMenu, ContextMenuTrigger} from "workspace-packages/ui/context-menu";
import {useLocalPreference} from "@/lib/local-preferences";
import {index as spaceIndex, trash as spaceTrash} from "@/routes/spaces";
import type {Space, SpaceCollection, SpaceFolder, SpaceItem} from "@/types/space";
import {Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from "@/components/Page";
import ContextMenuItems from "@/pages/Spaces/newpartials/ContextMenuItems.vue";
import ContextMenuBackground from "@/pages/Spaces/newpartials/ContextMenuBackground.vue";
import SidebarInformation from "@/pages/Spaces/newpartials/SidebarInformation.vue";
import SidebarInformationTrigger from "@/pages/Spaces/newpartials/SidebarInformationTrigger.vue";
import DeleteFileAlertDialog from "@/pages/Spaces/newpartials/DeleteFileAlertDialog.vue";
import DeleteFilesAlertDialog from "@/pages/Spaces/newpartials/DeleteFilesAlertDialog.vue";
import {downloadFile, downloadFiles, getFolderPath, useParagonClipboard} from "@/lib/paragon";
import RestoreFiles from "@/pages/Spaces/newpartials/RestoreFiles.vue";
import {usePreview} from "@/components/Preview";
import SidebarFolderNavigation from "@/pages/Spaces/newpartials/SidebarFolderNavigation.vue";
import UploadPanel from "@/pages/Spaces/newpartials/UploadPanel.vue";
import NewFolderDialog from "@/pages/Spaces/newpartials/NewFolderDialog.vue";
import RenameFileDialog from "@/pages/Spaces/newpartials/RenameFileDialog.vue";
import PurgeFileAlertDialog from "@/pages/Spaces/newpartials/PurgeFileAlertDialog.vue";
import PurgeFilesAlertDialog from "@/pages/Spaces/newpartials/PurgeFilesAlertDialog.vue";
import Search from "@/pages/Spaces/newpartials/Search.vue";
import Toolbar from "@/pages/Spaces/newpartials/Toolbar.vue";
import BottomBar from "@/pages/Spaces/newpartials/BottomBar.vue";
import FloatingActionBar from "@/pages/Spaces/newpartials/FloatingActionBar.vue";
import FloatingClipboardBar from "@/pages/Spaces/newpartials/FloatingClipboardBar.vue";
import EmptySearch from "@/pages/Spaces/newpartials/EmptySearch.vue";
import EmptyTrash from "@/pages/Spaces/newpartials/EmptyTrash.vue";
import EmptyFolder from "@/pages/Spaces/newpartials/EmptyFolder.vue";
import EmptyCollection from "@/pages/Spaces/newpartials/EmptyCollection.vue";
import EmptySpace from "@/pages/Spaces/newpartials/EmptySpace.vue";
import Thumbnail from "@/pages/Spaces/newpartials/Thumbnail.vue";
import LoadingContent from "@/pages/Spaces/newpartials/LoadingContent.vue";
import GridView from "@/pages/Spaces/newpartials/GridView.vue";
import TableView from "@/pages/Spaces/newpartials/TableView.vue";
import Selection from "@/pages/Spaces/newpartials/Selection.vue";
import Virtualizer from "@/pages/Spaces/newpartials/Virtualizer.vue";
import MoveFiles from "@/pages/Spaces/newpartials/MoveFiles.vue";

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

// region --- Current URL ----------------------------------------------------------------------------------------------
const currentUrl = computed(function () {
  if (props.isTrash) {
    return spaceTrash.url(`sp-${props.selectedSpace.uid}`);
  }

  if (props.selectedFolder) {
    return spaceIndex.url(`fo-${props.selectedFolder.uid}`);
  }

  if (props.selectedCollection) {
    return spaceIndex.url(`co-${props.selectedCollection.uid}`);
  }

  return spaceIndex.url(`sp-${props.selectedSpace.uid}`);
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

  tableControlSize: computed(function (): keyof typeof tableSizes {
    const sizes = ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const;

    return sizes[preferences.tableSize[0]] ?? "default";
  }),
});

const items = reactive({
  loadedItems: computed(function () {
    return props.items;
  }),

  gridElement: useTemplateRef<InstanceType<typeof GridView>>("spaceGrid"),
  tableElement: useTemplateRef<InstanceType<typeof TableView>>("spaceTable"),
});

// region --- Recent Items ---------------------------------------------------------------------------------------------
const recentItems = reactive({
  uids: new Set<string>(),
  timeout: useTimeoutFn(function (): void {
    recentItems.uids.clear();
  }, 2000, {immediate: false}),
});

watch(toRef(usePage(), "flash"), function (flash, previous) {
  const uids = flash.affectedItemUids;
  if (!uids?.length || uids === previous?.affectedItemUids) return;

  recentItems.uids = new Set(uids);
  recentItems.timeout.start();
}, {immediate: true, flush: "sync"});
watch(function () { return props.selectedSpace.uid; }, function () {
  recentItems.uids.clear();
  recentItems.timeout.stop();
});
// endregion

const virtualizer = useTemplateRef<InstanceType<typeof Virtualizer>>("virtualizer");
const spacePage = useTemplateRef<InstanceType<typeof Page>>("spacePage");
const selection = useTemplateRef<InstanceType<typeof Selection>>("selection");
const search = useTemplateRef<InstanceType<typeof Search>>("search");
const toolbar = useTemplateRef<InstanceType<typeof Toolbar>>("toolbar");
const thumbnail = useTemplateRef<InstanceType<typeof Thumbnail>>("thumbnail");
const folderSidebar = useTemplateRef<InstanceType<typeof SidebarFolderNavigation>>("folderSidebar");
const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");
// region --- Preview --------------------------------------------------------------------------------------------------
const preview = usePreview();

watch(function () { return props.selectedSpace.uid; }, function () {
  preview.close();
});
// endregion
const detailsSidebar = useTemplateRef<InstanceType<typeof SidebarInformation>>("detailsSidebar");
const newFolderDialog = useTemplateRef<InstanceType<typeof NewFolderDialog>>("newFolderDialog");
const renameFileDialog = useTemplateRef<InstanceType<typeof RenameFileDialog>>("renameFileDialog");
const restoreFiles = useTemplateRef<InstanceType<typeof RestoreFiles>>("restoreFiles");
const deleteFileAlertDialog = useTemplateRef<InstanceType<typeof DeleteFileAlertDialog>>("deleteFileAlertDialog");
const deleteFilesAlertDialog = useTemplateRef<InstanceType<typeof DeleteFilesAlertDialog>>("deleteFilesAlertDialog");
const purgeFileAlertDialog = useTemplateRef<InstanceType<typeof PurgeFileAlertDialog>>("purgeFileAlertDialog");
const purgeFilesAlertDialog = useTemplateRef<InstanceType<typeof PurgeFilesAlertDialog>>("purgeFilesAlertDialog");

const spaceHotkeys = useHotkeys({
  config: function () {
    return {input: {target: spacePage.value?.$el?.ownerDocument ?? null}};
  },
  bindings: [{
    id: "focus-space-search",
    keys: ["ctrl+f", "meta+f", "ctrl+meta+f"],
    allowInEditable: true,
    allowInControls: true,
    repeat: true,
    preventDefault: false,
    handler: function ({event}) {
      search.value?.focus(event);
    },
  }, {
    id: "open-parent-folder",
    keys: ["meta+arrowup", "ctrl+arrowup", "ctrl+meta+arrowup"],
    allowInControls: true,
    preventDefault: false,
    handler: function ({event}) {
      if (!spaceShortcutAllowed(event) || props.isTrash || !props.selectedFolder) return;
      event.preventDefault();
      folderSidebar.value?.open(getFolderPath(props.folders, props.selectedFolder.uid).at(-2)?.uid ?? null);
    },
  }, {
    id: "open-focused-item",
    keys: ["meta+arrowdown", "ctrl+arrowdown", "ctrl+meta+arrowdown"],
    allowInControls: true,
    preventDefault: false,
    handler: function ({event}) {
      if (!spaceShortcutAllowed(event)) return;
      const item = items.loadedItems.find(function (candidate) { return candidate.uid === detailsSidebar.value?.uid; });
      if (!item) {
        const first = items.loadedItems[0];
        if (first && focusPreviewedItem(first.uid)) event.preventDefault();
        return;
      }
      if (item.type === "folder" && props.isTrash) return;
      event.preventDefault();
      if (item.type === "folder") folderSidebar.value?.open(item.uid);
      else preview.open(() => props.items, item.uid, focusPreviewedItem);
    },
  }, {
    id: "move-items-to-trash",
    keys: ["meta+backspace", "meta+delete"],
    allowInControls: true,
    preventDefault: false,
    handler: function ({event}) {
      if (!spaceShortcutAllowed(event) || props.isTrash) return;
      const selected = selection.value?.selected ?? [];
      const uid = selected[0] ?? detailsSidebar.value?.uid;
      if (!uid) return;
      const item = items.loadedItems.find(function (candidate) { return candidate.uid === uid; });
      if (!item) return;
      event.preventDefault();
      if (selected.length > 1) deleteFilesAlertDialog.value?.show({uids: [...selected]});
      else deleteFileAlertDialog.value?.show({uid: item.uid, name: item.name});
    },
  }],
});

// region --- Clipboard ------------------------------------------------------------------------------------------------
const clipboard = useParagonClipboard();

useEventListener(function () {
  return spacePage.value?.$el?.ownerDocument as Document | undefined;
}, "keydown", function (event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.shiftKey || !spaceShortcutAllowed(event, true) || props.isTrash || !props.selectedCollection) return;
  const mac = spaceHotkeys.state.value?.platform === "mac";
  if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;

  if (event.code === "KeyC" && !event.altKey) {
    if (spacePage.value?.$el?.ownerDocument.getSelection()?.toString()) return;
    let uids = selection.value?.selected ?? [];
    if (!uids.length && detailsSidebar.value?.uid) uids = [detailsSidebar.value.uid];
    if (!uids.length || clipboard.processing) return;
    event.preventDefault();
    clipboard.copy(uids);
  } else if (event.code === "KeyV" && clipboard.count) {
    event.preventDefault();
    clipboard.paste(props.selectedFolder?.uid ?? null, event.altKey);
  }
});
// endregion

function spaceShortcutAllowed(event: KeyboardEvent, allowControls: boolean = false): boolean {
  const root = spacePage.value?.$el as HTMLElement | undefined;
  const target = event.target;
  if (!root || !(target instanceof HTMLElement) || (target !== root.ownerDocument.body && !root.contains(target))) return false;
  if (preview.isOpen || root.ownerDocument.querySelector('dialog[open], [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]')) return false;
  if (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"], [contenteditable]:not([contenteditable="false"])')) return false;
  const control = target.closest('button, a[href], [role="checkbox"], [role="slider"], [role="menuitem"]');
  return allowControls || !control;
}

function focusPreviewedItem(uid: string): boolean {
  if (!selection.value?.focusItem(uid)) return false;
  detailsSidebar.value?.focus(uid);
  return true;
}

function clearFocusedItem(): void {
  selection.value?.engine?.clear();
  selection.value?.engine?.setFocused(null);
  detailsSidebar.value?.focus(null);
}

watch(function () {
  return [preview.isOpen, preview.currentUid] as const;
}, function ([isOpen, uid]) {
  if (isOpen && uid && preview.onCloseFocus === focusPreviewedItem) detailsSidebar.value?.focus(uid);
});
</script>

<template>
  <Head :title="pageTitle"/>

  <Page ref="spacePage" class="[&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-accent [&_[data-drop-active]]:ring-inset" @dragstart.prevent
        @pointerover="folderSidebar?.prefetch($event)" @pointerout="folderSidebar?.prefetch($event)">

    <!-- Folder Navigation -->
    <PageAside>
      <SidebarFolderNavigation :key="props.selectedSpace.uid" ref="folderSidebar" :space="props.selectedSpace" :collections="props.collections" :collection="props.selectedCollection" :folders="props.folders" :selected-folder="props.selectedFolder" :is-trash="props.isTrash" @new-folder="newFolderDialog?.show({collectionUid: $event, parentUid: null})">
        <template #context-menu="{ item }">
          <ContextMenuItems
              :item="item"
              :selected-uids="[]"
              :is-trash="false"
              :clipboard-processing="clipboard.processing"
              :processing-rename="renameFileDialog?.processing ?? false"
              :processing-delete-file="deleteFileAlertDialog?.processing ?? false"
              :processing-delete-files="false"
              :processing-restore="false"
              :processing-purge-file="false"
              :processing-purge-files="false"
              @close-auto-focus.prevent
              @copy="clipboard.copy($event)"
              @rename="renameFileDialog?.show($event)"
              @download-zip="downloadFiles($event)"
              @delete-file="deleteFileAlertDialog?.show($event)"/>
        </template>
      </SidebarFolderNavigation>
    </PageAside>

    <!-- Main -->
    <PageMain :key="props.selectedSpace.uid">

      <!-- Space -->
      <ContextMenu>
        <ContextMenuTrigger as-child>
          <PageSection>
            <!-- Space Header -->
            <PageSectionHeading>
              <PageSectionHeadingTitle as="div" class="gap-2">
                <Folder class="size-[1em] shrink-0"/>
                {{ pageTitle }}
              </PageSectionHeadingTitle>
              <PageSectionHeadingActions>

                <!-- Sidebar Information Trigger -->
                <SidebarInformationTrigger v-if="detailsSidebar && !detailsSidebar.isOpen && !detailsSidebar.isClosing" @toggle="detailsSidebar.toggle()"/>

                <!-- Toolbar -->
                <div class="flex w-full basis-full flex-wrap items-center gap-2">
                  <Toolbar
                      ref="toolbar"
                      :url="currentUrl"
                      class="min-w-0 flex-1"
                      :is-trash="props.isTrash"
                      :has-collection="Boolean(props.selectedCollection)"
                      :upload-folder-disabled="!uploadPanel?.canPickFolder"
                      :sort-by="props.filters.sortBy"
                      :sort-direction="props.filters.sortDirection"
                      :upload-blocked="!props.isTrash && uploadPanel?.canAdd === false"
                      :upload-disabled="!uploadPanel?.canPickFiles"
                      @new-folder="newFolderDialog?.show()"
                      @upload-files="uploadPanel?.pickFiles()"
                      @upload-folder="uploadPanel?.pickFolder()"/>
                  <Search ref="search" :url="currentUrl" :search="props.filters.search"/>
                </div>
              </PageSectionHeadingActions>
            </PageSectionHeading>


            <PageSectionContent class="space-view-content" :content-class="{'px-4': preferences.viewMode === 'grid'}"
                                :data-space-folder="props.isTrash ? undefined : props.selectedFolder?.uid"
                                :data-space-collection="!props.isTrash && !props.selectedFolder ? props.selectedCollection?.uid : undefined">
              <LoadingContent label="Searching files" :loading="search?.loading ?? false">

                <!-- Space empty state -->
                <template v-if="!items.loadedItems.length">
                  <EmptySpace v-if="!props.isTrash && !props.selectedCollection" :collections="props.collections" @new-collection="folderSidebar?.newCollection()" @open-collection="folderSidebar?.openCollection($event)"/>
                  <EmptySearch v-else-if="props.filters.search" @clear="search?.submit('')"/>
                  <EmptyTrash v-else-if="props.isTrash"/>
                  <EmptyFolder v-else-if="props.selectedFolder" :upload-disabled="!uploadPanel?.canPickFiles" @new-folder="newFolderDialog?.show()" @upload="uploadPanel?.pickFiles()"/>
                  <EmptyCollection v-else :upload-disabled="!uploadPanel?.canPickFolder" @new-folder="newFolderDialog?.show()" @upload-folder="uploadPanel?.pickFolder()"/>
                </template>

                <!-- Space view transition -->
                <Transition
                    mode="out-in"
                    enter-active-class="transition-opacity duration-160 ease-out motion-reduce:transition-none"
                    enter-from-class="opacity-0"
                    enter-to-class="opacity-100"
                    leave-active-class="pointer-events-none transition-opacity duration-120 ease-in motion-reduce:transition-none"
                    leave-from-class="opacity-100"
                    leave-to-class="opacity-0">

                  <!-- Space files -->
                  <GridView
                      v-if="items.loadedItems.length && preferences.viewMode === 'grid'"
                      ref="spaceGrid"
                      key="grid"
                      :item-size="preferences.gridSize[0]"
                      :recent-uids="recentItems.uids"
                      :focused-uid="detailsSidebar?.uid"
                      :animated-uid="thumbnail?.enabled ? thumbnail.uid : null"
                      :animated-loaded-url="thumbnail?.loadedUrl"
                      :state="virtualizer?.state ?? null"
                      @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : preview.open(() => props.items, $event.uid, focusPreviewedItem)"
                      @preview="preview.open(() => props.items, $event, focusPreviewedItem)"
                      @toggle="selection?.engine?.toggle($event)"
                      @select-range="selection?.selectRange($event)"
                      @animation-error="thumbnail?.stop()"
                      @animation-load="thumbnail?.loaded($event)"
                      @focus="detailsSidebar?.focus($event)"
                      @clear-focus="clearFocusedItem()"
                      @hover="thumbnail?.play"
                      @hover-end="thumbnail?.stop()"
                      :selected-uids="selection?.selected ?? []">
                    <template #context-menu="{ item }">
                      <ContextMenuItems
                          :processing-rename="renameFileDialog?.processing ?? false"
                          :processing-delete-file="deleteFileAlertDialog?.processing ?? false"
                          :processing-delete-files="deleteFilesAlertDialog?.processing ?? false"
                          :processing-restore="restoreFiles?.processing ?? false"
                          :processing-purge-file="purgeFileAlertDialog?.processing ?? false"
                          :processing-purge-files="purgeFilesAlertDialog?.processing ?? false"
                          @preview="preview.open(() => props.items, $event, focusPreviewedItem)"
                          @close-auto-focus.prevent
                          :item="item"
                          :selected-uids="selection?.selected ?? []"
                          :is-trash="props.isTrash"
                          :clipboard-processing="clipboard.processing"
                          @copy="clipboard.copy($event)"
                          @rename="renameFileDialog?.show($event)"
                          @download="downloadFile($event.uid, $event.format)"
                          @download-zip="downloadFiles($event)"
                          @delete-file="deleteFileAlertDialog?.show($event)"
                          @delete-files="deleteFilesAlertDialog?.show($event)"
                          @restore="restoreFiles?.handleSubmit($event)"
                          @purge-file="purgeFileAlertDialog?.show($event)"
                          @purge-files="purgeFilesAlertDialog?.show($event)"/>
                    </template>
                  </GridView>

                  <!-- Space table -->
                  <TableView
                      v-else-if="items.loadedItems.length && preferences.viewMode === 'table'"
                      ref="spaceTable"
                      key="table"
                      :size="preferences.tableControlSize"
                      :items="items.loadedItems"
                      :recent-uids="recentItems.uids"
                      :focused-uid="detailsSidebar?.uid"
                      :sort-by="props.filters.sortBy"
                      :sort-direction="props.filters.sortDirection"
                      @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : preview.open(() => props.items, $event.uid, focusPreviewedItem)"
                      @preview="preview.open(() => props.items, $event, focusPreviewedItem)"
                      @toggle="selection?.engine?.toggle($event)"
                      @select-range="selection?.selectRange($event)"
                      @toggle-all="(selection?.selected.length ?? 0) === items.loadedItems.length ? selection?.engine?.clear() : selection?.engine?.selectAll()"
                      @sort="toolbar?.apply($event)"
                      @focus="detailsSidebar?.focus($event)"
                      :selected-uids="selection?.selected ?? []">
                    <template #context-menu="{ item }">
                      <ContextMenuItems
                          :processing-rename="renameFileDialog?.processing ?? false"
                          :processing-delete-file="deleteFileAlertDialog?.processing ?? false"
                          :processing-delete-files="deleteFilesAlertDialog?.processing ?? false"
                          :processing-restore="restoreFiles?.processing ?? false"
                          :processing-purge-file="purgeFileAlertDialog?.processing ?? false"
                          :processing-purge-files="purgeFilesAlertDialog?.processing ?? false"
                          @preview="preview.open(() => props.items, $event, focusPreviewedItem)"
                          @close-auto-focus.prevent
                          :item="item"
                          :selected-uids="selection?.selected ?? []"
                          :is-trash="props.isTrash"
                          :clipboard-processing="clipboard.processing"
                          @copy="clipboard.copy($event)"
                          @rename="renameFileDialog?.show($event)"
                          @download="downloadFile($event.uid, $event.format)"
                          @download-zip="downloadFiles($event)"
                          @delete-file="deleteFileAlertDialog?.show($event)"
                          @delete-files="deleteFilesAlertDialog?.show($event)"
                          @restore="restoreFiles?.handleSubmit($event)"
                          @purge-file="purgeFileAlertDialog?.show($event)"
                          @purge-files="purgeFilesAlertDialog?.show($event)"/>
                    </template>
                  </TableView>
                </Transition>

                <Selection
                    ref="selection"
                    :element="preferences.viewMode === 'grid' ? items.gridElement?.$el ?? null : items.tableElement?.bodyElement ?? null"
                    :view-mode="preferences.viewMode"
                    :columns="virtualizer?.state?.columns ?? 1"
                    :items="items.loadedItems"
                    :virtualizer="virtualizer?.engine ?? null"/>
              </LoadingContent>
            </PageSectionContent>
          </PageSection>
        </ContextMenuTrigger>
        <ContextMenuBackground
              :folder-name="pageTitle"
              :has-collection="Boolean(props.selectedCollection)"
              :upload-folder-disabled="!uploadPanel?.canPickFolder"
              :is-trash="props.isTrash"
              :upload-disabled="!uploadPanel?.canPickFiles"
              :clipboard-count="clipboard.count"
              :clipboard-processing="clipboard.processing"
              @paste="clipboard.paste(props.selectedFolder?.uid ?? null)"
              @move="clipboard.paste(props.selectedFolder?.uid ?? null, true)"
              @new-folder="newFolderDialog?.show()"
              @upload-files="uploadPanel?.pickFiles()"
              @upload-folder="uploadPanel?.pickFolder()"/>
      </ContextMenu>

      <BottomBar
          :selected-space="props.selectedSpace"
          :selected-collection="props.selectedCollection"
          :selected-folder="props.selectedFolder"
          :folders="props.folders"
          :is-trash="props.isTrash"
          v-model:view-mode="preferences.viewMode"
          v-model:grid-size="preferences.gridSize"
          v-model:table-size="preferences.tableSize"
          :item-count="items.loadedItems.length"
          :sort-by="props.filters.sortBy"
          :sort-direction="props.filters.sortDirection"/>

      <TransitionGroup
          tag="div"
          name="floating-bars"
          class="pointer-events-none absolute bottom-topbar-height-xs inset-x-2 z-20 mb-2 flex flex-col items-center gap-2">
        <FloatingClipboardBar
            v-if="clipboard.count"
            key="clipboard"
            class="pointer-events-auto"
            :count="clipboard.count"
            :processing="clipboard.processing"
            :disabled="props.isTrash || !props.selectedCollection"
            :mac="spaceHotkeys.state.value?.platform === 'mac'"
            @paste="clipboard.paste(props.selectedFolder?.uid ?? null)"
            @move="clipboard.paste(props.selectedFolder?.uid ?? null, true)"
            @clear="clipboard.clear()" />
        <FloatingActionBar
            v-if="selection?.selected.length"
            key="selection"
            class="pointer-events-auto"
            :clipboard-processing="clipboard.processing"
            @copy="clipboard.copy(selection?.selected ?? [])"
            :item-count="items.loadedItems.length"
            :selected-count="selection?.selected.length ?? 0"
            :items="items.loadedItems"
            :selected-uids="selection?.selected ?? []"
            :processing="{
                      restore: restoreFiles?.processing ?? false,
                      purge: purgeFilesAlertDialog?.processing ?? false,
                      delete: deleteFilesAlertDialog?.processing ?? false,
                  }"
            @select-all="selection?.engine?.selectAll()"
            @clear="selection?.engine?.clear()"
            @download="downloadFiles(selection?.selected ?? [])"
            :is-trash="props.isTrash"
            @delete="deleteFilesAlertDialog?.show({uids: [...(selection?.selected ?? [])]})"
            @restore="restoreFiles?.handleSubmit(selection?.selected ?? [])"
            @purge="purgeFilesAlertDialog?.show({uids: [...(selection?.selected ?? [])]})"/>
      </TransitionGroup>
    </PageMain>

    <!-- File Information -->
    <PageAside>
      <SidebarInformation :key="props.selectedSpace.uid" ref="detailsSidebar" :items="props.items" :selected-uids="selection?.selected ?? []" :is-trash="props.isTrash"/>
    </PageAside>

    <MoveFiles :key="`MoveFiles-${props.selectedSpace.uid}`" :space-uid="props.selectedSpace.uid" :collection="props.selectedCollection" :collections="props.collections" :element="spacePage?.$el ?? null" :items="items.loadedItems" :folders="props.folders" :selected-folder="props.selectedFolder"
               :selected-uids="selection?.selected ?? []" :is-trash="props.isTrash" @open-folder="folderSidebar?.open($event, true)" @open-collection="folderSidebar?.openCollection($event, true)" />

    <DeleteFileAlertDialog :key="`DeleteFileAlertDialog-${props.selectedSpace.uid}`" ref="deleteFileAlertDialog" :folders="props.folders" :selected-folder="props.selectedFolder"/>
    <DeleteFilesAlertDialog :key="`DeleteFilesAlertDialog-${props.selectedSpace.uid}`" ref="deleteFilesAlertDialog"/>
    <PurgeFileAlertDialog :key="`PurgeFileAlertDialog-${props.selectedSpace.uid}`" ref="purgeFileAlertDialog"/>
    <PurgeFilesAlertDialog :key="`PurgeFilesAlertDialog-${props.selectedSpace.uid}`" ref="purgeFilesAlertDialog"/>
    <RenameFileDialog :key="`RenameFileDialog-${props.selectedSpace.uid}`" ref="renameFileDialog"/>
    <NewFolderDialog :key="`NewFolderDialog-${props.selectedSpace.uid}`" ref="newFolderDialog" :space-uid="props.selectedSpace.uid" :collection-uid="props.selectedCollection?.uid ?? null" :selected-folder="props.selectedFolder" :is-trash="props.isTrash"/>
    <RestoreFiles :key="`RestoreFiles-${props.selectedSpace.uid}`" ref="restoreFiles" :folders="props.folders" :collections="props.collections"/>
    <UploadPanel ref="uploadPanel" :space="props.selectedSpace" :collection="props.selectedCollection" :selected-folder="props.selectedFolder" :disabled="props.isTrash"/>
    <Thumbnail :key="`Thumbnail-${props.selectedSpace.uid}`" ref="thumbnail" :items="props.items"/>
    <Virtualizer :key="`Virtualizer-${props.selectedSpace.uid}`" ref="virtualizer" :element="items.gridElement?.$el ?? null" :items="items.loadedItems"/>
  </Page>
</template>

<style scoped>
.floating-bars-move,
.floating-bars-enter-active,
.floating-bars-leave-active {
  transition: transform 200ms ease, opacity 200ms ease;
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
