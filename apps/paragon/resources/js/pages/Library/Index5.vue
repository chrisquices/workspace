<script setup lang="ts">
import {Head, usePage} from "@inertiajs/vue3";
import {useEventListener, useTimeoutFn} from "@vueuse/core";
import {Folder} from "@lucide/vue";
import {computed, reactive, toRef, useTemplateRef, watch} from "vue";
import type {tableSizes} from "workspace-packages/ui/table";
import {useHotkeys} from "workspace-packages/ui-engines/hotkeys/vue";
import {ContextMenu, ContextMenuTrigger} from "workspace-packages/ui/context-menu";
import {useLocalPreference} from "@/lib/local-preferences";
import type {Library, LibraryFolder, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";
import {Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from "@/components/Page";
import ContextMenuItems from "@/pages/Library/newpartials/ContextMenuItems.vue";
import ContextMenuBackground from "@/pages/Library/newpartials/ContextMenuBackground.vue";
import SidebarInformation from "@/pages/Library/newpartials/SidebarInformation.vue";
import SidebarInformationTrigger from "@/pages/Library/newpartials/SidebarInformationTrigger.vue";
import DeleteFileAlertDialog from "@/pages/Library/newpartials/DeleteFileAlertDialog.vue";
import DeleteFilesAlertDialog from "@/pages/Library/newpartials/DeleteFilesAlertDialog.vue";
import {downloadFile, downloadFiles, useParagonClipboard} from "@/lib/paragon";
import RestoreFiles from "@/pages/Library/newpartials/RestoreFiles.vue";
import {usePreview} from "@/components/Preview";
import SidebarFolderNavigation from "@/pages/Library/newpartials/SidebarFolderNavigation.vue";
import UploadPanel from "@/pages/Library/newpartials/UploadPanel.vue";
import NewFolderDialog from "@/pages/Library/newpartials/NewFolderDialog.vue";
import RenameFileDialog from "@/pages/Library/newpartials/RenameFileDialog.vue";
import PurgeFileAlertDialog from "@/pages/Library/newpartials/PurgeFileAlertDialog.vue";
import PurgeFilesAlertDialog from "@/pages/Library/newpartials/PurgeFilesAlertDialog.vue";
import Search from "@/pages/Library/newpartials/Search.vue";
import Toolbar from "@/pages/Library/newpartials/Toolbar.vue";
import BottomBar from "@/pages/Library/newpartials/BottomBar.vue";
import FloatingActionBar from "@/pages/Library/newpartials/FloatingActionBar.vue";
import FloatingClipboardBar from "@/pages/Library/newpartials/FloatingClipboardBar.vue";
import EmptySearch from "@/pages/Library/newpartials/EmptySearch.vue";
import EmptyTrash from "@/pages/Library/newpartials/EmptyTrash.vue";
import EmptyFolder from "@/pages/Library/newpartials/EmptyFolder.vue";
import EmptyLibrary from "@/pages/Library/newpartials/EmptyLibrary.vue";
import Thumbnail from "@/pages/Library/newpartials/Thumbnail.vue";
import LoadingContent from "@/pages/Library/newpartials/LoadingContent.vue";
import GridView from "@/pages/Library/newpartials/GridView.vue";
import TableView from "@/pages/Library/newpartials/TableView.vue";
import Selection from "@/pages/Library/newpartials/Selection.vue";
import Virtualizer from "@/pages/Library/newpartials/Virtualizer.vue";
import MoveFiles from "@/pages/Library/newpartials/MoveFiles.vue";

const props = defineProps<{
  library: Library
  folders: LibraryFolder[]
  selectedFolder: LibraryFolder[]
  breadcrumbs: BreadcrumbItemData[]
  items?: LibraryItem[]
  search: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
  isTrash: boolean
}>();
const preferences = reactive({
  viewMode: useLocalPreference("library.view-mode"),
  gridSize: useLocalPreference("library.grid-size"),
  tableSize: useLocalPreference("library.table-size"),

  tableControlSize: computed(function (): keyof typeof tableSizes {
    const sizes = ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const;

    return sizes[preferences.tableSize[0]] ?? "default";
  }),
});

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
watch(function () { return props.library.uid; }, function () {
  recentItems.uids.clear();
  recentItems.timeout.stop();
});
// endregion

const virtualizer = useTemplateRef<InstanceType<typeof Virtualizer>>("virtualizer");
const libraryPage = useTemplateRef<InstanceType<typeof Page>>("libraryPage");
const selection = useTemplateRef<InstanceType<typeof Selection>>("selection");
const search = useTemplateRef<InstanceType<typeof Search>>("search");
const toolbar = useTemplateRef<InstanceType<typeof Toolbar>>("toolbar");
const thumbnail = useTemplateRef<InstanceType<typeof Thumbnail>>("thumbnail");
const folderSidebar = useTemplateRef<InstanceType<typeof SidebarFolderNavigation>>("folderSidebar");
const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");
// region --- Preview --------------------------------------------------------------------------------------------------
const preview = usePreview();

watch(function () { return props.library.uid; }, function () {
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

const libraryHotkeys = useHotkeys({
  config: function () {
    return {input: {target: libraryPage.value?.$el?.ownerDocument ?? null}};
  },
  bindings: [{
    id: "focus-library-search",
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
      if (!libraryShortcutAllowed(event) || props.isTrash || !props.selectedFolder.length) return;
      event.preventDefault();
      folderSidebar.value?.open(props.selectedFolder.at(-2)?.uid ?? "/");
    },
  }, {
    id: "open-focused-item",
    keys: ["meta+arrowdown", "ctrl+arrowdown", "ctrl+meta+arrowdown"],
    allowInControls: true,
    preventDefault: false,
    handler: function ({event}) {
      if (!libraryShortcutAllowed(event)) return;
      const item = items.loadedItems.find(function (candidate) { return candidate.uid === detailsSidebar.value?.uid; });
      if (!item) {
        const first = items.loadedItems[0];
        if (first && focusPreviewedItem(first.uid)) event.preventDefault();
        return;
      }
      if (item.type === "folder" && props.isTrash) return;
      event.preventDefault();
      if (item.type === "folder") folderSidebar.value?.open(item.uid);
      else preview.open(() => props.items ?? [], item.uid, focusPreviewedItem);
    },
  }, {
    id: "move-items-to-trash",
    keys: ["meta+backspace", "meta+delete"],
    allowInControls: true,
    preventDefault: false,
    handler: function ({event}) {
      if (!libraryShortcutAllowed(event) || props.isTrash) return;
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
  return libraryPage.value?.$el?.ownerDocument as Document | undefined;
}, "keydown", function (event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.shiftKey || !libraryShortcutAllowed(event, true) || props.isTrash) return;
  const mac = libraryHotkeys.state.value?.platform === "mac";
  if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;

  if (event.code === "KeyC" && !event.altKey) {
    if (libraryPage.value?.$el?.ownerDocument.getSelection()?.toString()) return;
    let uids = selection.value?.selected ?? [];
    if (!uids.length && detailsSidebar.value?.uid) uids = [detailsSidebar.value.uid];
    if (!uids.length || clipboard.processing) return;
    event.preventDefault();
    clipboard.copy(uids);
  } else if (event.code === "KeyV" && clipboard.count) {
    event.preventDefault();
    clipboard.paste(props.selectedFolder.at(-1)?.uid ?? null, event.altKey);
  }
});
// endregion

function libraryShortcutAllowed(event: KeyboardEvent, allowControls: boolean = false): boolean {
  const root = libraryPage.value?.$el as HTMLElement | undefined;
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
  <Head :title="props.isTrash ? `${props.library.name} — Trash` : props.library.name"/>

  <Page ref="libraryPage" class="[&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-accent [&_[data-drop-active]]:ring-inset" @dragstart.prevent
        @pointerover="folderSidebar?.prefetch($event)" @pointerout="folderSidebar?.prefetch($event)">

    <!-- Folder Navigation -->
    <PageAside>
      <SidebarFolderNavigation :key="props.library.uid" ref="folderSidebar" :library="props.library" :folders="props.folders" :selected-folder="props.selectedFolder">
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
    <PageMain :key="props.library.uid">

      <!-- Library -->
      <ContextMenu>
        <ContextMenuTrigger as-child>
          <PageSection>
            <!-- Library Header -->
            <PageSectionHeading>
              <PageSectionHeadingTitle as="div" class="gap-2">
                <Folder class="size-[1em] shrink-0"/>
                {{ props.breadcrumbs.at(-1)?.title }}
              </PageSectionHeadingTitle>
              <PageSectionHeadingActions>

                <!-- Sidebar Information Trigger -->
                <SidebarInformationTrigger v-if="detailsSidebar && !detailsSidebar.isOpen && !detailsSidebar.isClosing" @toggle="detailsSidebar.toggle()"/>

                <!-- Toolbar -->
                <div class="flex w-full basis-full flex-wrap items-center gap-2">
                  <Toolbar
                      ref="toolbar"
                      :library-uid="props.library.uid"
                      class="min-w-0 flex-1"
                      :selected-folder="props.selectedFolder"
                      :sort-by="props.sortBy"
                      :sort-direction="props.sortDirection"
                      :upload-blocked="!props.isTrash && uploadPanel?.canAdd === false"
                      :upload-disabled="!uploadPanel?.canPickFiles"
                      @new-folder="newFolderDialog?.show()"
                      @upload-files="uploadPanel?.pickFiles()"
                      @upload-folder="uploadPanel?.pickFolder()"/>
                  <Search ref="search" :library-uid="props.library.uid" :search="props.search" :is-trash="props.isTrash"/>
                </div>
              </PageSectionHeadingActions>
            </PageSectionHeading>


            <PageSectionContent class="library-view-content" :content-class="{'px-4': preferences.viewMode === 'grid'}"
                                :data-library-folder="props.isTrash ? undefined : props.selectedFolder.at(-1)?.uid ?? '/'">
              <LoadingContent :label="items.isLoading ? 'Loading files' : 'Searching files'" :loading="items.isLoading || (search?.loading ?? false)">

                <!-- Library empty state -->
                <template v-if="!items.loadedItems.length">
                  <EmptySearch v-if="props.search" @clear="search?.submit('')"/>
                  <EmptyTrash v-else-if="props.isTrash"/>
                  <EmptyFolder v-else-if="props.selectedFolder.length" :upload-disabled="!uploadPanel?.canPickFiles" @new-folder="newFolderDialog?.show()" @upload="uploadPanel?.pickFiles()"/>
                  <EmptyLibrary v-else :upload-disabled="!uploadPanel?.canPickFiles" @new-folder="newFolderDialog?.show()" @upload="uploadPanel?.pickFiles()"/>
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
                      :item-size="preferences.gridSize[0]"
                      :recent-uids="recentItems.uids"
                      :focused-uid="detailsSidebar?.uid"
                      :animated-uid="thumbnail?.enabled ? thumbnail.uid : null"
                      :animated-loaded-url="thumbnail?.loadedUrl"
                      :state="virtualizer?.state ?? null"
                      @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : preview.open(() => props.items ?? [], $event.uid, focusPreviewedItem)"
                      @preview="preview.open(() => props.items ?? [], $event, focusPreviewedItem)"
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
                          @preview="preview.open(() => props.items ?? [], $event, focusPreviewedItem)"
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

                  <!-- Library table -->
                  <TableView
                      v-else-if="items.loadedItems.length && preferences.viewMode === 'table'"
                      ref="libraryTable"
                      key="table"
                      :size="preferences.tableControlSize"
                      :items="items.loadedItems"
                      :recent-uids="recentItems.uids"
                      :focused-uid="detailsSidebar?.uid"
                      :sort-by="props.sortBy"
                      :sort-direction="props.sortDirection"
                      @open="$event.type === 'folder' ? !props.isTrash && folderSidebar?.open($event.uid) : preview.open(() => props.items ?? [], $event.uid, focusPreviewedItem)"
                      @preview="preview.open(() => props.items ?? [], $event, focusPreviewedItem)"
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
                          @preview="preview.open(() => props.items ?? [], $event, focusPreviewedItem)"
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
              :folder-name="props.breadcrumbs.at(-1)?.title ?? 'Library'"
              :is-trash="props.isTrash"
              :upload-disabled="!uploadPanel?.canPickFiles"
              :clipboard-count="clipboard.count"
              :clipboard-processing="clipboard.processing"
              @paste="clipboard.paste(props.selectedFolder.at(-1)?.uid ?? null)"
              @move="clipboard.paste(props.selectedFolder.at(-1)?.uid ?? null, true)"
              @new-folder="newFolderDialog?.show()"
              @upload-files="uploadPanel?.pickFiles()"
              @upload-folder="uploadPanel?.pickFolder()"/>
      </ContextMenu>

      <BottomBar
          :breadcrumbs="props.breadcrumbs"
          v-model:view-mode="preferences.viewMode"
          v-model:grid-size="preferences.gridSize"
          v-model:table-size="preferences.tableSize"
          :item-count="items.loadedItems.length"
          :sort-by="props.sortBy"
          :sort-direction="props.sortDirection"/>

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
            :disabled="props.isTrash"
            :mac="libraryHotkeys.state.value?.platform === 'mac'"
            @paste="clipboard.paste(props.selectedFolder.at(-1)?.uid ?? null)"
            @move="clipboard.paste(props.selectedFolder.at(-1)?.uid ?? null, true)"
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
      <SidebarInformation :key="props.library.uid" ref="detailsSidebar" :items="props.items" :selected-uids="selection?.selected ?? []" :is-trash="props.isTrash"/>
    </PageAside>

    <MoveFiles :key="`MoveFiles-${props.library.uid}`" :library-uid="props.library.uid" :element="libraryPage?.$el ?? null" :items="items.loadedItems" :folders="props.folders" :selected-folder="props.selectedFolder"
               :selected-uids="selection?.selected ?? []" :is-trash="props.isTrash" @open-folder="folderSidebar?.open($event, true)" />

    <DeleteFileAlertDialog :key="`DeleteFileAlertDialog-${props.library.uid}`" ref="deleteFileAlertDialog" :selected-folder="props.selectedFolder"/>
    <DeleteFilesAlertDialog :key="`DeleteFilesAlertDialog-${props.library.uid}`" ref="deleteFilesAlertDialog"/>
    <PurgeFileAlertDialog :key="`PurgeFileAlertDialog-${props.library.uid}`" ref="purgeFileAlertDialog"/>
    <PurgeFilesAlertDialog :key="`PurgeFilesAlertDialog-${props.library.uid}`" ref="purgeFilesAlertDialog"/>
    <RenameFileDialog :key="`RenameFileDialog-${props.library.uid}`" ref="renameFileDialog"/>
    <NewFolderDialog :key="`NewFolderDialog-${props.library.uid}`" ref="newFolderDialog" :library-uid="props.library.uid" :selected-folder="props.selectedFolder"/>
    <RestoreFiles :key="`RestoreFiles-${props.library.uid}`" ref="restoreFiles"/>
    <UploadPanel ref="uploadPanel" :library="props.library" :selected-folder="props.selectedFolder" :disabled="props.isTrash"/>
    <Thumbnail :key="`Thumbnail-${props.library.uid}`" ref="thumbnail" :items="props.items"/>
    <Virtualizer :key="`Virtualizer-${props.library.uid}`" ref="virtualizer" :element="items.gridElement?.$el ?? null" :items="items.loadedItems"/>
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
