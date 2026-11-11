<script setup lang="ts">
import {router, usePage, usePoll, Link, Head} from "@inertiajs/vue3";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ArrowUpDown,
  Folder,
  Grid2X2,
  House,
  Maximize2,
  List,
  Info,
  RotateCcw,
  Search,
  Square,
  SquareCheck,
  Trash2,
  X,
  Plus,
  Files,
  ChevronDown,
  Filter,
  Minus,
  Image,
  Music,
  Video,
  Download,
  FolderInput,
  FolderPlus,
  FileUp,
  FolderUp,
  LibraryBig,
  Pencil,
  Scan,
  Upload
} from "@lucide/vue";
import {computed, reactive, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, markRaw} from "vue";
import {toast} from "vue-sonner";
import {useEventListener, useTimeoutFn, useMediaQuery} from "@vueuse/core";
import {toastFirstValidationError, useInertiaHelperForm} from "workspace-packages/inertia-helper";
import {createSelection} from "workspace-packages/ui-engines/selection";
import {sort} from "workspace-packages/utilities/sort";
import {createDroppable} from "workspace-packages/ui-engines/droppable";
import type {DroppableState} from "workspace-packages/ui-engines/droppable";
import type {SelectionRect} from "workspace-packages/ui-engines/selection";
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from "workspace-packages/ui/alert-dialog";
import {Badge} from "workspace-packages/ui/badge";
import {Button} from "workspace-packages/ui/button";
import {ButtonGroup} from "workspace-packages/ui/button-group";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuLabelContainer,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from "workspace-packages/ui/context-menu";
import {Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle} from "workspace-packages/ui/dialog";
import {DotLoader} from "workspace-packages/ui/dot-loader";
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuGroup} from "workspace-packages/ui/dropdown-menu";
import {Field, FieldContent, FieldError, FieldGroup, FieldLabel} from "workspace-packages/ui/field";
import {Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from "workspace-packages/ui/page";
import {InputGroup, InputGroupAddon, InputGroupInput} from "workspace-packages/ui/input-group";
import {Slider} from "workspace-packages/ui/slider";
import {Tooltip, TooltipContent, TooltipTrigger} from "workspace-packages/ui/tooltip";
import {Input} from "workspace-packages/ui/input";
import {Sidebar, SidebarContent, SidebarFooter, SidebarHeader} from "workspace-packages/ui/sidebar";
import {Tree} from "workspace-packages/ui/tree";
import {Editable, EditableArea, EditableInput, EditablePreview} from "workspace-packages/ui/editable";
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, EmptyContent} from "workspace-packages/ui/empty";
import {FileMetadata} from "workspace-packages/ui/file-metadata";
import {TruncateMiddle} from "workspace-packages/ui/truncate-middle";
import {createVirtualizer} from "workspace-packages/ui-engines/virtualize";
import type {VirtualizerEngine, VirtualizerState} from "workspace-packages/ui-engines/virtualize";
import {Checkbox} from "workspace-packages/ui/checkbox";
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay} from "workspace-packages/ui/grid";
import {Avatar, AvatarFallback, AvatarImage} from "workspace-packages/ui/avatar";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "workspace-packages/ui/table";
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from "workspace-packages/ui/breadcrumb";
import FileName from "@/components/FileName.vue";
import FileController, {store} from "@/actions/App/Http/Controllers/FileController";
import {index as libraryIndex, trash as libraryTrash} from "@/actions/App/Http/Controllers/LibraryController";
import {usePreview, MediaPreview} from "@/components/Preview";
import {mediaIcons} from "@/lib/media";
import {splitRenameFileName} from "@/lib/file-name";
import {useLocalPreference} from "@/lib/local-preferences";
import type {LibraryFolder, LibraryFolderNode, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";
import UploadController from "@/actions/App/Http/Controllers/UploadController";
import {Dropzone, DropzoneOverlay, DropzoneProvider} from "@/components/Dropzone";
import {UploadPanel} from "@/components/Upload";
import type {UploadFile} from "@/components/Upload";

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

// region --- State ----------------------------------------------------------------------------------------------------
const state = reactive({
  isPageLoading: false,
  isUploading: false,
  isFolderNavigationLoading: false,
  isItemsLoading: false,
});

// endregion

// region --- Preferences ----------------------------------------------------------------------------------------------
const editViewMode = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: true,
  },
  form: {
    viewMode: null,

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
    },
  },
});
const editGridSize = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: true,
  },
  form: {
    gridSize: null,

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
    },
  },
});
const editTableSize = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: true,
  },
  form: {
    tableSize: null,

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
    },
  },
});
// endregion

// region --- Folder Navigation ----------------------------------------------------------------------------------------
const folderNavigation = reactive({
  nodes: computed(function (): LibraryFolderNode[] {
    return props.folders.map(function buildNode(folder: LibraryFolder): LibraryFolderNode {
      return {
        id: folder.uid,
        label: folder.name,
        icon: folder.uid === "/" ? House : Folder,
        children: folder.children.map(buildNode),
      };
    });
  }),
  expandedNodeUids: null,

  open(uid: string): void {
  },
});

// endregion

// region --- Items ----------------------------------------------------------------------------------------------------
const items = reactive({
  sortBy: null,
  sortDirection: null,
  grid: {
    element: null as HTMLElement | null,
  },
  virtualizer: {
    engine: shallowRef<VirtualizerEngine | null>(null),
    element: null as HTMLElement | null,
    state: shallowRef<VirtualizerState | null>(null),

    onMounted() {
    },

    unmount() {
      items.virtualizer?.engine?.destroy();

      // items.virtualizer?.state? = null;
      // items.virtualizer?.element? = null;
    },

    sync() {
    },
  },
  animatedThumbnail: {
    selectedThumbnail: null,
    isPlaying: false,

    play() {
    },

    stop() {
    },
  },
});

// endregion


// region --- New Folder -----------------------------------------------------------------------------------------------
const newFolderDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: true,
  },
  form: {
    name: "",
    parentUid: null as string | null,

    handleSubmit(): void {
      if (this.processing) return;

      this.name = this.name.trim();

      this.submit();
    },

    submit(): void {
      this.post(store.url(), {
        invalidateCacheTags: ["library"],

        onSuccess: function () {
          newFolderDialog.hide();
        },
      });
    },
  },
});
// endregion

// region --- Rename File ----------------------------------------------------------------------------------------------
const renameFileDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: true,
  },
  form: {
    uid: "",
    name: "",

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
      this.patch(FileController.update(this.uid).url, {
        invalidateCacheTags: ["library"],
        preserveScroll: true,
        preserveState: true,

        onSuccess: function () {
          renameFileDialog.hide();
        },

        onError: function (errors) {
          toastFirstValidationError(errors);
        },
      });
    },
  },
});
// endregion

// region --- Restore Files --------------------------------------------------------------------------------------------
const restoreFiles = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: false,
  },
  form: {
    uids: [] as string[],

    handleSubmit(uids: string[]): void {
      if (this.processing) return;
      if (!uids.length) return;

      this.uids = [...uids];

      this.submit();
    },

    submit(): void {
      this.patch(FileController.restoreMultiple().url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveScroll: true,

        onError: function (errors) {
          toastFirstValidationError(errors);
        },
      });
    },
  },
});
// endregion

// region --- Delete File Dialog ---------------------------------------------------------------------------------------
const deleteFileAlertDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: false,
  },
  form: {
    uid: "",
    name: "",

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
      this.delete(FileController.deleteMethod(this.uid).url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveScroll: true,
        preserveState: true,

        onSuccess: function () {
          deleteFileAlertDialog.hide();
        },

        onError: function (errors) {
          toastFirstValidationError(errors);
        },
      });
    },
  },
});
// endregion

// region --- Delete Files Dialog --------------------------------------------------------------------------------------
const deleteFilesAlertDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: false,
  },
  form: {
    uids: [] as string[],

    handleSubmit(): void {
      if (this.processing) return;
      if (!this.uids.length) return;

      this.submit();
    },

    submit(): void {
      this.delete(FileController.deleteMultiple().url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveScroll: true,
        preserveState: true,

        onSuccess: function () {
          deleteFilesAlertDialog.hide();
        },

        onError: function (errors) {
          toastFirstValidationError(errors);
        },
      });
    },
  },
});
// endregion

// region --- Purge File Alert Dialog ----------------------------------------------------------------------------------
const purgeFileAlertDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: false,
  },
  form: {
    uid: "",
    name: "",

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
      this.delete(FileController.purge(this.uid).url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveScroll: true,
        preserveState: true,

        onSuccess: function () {
          purgeFileAlertDialog.hide();
        },

        onError: function (errors) {
          toastFirstValidationError(errors);
        },
      });
    },
  },
});
// endregion

// region --- Purge Files Alert Dialog ---------------------------------------------------------------------------------
const purgeFilesAlertDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: false,
  },
  form: {
    uids: [] as string[],

    handleSubmit(): void {
      if (this.processing) return;
      if (!this.uids.length) return;

      this.submit();
    },

    submit(): void {
      this.delete(FileController.purgeMultiple().url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveScroll: true,
        preserveState: true,

        onSuccess: function () {
          purgeFilesAlertDialog.hide();
        },

        onError: function (errors) {
          toastFirstValidationError(errors);
        },
      });
    },
  },
});
// endregion

</script>

<template>
  <!--  <div ref="libraryRoot" class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-primary [&_[data-drop-active]]:ring-inset" @pointerdown.capture="resetDragClick"-->
  <!--       @click.capture="preventDragClick" @dragstart.prevent @pointerover="scheduleFolderPrefetch" @pointerout="cancelFolderPrefetch">-->

  <!--    <Head :title="props.isTrash ? 'Trash' : 'Library'"/>-->

  <!--    &lt;!&ndash; Dragged files &ndash;&gt;-->
  <!--    <Transition enter-active-class="transition-[opacity,scale] duration-400 ease-out" enter-from-class="opacity-0 scale-90" enter-to-class="opacity-100 scale-100"-->
  <!--                leave-active-class="transition-[opacity,scale] duration-100 ease-in motion-reduce:transition-none" leave-from-class="opacity-100 scale-100" leave-to-class="opacity-0 scale-95">-->
  <!--      <div v-if="fileDragState?.dragging && dragPreviewState?.point" class="pointer-events-none fixed z-50 w-28 translate-x-5 translate-y-5" :style="{left: `${dragPreviewState.point.x}px`, top: `${dragPreviewState.point.y}px`}">-->
  <!--        <div class="relative size-28">-->
  <!--          <div v-for="(item, index) in draggedPreviews" :key="item.uid" :class="[-->
  <!--            'absolute inset-0 overflow-hidden rounded-xl border border-border bg-surface-muted shadow-xl',-->
  <!--            {'ring-2 ring-primary': index === 0 && dragPreviewState.canDropHere},-->
  <!--            ]" :style="{zIndex: 3 - index, transform: `translate(${index * 7}px, ${index * -6}px) rotate(${index * 6}deg)`}">-->
  <!--            <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" class="size-full object-cover" draggable="false"/>-->
  <!--            <div v-else class="flex size-full items-center justify-center text-foreground-muted">-->
  <!--              <component :is="mediaIcons[item.type]" class="size-10"/>-->
  <!--            </div>-->
  <!--            <div v-if="index === 0" class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-2 pt-6 pb-2 text-white">-->
  <!--              <span class="block truncate text-xs font-medium">{{ item.name }}</span>-->
  <!--            </div>-->
  <!--          </div>-->

  <!--          &lt;!&ndash; Dragged file count &ndash;&gt;-->
  <!--          <Badge v-if="(dragPreviewState.payload?.length ?? 0) > 1" size="sm" class="absolute -top-2 -left-2 z-10 shadow-md">-->
  <!--            {{ dragPreviewState.payload?.length }}-->
  <!--          </Badge>-->
  <!--        </div>-->

  <!--        &lt;!&ndash; Move here &ndash;&gt;-->
  <!--        <Badge v-if="dragPreviewState.canDropHere" size="sm" class="mt-2 shadow-md">-->
  <!--          Move here-->
  <!--        </Badge>-->
  <!--      </div>-->
  <!--    </Transition>-->

  <!--    &lt;!&ndash; Library sidebar &ndash;&gt;-->
  <!--    <Sidebar collapsible="none" size="default" class="shrink-0 border-r border-border">-->
  <!--      <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">-->
  <!--        <h1 class="font-semibold tracking-wide">Library</h1>-->

  <!--        &lt;!&ndash; Library actions &ndash;&gt;-->
  <!--        <DropdownMenu>-->
  <!--          <DropdownMenuTrigger as-child :disabled="props.isTrash">-->

  <!--            &lt;!&ndash; New &ndash;&gt;-->
  <!--            <Button type="button" variant="ghost" size="icon" :disabled="props.isTrash">-->
  <!--              <Plus/>-->
  <!--            </Button>-->
  <!--          </DropdownMenuTrigger>-->

  <!--          <DropdownMenuContent align="end">-->

  <!--            &lt;!&ndash; New Folder &ndash;&gt;-->
  <!--            <DropdownMenuItem @select="openNewFolder()">-->
  <!--              <FolderPlus/>-->
  <!--              New Folder-->
  <!--            </DropdownMenuItem>-->

  <!--            &lt;!&ndash; Upload File &ndash;&gt;-->
  <!--            <DropdownMenuItem @select="openFilePicker()">-->
  <!--              <FileUp/>-->
  <!--              Upload File-->
  <!--            </DropdownMenuItem>-->

  <!--            &lt;!&ndash; Upload Folder &ndash;&gt;-->
  <!--            <DropdownMenuItem @select="openFolderPicker()">-->
  <!--              <FolderUp/>-->
  <!--              Upload Folder-->
  <!--            </DropdownMenuItem>-->
  <!--          </DropdownMenuContent>-->
  <!--        </DropdownMenu>-->
  <!--      </SidebarHeader>-->

  <!--      &lt;!&ndash; Library content &ndash;&gt;-->
  <!--      <SidebarContent data-library-folder-tree>-->

  <!--        &lt;!&ndash; Library folders &ndash;&gt;-->
  <!--        <Tree v-model:expanded-ids="sidebarExpandedFolderUids" :data="folderNodes" :selected-id="props.isTrash ? undefined : props.currentFolder ?? '/'" @activate="openFolder($event.id)">-->
  <!--        </Tree>-->
  <!--      </SidebarContent>-->

  <!--      &lt;!&ndash; Trash navigation &ndash;&gt;-->
  <!--      <SidebarFooter>-->

  <!--        &lt;!&ndash; Open Trash &ndash;&gt;-->
  <!--        <Button as-child type="button" size="default" :variant="props.isTrash ? 'secondary' : 'ghost'" class="w-full justify-start">-->
  <!--          <Link :href="libraryTrash({query: {sortBy: props.sortBy, sortDirection: props.sortDirection}})" view-transition prefetch cache-tags="library">-->
  <!--            <Trash2/>-->
  <!--            Trash-->
  <!--          </Link>-->
  <!--        </Button>-->
  <!--      </SidebarFooter>-->
  <!--    </Sidebar>-->

  <!--    &lt;!&ndash; Library Dropzone &ndash;&gt;-->
  <!--    <DropzoneProvider v-if="!props.isTrash" ref="dropzone"-->
  <!--                      @files-added="(files, folderPaths) => upload.addFiles(files, folderPaths)" @error="error => toast.error(error.message)">-->
  <!--      <DropzoneOverlay>-->
  <!--        <Dropzone/>-->
  <!--      </DropzoneOverlay>-->
  <!--    </DropzoneProvider>-->

  <!--    &lt;!&ndash; Upload Panel &ndash;&gt;-->
  <!--    <UploadPanel v-if="upload.files.length" :files="upload.files" @cancel="upload.cancel($event)" @retry="upload.retry($event)"/>-->

  <!--    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col">-->

  <!--      &lt;!&ndash; Library browser &ndash;&gt;-->
  <!--      <Page class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">-->

  <!--        &lt;!&ndash; Library &ndash;&gt;-->
  <!--        <PageSection class="min-h-0 flex-1 gap-0 mb-0 overflow-hidden sm:gap-0 sm:mb-0">-->
  <!--          <PageSectionHeading class="relative shrink-0 px-4 py-4 pb-4 sm:flex-wrap h-auto!">-->
  <!--            <PageSectionHeadingTitle as="div" class="h-auto min-w-0">{{ props.breadcrumbs.at(-1)?.title }}</PageSectionHeadingTitle>-->
  <!--            <PageSectionHeadingActions class="contents">-->

  <!--              <div class="flex items-center gap-4">-->

  <!--                &lt;!&ndash; Search files &ndash;&gt;-->
  <!--                <InputGroup class="w-64">-->
  <!--                  <InputGroupAddon align="inline-start">-->
  <!--                    <Search/>-->
  <!--                  </InputGroupAddon>-->

  <!--                  <InputGroupInput id="library-search" v-model="searchFilesForm.search" type="search" maxlength="255" placeholder="Search files..."/>-->
  <!--                </InputGroup>-->

  <!--                &lt;!&ndash; Details &ndash;&gt;-->
  <!--                <Tooltip>-->
  <!--                  <TooltipTrigger as-child>-->

  <!--                    &lt;!&ndash; Details &ndash;&gt;-->
  <!--                    <Button type="button" variant="secondary" size="icon-xs" @click="toggleDetailsSidebar()">-->
  <!--                      <Info/>-->
  <!--                    </Button>-->
  <!--                  </TooltipTrigger>-->

  <!--                  <TooltipContent>Details</TooltipContent>-->
  <!--                </Tooltip>-->

  <!--              </div>-->

  <!--              &lt;!&ndash; Library sorting &ndash;&gt;-->
  <!--              <div class="flex w-full basis-full items-center justify-start gap-4">-->

  <!--                &lt;!&ndash; File type filter &ndash;&gt;-->
  <!--                <DropdownMenu>-->
  <!--                  <DropdownMenuTrigger as-child>-->

  <!--                    &lt;!&ndash; File types &ndash;&gt;-->
  <!--                    <Button type="button" variant="secondary" size="xs">-->
  <!--                      <Filter/>-->
  <!--                      {{ selectedFileTypes === null ? 'All file types' : 'File types' }}-->
  <!--                      <ChevronDown/>-->
  <!--                    </Button>-->
  <!--                  </DropdownMenuTrigger>-->

  <!--                  <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">-->

  <!--                    &lt;!&ndash; All file types &ndash;&gt;-->
  <!--                    <DropdownMenuCheckboxItem :model-value="selectedFileTypes === null ? true : 'indeterminate'" @select.prevent @update:model-value="setAllFileTypes">-->
  <!--                      <template v-if="selectedFileTypes?.length" #indicator-icon><Minus/></template>-->
  <!--                      All file types-->
  <!--                    </DropdownMenuCheckboxItem>-->

  <!--                    &lt;!&ndash; Folders &ndash;&gt;-->
  <!--                    <DropdownMenuCheckboxItem :model-value="checkedFileTypeKeys.has('folder')" @select.prevent @update:model-value="setFileTypeChecked(['folder'], $event)">Folders</DropdownMenuCheckboxItem>-->

  <!--                    &lt;!&ndash; Format groups &ndash;&gt;-->
  <!--                    <DropdownMenuGroup v-for="group in fileTypeGroups" :key="group.type">-->

  <!--                      &lt;!&ndash; Format category &ndash;&gt;-->
  <!--                      <DropdownMenuCheckboxItem :model-value="fileTypeGroupState(group.formats.map(format => format.key))" @select.prevent @update:model-value="setFileTypeChecked(group.formats.map(format => format.key), $event)">-->
  <!--                        <template v-if="fileTypeGroupState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon><Minus/></template>-->
  <!--                        {{ group.label }}-->
  <!--                      </DropdownMenuCheckboxItem>-->

  <!--                      &lt;!&ndash; File format &ndash;&gt;-->
  <!--                      <DropdownMenuCheckboxItem v-for="format in group.formats" :key="format.key" :model-value="checkedFileTypeKeys.has(format.key)" class="ml-4" @select.prevent @update:model-value="setFileTypeChecked([format.key], $event)">{{ format.label }}</DropdownMenuCheckboxItem>-->
  <!--                    </DropdownMenuGroup>-->
  <!--                  </DropdownMenuContent>-->
  <!--                </DropdownMenu>-->

  <!--                &lt;!&ndash; Sort &ndash;&gt;-->
  <!--                <Tooltip>-->
  <!--                  <TooltipTrigger as-child>-->
  <!--                    <span class="inline-flex">-->

  <!--                      &lt;!&ndash; Sort &ndash;&gt;-->
  <!--                      <DropdownMenu>-->
  <!--                        <DropdownMenuTrigger as-child>-->

  <!--                          &lt;!&ndash; Sort &ndash;&gt;-->
  <!--                          <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer">-->
  <!--                            <ArrowUpDown/>-->
  <!--                            Sort by {{ {name: 'Name', type: 'Type', size: 'Size', created_at: 'Created'}[props.sortBy] }}-->
  <!--                          </Button>-->
  <!--                        </DropdownMenuTrigger>-->

  <!--                        <DropdownMenuContent align="start" class="w-48">-->

  <!--                          &lt;!&ndash; Label &ndash;&gt;-->
  <!--                            <DropdownMenuLabel>-->
  <!--                            Sort by-->
  <!--                          </DropdownMenuLabel>-->

  <!--                          &lt;!&ndash; Sort field &ndash;&gt;-->
  <!--                          <DropdownMenuRadioGroup :model-value="props.sortBy" @update:model-value="setSortBy">-->
  <!--                              <DropdownMenuRadioItem value="name" @select.prevent>Name</DropdownMenuRadioItem>-->
  <!--                              <DropdownMenuRadioItem value="type" @select.prevent>Type</DropdownMenuRadioItem>-->
  <!--                              <DropdownMenuRadioItem value="size" @select.prevent>Size</DropdownMenuRadioItem>-->
  <!--                              <DropdownMenuRadioItem value="created_at" @select.prevent>Created</DropdownMenuRadioItem>-->
  <!--                          </DropdownMenuRadioGroup>-->

  <!--                        </DropdownMenuContent>-->
  <!--                      </DropdownMenu>-->
  <!--                    </span>-->
  <!--                  </TooltipTrigger>-->

  <!--                  <TooltipContent>Sort</TooltipContent>-->
  <!--                </Tooltip>-->

  <!--                &lt;!&ndash; Direction &ndash;&gt;-->
  <!--                <Tooltip>-->
  <!--                  <TooltipTrigger as-child>-->

  <!--                    &lt;!&ndash; Sort direction &ndash;&gt;-->
  <!--                    <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" @click="setSortDirection(props.sortDirection === 'asc' ? 'desc' : 'asc')">-->
  <!--                      <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>-->
  <!--                      <ArrowUpAZ v-else/>-->
  <!--                      {{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}-->
  <!--                    </Button>-->
  <!--                  </TooltipTrigger>-->

  <!--                  <TooltipContent>Direction</TooltipContent>-->
  <!--                </Tooltip>-->

  <!--                &lt;!&ndash; View mode &ndash;&gt;-->
  <!--                <Tooltip>-->
  <!--                  <TooltipTrigger as-child>-->

  <!--                    &lt;!&ndash; View mode &ndash;&gt;-->
  <!--                    <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" @click="setLibraryView(libraryView === 'grid' ? 'table' : 'grid')">-->
  <!--                      <Grid2X2 v-if="libraryView === 'grid'"/>-->
  <!--                      <List v-else/>-->
  <!--                      {{ libraryView === 'grid' ? 'Grid' : 'Table' }}-->
  <!--                    </Button>-->
  <!--                  </TooltipTrigger>-->

  <!--                  <TooltipContent>View mode</TooltipContent>-->
  <!--                </Tooltip>-->
  <!--              </div>-->
  <!--            </PageSectionHeadingActions>-->
  <!--          </PageSectionHeading>-->

  <!--          <PageSectionContent class="library-view-content flex-1 gap-0 overflow-hidden" :content-class="['pt-[2px] pb-2', {'px-4': viewPaddingMode === 'grid'}]">-->

  <!--            &lt;!&ndash; Library area actions &ndash;&gt;-->
  <!--            <ContextMenu v-model:open="contextMenuOpen">-->
  <!--              <ContextMenuTrigger as-child>-->
  <!--                <div class="relative flex flex-1 flex-col" @contextmenu.capture="showContextMenu(null)">-->

  <!--                  &lt;!&ndash; Library loading &ndash;&gt;-->
  <!--                  <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"-->
  <!--                              leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">-->
  <!--                    <div v-if="libraryLoading" class="pointer-events-none absolute inset-0 z-10 overflow-hidden">-->

  <!--                      &lt;!&ndash; Dot loader &ndash;&gt;-->
  <!--                      <DotLoader :label="folderLoading ? 'Loading files' : 'Searching files'" view-box="0 0 780 780" preserveAspectRatio="xMidYMid slice" start-at-edge/>-->
  <!--                    </div>-->
  <!--                  </Transition>-->

  <!--                  <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"-->
  <!--                              leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">-->
  <!--                    <div v-show="!libraryLoading" :inert="libraryLoading" class="flex min-w-0 flex-1 flex-col">-->

  <!--                      &lt;!&ndash; The Library is empty &ndash;&gt;-->
  <!--                      <Empty v-if="!items.length && !props.search && !props.items?.length">-->
  <!--                        <EmptyHeader>-->
  <!--                          <EmptyMedia>-->
  <!--                            <Trash2 v-if="props.isTrash" class="size-10"/>-->
  <!--                            <Image v-else class="size-10"/>-->
  <!--                          </EmptyMedia>-->
  <!--                          <EmptyTitle>{{ props.isTrash ? 'Trash is empty' : props.currentFolder ? 'The folder is empty' : 'The library is empty' }}</EmptyTitle>-->
  <!--                          <EmptyDescription v-if="!props.isTrash">Upload files to get started</EmptyDescription>-->
  <!--                        </EmptyHeader>-->

  <!--                        <EmptyContent v-if="!props.isTrash" class="max-w-none flex-row justify-center">-->

  <!--                          &lt;!&ndash; New Folder &ndash;&gt;-->
  <!--                          <Button type="button" variant="primary" size="default" @click="newFolderDialog.show()">-->
  <!--                            <Plus/>-->
  <!--                            New Folder-->
  <!--                          </Button>-->

  <!--                          &lt;!&ndash; Upload Files &ndash;&gt;-->
  <!--                          <Button type="button" variant="primary" size="default" @click="openFilePicker">-->
  <!--                            <Upload/>-->
  <!--                            Upload Files-->
  <!--                          </Button>-->
  <!--                        </EmptyContent>-->
  <!--                      </Empty>-->

  <!--                      &lt;!&ndash; No files found &ndash;&gt;-->
  <!--                      <Empty v-if="!items.length && (props.search || props.items?.length)">-->
  <!--                        <EmptyHeader>-->
  <!--                          <EmptyMedia>-->
  <!--                            <Search class="size-10"/>-->
  <!--                          </EmptyMedia>-->
  <!--                          <EmptyTitle>No files found</EmptyTitle>-->
  <!--                          <EmptyDescription>{{ props.search && !(selectedFileTypes !== null) ? `Nothing matches “${props.search}” in this folder.` : 'No files match the current filters.' }}</EmptyDescription>-->
  <!--                        </EmptyHeader>-->

  <!--                        <EmptyContent v-if="Boolean(searchFilesForm.search)">-->

  <!--                          &lt;!&ndash; Clear search &ndash;&gt;-->
  <!--                          <Button type="button" variant="secondary" size="default" @click="clearSearch">-->
  <!--                            Clear search-->
  <!--                          </Button>-->
  <!--                        </EmptyContent>-->
  <!--                      </Empty>-->

  <!--                      &lt;!&ndash; Library view transition &ndash;&gt;-->
  <!--                      <Transition-->
  <!--                          mode="out-in"-->
  <!--                          @before-enter="syncViewSpacing"-->
  <!--                          enter-active-class="transition-opacity duration-160 ease-out motion-reduce:transition-none"-->
  <!--                          enter-from-class="opacity-0"-->
  <!--                          enter-to-class="opacity-100"-->
  <!--                          leave-active-class="pointer-events-none transition-opacity duration-120 ease-in motion-reduce:transition-none"-->
  <!--                          leave-from-class="opacity-100"-->
  <!--                          leave-to-class="opacity-0">-->

  <!--                        &lt;!&ndash; Library files &ndash;&gt;-->
  <!--                        <Grid v-if="items.length && libraryView === 'grid'" key="grid" ref="itemGrid" as="ul" :item-size="`${gridSize[0]}rem`" class="relative flex-1 content-start select-none" :style="virtualGridState?.containerStyle" tabindex="0">-->
  <!--                          <GridItem v-for="{item, index, style} in visibleGridItems" :style="style" :data-library-index="index" data-library-item :data-library-file="item.uid" :data-library-folder="item.type === 'folder' ? item.uid : undefined" :key="item.uid" as="li" role="button" tabindex="0"-->
  <!--                                    class="group/grid-item relative" @contextmenu="showContextMenu(item)" interactive-->
  <!--                                    :selected="selectedUids.includes(item.uid) || detailsUid === item.uid"-->
  <!--                                    @pointerenter="thumbnails.showAnimatedThumbnail(item, $event)" @pointerleave="thumbnails.hideAnimatedThumbnail()"-->
  <!--                                    @click="activateItem(index, $event)" @dblclick="showPreview(item)">-->

  <!--                            &lt;!&ndash; File preview &ndash;&gt;-->
  <!--                            <GridItemContent>-->

  <!--                              &lt;!&ndash; Thumbnail &ndash;&gt;-->
  <!--                              <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" width="500" height="500" loading="lazy"-->
  <!--                                   decoding="async" draggable="false" class="size-full object-cover"/>-->

  <!--                              &lt;!&ndash; Thumbnail Animated (if available) &ndash;&gt;-->
  <!--                              <img-->
  <!--                                  v-if="!item.thumbnailPending && thumbnails.canAnimateThumbnails && thumbnails.activeThumbnailUid === item.uid && item.thumbnailAnimatedUrl"-->
  <!--                                  :key="item.thumbnailAnimatedUrl"-->
  <!--                                  :src="item.thumbnailAnimatedUrl"-->
  <!--                                  alt=""-->
  <!--                                  decoding="async"-->
  <!--                                  draggable="false"-->
  <!--                                  :class="[-->
  <!--                                'pointer-events-none absolute inset-0 size-full object-cover',-->
  <!--                                { 'opacity-0': thumbnails.loadedAnimatedUrl !== item.thumbnailAnimatedUrl },-->
  <!--                                ]"-->
  <!--                                  @load="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.loadedAnimatedUrl = item.thumbnailAnimatedUrl; }"-->
  <!--                                  @error="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.hideAnimatedThumbnail(); }"/>-->

  <!--                              &lt;!&ndash; Fallback Thumbnail &ndash;&gt;-->
  <!--                              <div v-if="!item.thumbnailUrl || item.thumbnailPending" class="flex size-full items-center justify-center bg-surface-muted text-foreground-muted">-->

  <!--                                &lt;!&ndash; Thumbnail loading &ndash;&gt;-->
  <!--                                <DotLoader v-if="item.thumbnailPending" label="Generating thumbnail"/>-->

  <!--                                <div v-else class="relative flex size-28 items-center justify-center">-->

  <!--                                  &lt;!&ndash; Type Icon &ndash;&gt;-->
  <!--                                  <component :is="mediaIcons[item.type]" class="size-10"/>-->
  <!--                                </div>-->
  <!--                              </div>-->
  <!--                            </GridItemContent>-->

  <!--                            &lt;!&ndash; File selection and duration &ndash;&gt;-->
  <!--                            <GridItemOverlay class="pointer-events-none">-->

  <!--                              &lt;!&ndash; Media Duration &ndash;&gt;-->
  <!--                              <Badge v-if="item.durationFormatted" variant="ghost" class="absolute left-2 top-2">-->
  <!--                                {{ item.durationFormatted }}-->
  <!--                              </Badge>-->

  <!--                              &lt;!&ndash; Selection Checkbox &ndash;&gt;-->
  <!--                              <Checkbox :model-value="selectedUids.includes(item.uid)" :class="[-->
  <!--                                'pointer-events-auto absolute top-3 right-3 size-5 rounded-full transition-all duration-200',-->
  <!--                                {'opacity-75': selectedUids.length > 0},-->
  <!--                                {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !selectedUids.length},-->
  <!--                              ]" @click.stop="focusItemFromCheckbox" @dblclick.stop @update:model-value="selection?.toggle(index)"/>-->
  <!--                            </GridItemOverlay>-->

  <!--                            &lt;!&ndash; Filename &ndash;&gt;-->
  <!--                            <GridItemLabel truncate class="flex items-center gap-2 w-full">-->
  <!--                              <Folder v-if="item.type === 'folder'" class="size-3 shrink-0"/>-->
  <!--                              <Image v-if="item.type === 'image'" class="size-3 shrink-0"/>-->
  <!--                              <Video v-if="item.type === 'video'" class="size-3 shrink-0"/>-->
  <!--                              <Music v-if="item.type === 'audio'" class="size-3 shrink-0"/>-->
  <!--                              <FileName class="w-full" optimize>{{ item.name }}</FileName>-->
  <!--                            </GridItemLabel>-->
  <!--                          </GridItem>-->

  <!--                        </Grid>-->

  <!--                        &lt;!&ndash; Library table &ndash;&gt;-->
  <!--                        <Table v-else-if="items.length && libraryView === 'table'" key="table">-->
  <!--                          <TableHeader>-->
  <!--                            <TableRow>-->

  <!--                              &lt;!&ndash; Selection &ndash;&gt;-->
  <!--                              <TableHead :size="tableControlSize" class="w-10">-->

  <!--                                &lt;!&ndash; Select all &ndash;&gt;-->
  <!--                                <Checkbox :model-value="allSelected" @update:model-value="allSelected ? selection?.clear() : selection?.selectAll()"/>-->
  <!--                              </TableHead>-->

  <!--                              &lt;!&ndash; Name &ndash;&gt;-->
  <!--                              <TableHead :size="tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'name'" @click="sortTableColumn('name')">-->
  <!--                                Name-->
  <!--                              </TableHead>-->

  <!--                              &lt;!&ndash; Type &ndash;&gt;-->
  <!--                              <TableHead :size="tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'type'" @click="sortTableColumn('type')">-->
  <!--                                Type-->
  <!--                              </TableHead>-->

  <!--                              &lt;!&ndash; Size &ndash;&gt;-->
  <!--                              <TableHead :size="tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'size'" @click="sortTableColumn('size')">-->
  <!--                                Size-->
  <!--                              </TableHead>-->

  <!--                              &lt;!&ndash; Created &ndash;&gt;-->
  <!--                              <TableHead :size="tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'created_at'" @click="sortTableColumn('created_at')">-->
  <!--                                Created-->
  <!--                              </TableHead>-->
  <!--                            </TableRow>-->
  <!--                          </TableHeader>-->

  <!--                          <TableBody ref="itemTable" tabindex="0">-->

  <!--                            &lt;!&ndash; Files &ndash;&gt;-->
  <!--                            <TableRow v-for="(item, index) in sortedLibraryItems" :key="item.uid" :data-library-index="index" data-library-item :data-library-file="item.uid" :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0"-->
  <!--                                      :data-state="selectedUids.includes(item.uid) || detailsUid === item.uid ? 'selected' : undefined" class="cursor-pointer" @contextmenu="showContextMenu(item)" @click="activateItem(index, $event)"-->
  <!--                                      @dblclick="showPreview(item)">-->

  <!--                              &lt;!&ndash; Selection &ndash;&gt;-->
  <!--                              <TableCell :size="tableControlSize">-->

  <!--                                &lt;!&ndash; Select file &ndash;&gt;-->
  <!--                                <Checkbox :model-value="selectedUids.includes(item.uid)" @click.stop="focusTableItemFromCheckbox" @dblclick.stop @update:model-value="selection?.toggle(index)"/>-->
  <!--                              </TableCell>-->

  <!--                              &lt;!&ndash; Name &ndash;&gt;-->
  <!--                              <TableCell :size="tableControlSize" class="max-w-80">-->
  <!--                                <div class="flex min-w-0 items-center gap-2">-->

  <!--                                  &lt;!&ndash; File thumbnail &ndash;&gt;-->
  <!--                                  <Avatar class="rounded-[4px]">-->
  <!--                                    <AvatarImage v-if="!item.thumbnailPending && item.thumbnailUrl" :src="item.thumbnailUrl" :alt="item.name"/>-->
  <!--                                    <AvatarFallback>-->
  <!--                                      <component :is="mediaIcons[item.type]" class="size-4"/>-->
  <!--                                    </AvatarFallback>-->
  <!--                                  </Avatar>-->
  <!--                                  <FileName class="min-w-0 flex-1" optimize>{{ item.name }}</FileName>-->
  <!--                                </div>-->
  <!--                              </TableCell>-->

  <!--                              &lt;!&ndash; Type &ndash;&gt;-->
  <!--                              <TableCell :size="tableControlSize" class="capitalize">-->
  <!--                                {{ item.type }}-->
  <!--                              </TableCell>-->

  <!--                              &lt;!&ndash; Size &ndash;&gt;-->
  <!--                              <TableCell :size="tableControlSize" class="whitespace-nowrap">-->
  <!--                                {{ item.type === 'folder' ? '—' : item.sizeFormatted }}-->
  <!--                              </TableCell>-->

  <!--                              &lt;!&ndash; Created &ndash;&gt;-->
  <!--                              <TableCell :size="tableControlSize" class="whitespace-nowrap">-->
  <!--                                {{ item.createdAtFormatted }}-->
  <!--                              </TableCell>-->
  <!--                            </TableRow>-->
  <!--                          </TableBody>-->
  <!--                        </Table>-->
  <!--                      </Transition>-->

  <!--                      <div v-if="selectionMarquee" class="pointer-events-none absolute z-30 border border-primary bg-primary/15"-->
  <!--                           :style="{left: `${selectionMarquee.x}px`, top: `${selectionMarquee.y}px`, width: `${selectionMarquee.width}px`, height: `${selectionMarquee.height}px`}"/>-->
  <!--                    </div>-->
  <!--                  </Transition>-->
  <!--                </div>-->
  <!--              </ContextMenuTrigger>-->

  <!--              <ContextMenuContent class="w-56" @close-auto-focus="event => { if (moveDialogOpen || renameDialog.isOpen || deleteFileAlertDialog.isOpen || deleteMultipleFilesAlertDialog.isOpen) event.preventDefault(); }">-->

  <!--                &lt;!&ndash; Labels &ndash;&gt;-->
  <!--                <ContextMenuLabelContainer v-if="contextItem">-->

  <!--                  &lt;!&ndash; Label &ndash;&gt;-->
  <!--                  <ContextMenuLabel v-if="props.isTrash || !selectedUids.length">-->
  <!--                    <component :is="mediaIcons[contextItem.type]"/>-->

  <!--                    &lt;!&ndash; File name &ndash;&gt;-->
  <!--                    <TruncateMiddle>{{ contextItem.name }}</TruncateMiddle>-->
  <!--                  </ContextMenuLabel>-->

  <!--                  &lt;!&ndash; Label &ndash;&gt;-->
  <!--                  <ContextMenuLabel v-else>-->
  <!--                    <Files/>-->
  <!--                    Selected ({{ selectedUids.length }}) files-->
  <!--                  </ContextMenuLabel>-->

  <!--                </ContextMenuLabelContainer>-->

  <!--                &lt;!&ndash; Labels &ndash;&gt;-->
  <!--                <ContextMenuLabelContainer v-if="!contextItem">-->

  <!--                  &lt;!&ndash; Label &ndash;&gt;-->
  <!--                  <ContextMenuLabel>-->
  <!--                    <LibraryBig/>-->
  <!--                    {{ props.isTrash ? 'Trash' : 'Library Actions' }}-->
  <!--                  </ContextMenuLabel>-->
  <!--                </ContextMenuLabelContainer>-->

  <!--                &lt;!&ndash; Preview &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="contextItem && contextItem.type !== 'folder' && selectedUids.length <= 1" @select="showPreview(contextItem)">-->
  <!--                  <Scan/>-->
  <!--                  Preview-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Trash action &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="props.isTrash && (contextItem)" :disabled="trashActionProcessing" @select="restoreContextFile(contextItem.uid)">-->
  <!--                  <RotateCcw/>-->
  <!--                  Restore-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Trash action &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="props.isTrash && (contextItem)" :disabled="trashActionProcessing" @select="confirmTrashDeletion(contextItem)">-->
  <!--                  <Trash2/>-->
  <!--                  Delete permanently-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Rename &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="!props.isTrash && (contextItem && !selectedUids.length)" @select="openRenameDialog(contextItem)">-->
  <!--                  <Pencil/>-->
  <!--                  Rename-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Move to folder &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="!props.isTrash && contextItem" :disabled="movingFiles" @select="moveDialogOpen = true">-->
  <!--                  <FolderInput/>-->
  <!--                  Move to-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Download &ndash;&gt;-->
  <!--                <ContextMenuSub v-if="!props.isTrash && (contextItem && contextItem.type !== 'folder' && !selectedUids.length)">-->
  <!--                  <ContextMenuSubTrigger>-->
  <!--                    <Download/>-->
  <!--                    Download-->
  <!--                  </ContextMenuSubTrigger>-->

  <!--                  &lt;!&ndash; Download Menu &ndash;&gt;-->
  <!--                  <ContextMenuSubContent class="w-80">-->

  <!--                    &lt;!&ndash; Download Menu - Source &ndash;&gt;-->
  <!--                    <ContextMenuItem @select="downloadFile.submit(contextItem, 'original')">-->
  <!--                      <component :is="mediaIcons[contextItem.type]"/>-->
  <!--                      Source-->
  <!--                      <template v-if="contextItem.dimensions">-->
  <!--                        &nbsp; · &nbsp;-->
  <!--                        {{ contextItem.dimensions }}-->
  <!--                      </template>-->
  <!--                      &nbsp; · &nbsp;-->
  <!--                      {{ contextItem.extension.toUpperCase() }}-->
  <!--                    </ContextMenuItem>-->

  <!--                    &lt;!&ndash; Separator &ndash;&gt;-->
  <!--                    <ContextMenuSeparator v-if="contextItem.resolutions.length"/>-->

  <!--                    &lt;!&ndash; Download Menu - Variants &ndash;&gt;-->
  <!--                    <ContextMenuItem v-for="resolution in contextItem.resolutions" :key="`${resolution.value}-source`"-->
  <!--                                     @select="downloadFile.submit(contextItem, `${resolution.value}-source`)">-->
  <!--                      <Image/>-->
  <!--                      {{ resolution.value.toUpperCase() }}-->
  <!--                      &nbsp; · &nbsp;-->
  <!--                      {{ resolution.width }} × {{ resolution.height }}-->
  <!--                      &nbsp; · &nbsp;-->
  <!--                      {{ contextItem.extension.toUpperCase() }}-->
  <!--                    </ContextMenuItem>-->

  <!--                    <ContextMenuGroup v-if="contextItem.resolutions.length && !['jpg', 'jpeg'].includes(contextItem.extension.toLowerCase())">-->

  <!--                      &lt;!&ndash; Separator &ndash;&gt;-->
  <!--                      <ContextMenuSeparator/>-->

  <!--                      &lt;!&ndash; Label &ndash;&gt;-->
  <!--                      <ContextMenuLabel>-->
  <!--                        <Image/>-->
  <!--                        JPG variants for max compatibility-->
  <!--                      </ContextMenuLabel>-->

  <!--                      &lt;!&ndash; Context Menu Item &ndash;&gt;-->
  <!--                      <ContextMenuItem v-for="resolution in contextItem.resolutions"-->
  <!--                                       :key="`${resolution.value}-jpg`" @select="downloadFile.submit(contextItem, `${resolution.value}-jpg`)">-->
  <!--                        <Image/>-->
  <!--                        {{ resolution.value.toUpperCase() }}-->
  <!--                        &nbsp; · &nbsp;-->
  <!--                        {{ resolution.width }} × {{ resolution.height }}-->
  <!--                        &nbsp; · &nbsp;-->
  <!--                        JPG-->
  <!--                      </ContextMenuItem>-->
  <!--                    </ContextMenuGroup>-->
  <!--                  </ContextMenuSubContent>-->
  <!--                </ContextMenuSub>-->

  <!--                &lt;!&ndash; Download ZIP &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="!props.isTrash && (contextItem && (selectedUids.length || contextItem.type === 'folder'))" @select="downloadArchive(selectedUids.length ? selectedUids : [contextItem.uid])">-->
  <!--                  <Download/>-->
  <!--                  Download ({{ selectedUids.length || 1 }})-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="!props.isTrash && (contextItem && !selectedUids.length)" :disabled="deleteFileAlertDialog.processing" @select="confirmContextFileDeletion(contextItem)">-->
  <!--                  <Trash2/>-->
  <!--                  Move to Trash-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="!props.isTrash && (contextItem && selectedUids.length)" :disabled="deleteMultipleFilesAlertDialog.processing" @select="showDeleteMultipleFilesAlertDialog()">-->
  <!--                  <Trash2/>-->
  <!--                  Move to Trash ({{ selectedUids.length }})-->
  <!--                </ContextMenuItem>-->

  <!--                &lt;!&ndash; New Folder &ndash;&gt;-->
  <!--                <ContextMenuItem v-if="!props.isTrash && (!contextItem)" @select="newFolderDialog.show()">-->
  <!--                  <Plus/>-->
  <!--                  New Folder-->
  <!--                </ContextMenuItem>-->
  <!--              </ContextMenuContent>-->
  <!--            </ContextMenu>-->
  <!--          </PageSectionContent>-->
  <!--        </PageSection>-->
  <!--      </Page>-->

  <!--      &lt;!&ndash; Library status bar &ndash;&gt;-->
  <!--      <footer class="relative z-10 flex h-topbar-height-xs shrink-0 items-center justify-end gap-4 px-4">-->

  <!--        &lt;!&ndash; Library path &ndash;&gt;-->

  <!--        &lt;!&ndash; Library path &ndash;&gt;-->
  <!--        <Breadcrumb>-->
  <!--          <BreadcrumbList class="text-xs">-->
  <!--            <template v-for="breadcrumb in props.breadcrumbs.slice(0, -1)" :key="String(breadcrumb.href)">-->

  <!--              &lt;!&ndash; Parent folder &ndash;&gt;-->
  <!--              <BreadcrumbItem>-->
  <!--                <BreadcrumbLink as-child><Link :href="breadcrumb.href" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}" view-transition prefetch cache-tags="library">{{ breadcrumb.title }}</Link></BreadcrumbLink>-->
  <!--              </BreadcrumbItem>-->

  <!--              &lt;!&ndash; Separator &ndash;&gt;-->
  <!--              <BreadcrumbSeparator/>-->
  <!--            </template>-->

  <!--            &lt;!&ndash; Current folder &ndash;&gt;-->
  <!--            <BreadcrumbItem>-->
  <!--              <BreadcrumbPage>{{ props.breadcrumbs.at(-1)?.title }}</BreadcrumbPage>-->
  <!--            </BreadcrumbItem>-->

  <!--          </BreadcrumbList>-->
  <!--        </Breadcrumb>-->

  <!--        &lt;!&ndash; Items &ndash;&gt;-->
  <!--        <Tooltip>-->
  <!--          <TooltipTrigger as-child>-->

  <!--            &lt;!&ndash; Items &ndash;&gt;-->
  <!--            <Badge role="status" variant="ghost" size="default" class="ml-auto">-->
  <!--              {{ items.length }} items-->
  <!--            </Badge>-->
  <!--          </TooltipTrigger>-->

  <!--          <TooltipContent>Items</TooltipContent>-->
  <!--        </Tooltip>-->

  <!--        &lt;!&ndash; Item size &ndash;&gt;-->
  <!--        <Tooltip>-->
  <!--          <TooltipTrigger as-child>-->

  <!--            &lt;!&ndash; Item size &ndash;&gt;-->
  <!--            <Badge as="div" variant="ghost" size="default" class="gap-2">-->
  <!--              <Maximize2/>-->

  <!--              &lt;!&ndash; Item size slider &ndash;&gt;-->
  <!--              <Slider v-model="viewSize" class="w-24" :min="libraryView === 'grid' ? 8 : 0" :max="libraryView === 'grid' ? 20 : tableSizing.steps.length - 1" :step="1" size="sm"/>-->
  <!--            </Badge>-->
  <!--          </TooltipTrigger>-->

  <!--          <TooltipContent>Item size</TooltipContent>-->
  <!--        </Tooltip>-->

  <!--        &lt;!&ndash; Floating selection toolbar &ndash;&gt;-->
  <!--        <div v-if="selectedUids.length" role="group" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg">-->

  <!--          &lt;!&ndash; Selection count &ndash;&gt;-->
  <!--          <span role="status" class="px-2 text-xs font-medium whitespace-nowrap">-->
  <!--            {{ selectedUids.length }} of {{ items.length }} selected-->
  <!--            <span class="mx-1">·</span>-->
  <!--            {{ selectedSizeFormatted }}-->
  <!--          </span>-->

  <!--          &lt;!&ndash; Deselect All &ndash;&gt;-->
  <!--          <Button type="button" v-if="allSelected" variant="secondary" size="sm" @click="selection?.clear()">-->
  <!--            <Square/>-->
  <!--            Deselect All-->
  <!--          </Button>-->

  <!--          &lt;!&ndash; Select All &ndash;&gt;-->
  <!--          <Button type="button" v-else variant="secondary" size="sm" @click="selection?.selectAll()">-->
  <!--            <SquareCheck/>-->
  <!--            Select All-->
  <!--          </Button>-->

  <!--          &lt;!&ndash; Selected Media Actions &ndash;&gt;-->
  <!--          <ButtonGroup v-if="props.isTrash">-->

  <!--            &lt;!&ndash; Restore selected files &ndash;&gt;-->
  <!--            <Button type="button" variant="secondary" size="sm" :disabled="trashActionProcessing" @click="restoreFilesForm.handleSubmit(selectedUids)">-->
  <!--              <RotateCcw/>-->
  <!--              Restore-->
  <!--            </Button>-->

  <!--            &lt;!&ndash; Permanently delete selected file &ndash;&gt;-->
  <!--            <Button v-if="singleSelectedItem" type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" @click="deleteFileAlertDialog.show({uid: singleSelectedItem.uid, name: singleSelectedItem.name})">-->
  <!--              <Trash2/>-->
  <!--              Delete permanently-->
  <!--            </Button>-->

  <!--            &lt;!&ndash; Permanently delete selected files &ndash;&gt;-->
  <!--            <Button v-else type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" @click="showDeleteMultipleFilesAlertDialog()">-->
  <!--              <Trash2/>-->
  <!--              Delete permanently-->
  <!--            </Button>-->
  <!--          </ButtonGroup>-->

  <!--          &lt;!&ndash; Move selected files to Trash &ndash;&gt;-->
  <!--          <ButtonGroup v-else-if="!props.isTrash">-->

  <!--            &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--            <Button type="button" variant="destructive" size="sm" :disabled="deleteMultipleFilesAlertDialog.processing" @click="showDeleteMultipleFilesAlertDialog()">-->
  <!--              <Trash2/>-->
  <!--              <span class="sr-only sm:not-sr-only">Move to Trash</span>-->
  <!--            </Button>-->
  <!--          </ButtonGroup>-->

  <!--          &lt;!&ndash; Clear Selection &ndash;&gt;-->
  <!--          <Button type="button" variant="ghost" size="icon-sm" @click="selection?.clear()">-->
  <!--            <X/>-->
  <!--          </Button>-->
  <!--        </div>-->

  <!--      </footer>-->
  <!--    </div>-->

  <!--    &lt;!&ndash; File details sidebar &ndash;&gt;-->

  <!--    &lt;!&ndash; File details sidebar &ndash;&gt;-->
  <!--    <Transition-->
  <!--        enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"-->
  <!--        enter-from-class="w-0! opacity-0"-->
  <!--        enter-to-class="w-80 opacity-100"-->
  <!--        leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"-->
  <!--        leave-from-class="w-80 opacity-100"-->
  <!--        leave-to-class="w-0! opacity-0">-->
  <!--      <div v-if="detailsSidebarOpen" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">-->

  <!--        &lt;!&ndash; File details &ndash;&gt;-->
  <!--        <Sidebar side="right" collapsible="none" size="default" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border">-->
  <!--          <SidebarHeader class="flex-row items-center justify-end px-4">-->

  <!--            &lt;!&ndash; Close details &ndash;&gt;-->
  <!--            <Button type="button" variant="ghost" size="icon-sm" @click="closeDetailsSidebar">-->
  <!--              <X/>-->
  <!--            </Button>-->
  <!--          </SidebarHeader>-->

  <!--          &lt;!&ndash; Selected file information &ndash;&gt;-->
  <!--          <SidebarContent class="gap-4 p-4">-->
  <!--            <template v-if="selectedFile">-->

  <!--              &lt;!&ndash; Media preview &ndash;&gt;-->
  <!--              <MediaPreview-->
  <!--                  :key="selectedFile.uid"-->
  <!--                  :file="selectedFile"-->
  <!--                  :source="selectedFile.type === 'folder' ? '' : FileController.show(selectedFile.uid).url"-->
  <!--                  :player-id="`sidebar-${selectedFile.uid}`"-->
  <!--                  :interactive="false"-->
  <!--                  :autoplay="false"-->
  <!--                  class="aspect-[2/3] h-auto shrink-0 overflow-hidden rounded-lg"/>-->

  <!--              &lt;!&ndash; File name &ndash;&gt;-->
  <!--              <div class="flex min-w-0 items-center gap-2">-->

  <!--                &lt;!&ndash; Editable file name &ndash;&gt;-->
  <!--                <Editable @update:state="detailsRenameEditing = $event === 'edit'" :key="selectedFile.uid + selectedFile.name" :default-value="detailsRenameName.name" activation-mode="focus" :readonly="props.isTrash" :disabled="detailsRenameFileForm.processing" class="min-w-0 flex-1" @submit="detailsRenameFileForm.handleSubmit">-->
  <!--                  <EditableArea>-->
  <!--                    <EditablePreview class="px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent">-->

  <!--                      &lt;!&ndash; File name &ndash;&gt;-->
  <!--                      <TruncateMiddle optimize>{{ selectedFile.name }}</TruncateMiddle>-->
  <!--                    </EditablePreview>-->
  <!--                    <EditableInput :maxlength="255 - detailsRenameName.suffix.length" class="bg-none! px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent!"/>-->

  <!--                  </EditableArea>-->
  <!--                </Editable>-->
  <!--                <span v-if="detailsRenameEditing && detailsRenameName.suffix" class="shrink-0 text-sm text-foreground-muted">{{ detailsRenameName.suffix }}</span>-->

  <!--              </div>-->

  <!--              &lt;!&ndash; File metadata &ndash;&gt;-->
  <!--              <FileMetadata :metadata="detailsMetadata"/>-->
  <!--            </template>-->

  <!--            &lt;!&ndash; No file selected &ndash;&gt;-->
  <!--            <Empty v-else class="p-4 md:p-4">-->
  <!--              <EmptyHeader>-->
  <!--                <EmptyMedia>-->
  <!--                  <Files class="size-10"/>-->
  <!--                </EmptyMedia>-->
  <!--                <EmptyTitle>No file selected</EmptyTitle>-->
  <!--                <EmptyDescription>Select a file to view its details.</EmptyDescription>-->
  <!--              </EmptyHeader>-->
  <!--            </Empty>-->
  <!--          </SidebarContent>-->
  <!--        </Sidebar>-->
  <!--      </div>-->
  <!--    </Transition>-->
  <!--  </div>-->

  <!--  &lt;!&ndash; Confirm file deletion &ndash;&gt;-->
  <!--  <AlertDialog-->
  <!--      :open="deleteFileAlertDialog.isOpen"-->
  <!--      :dismissible="!deleteFileAlertDialog.processing"-->
  <!--      :processing="deleteFileAlertDialog.processing"-->
  <!--      @update:open="open => { if (!deleteFileAlertDialog.processing) deleteFileAlertDialog.setOpen(open); }">-->
  <!--    <AlertDialogContent>-->
  <!--      <AlertDialogHeader class="min-w-0">-->
  <!--        <AlertDialogTitle class="flex min-w-0 items-center justify-center"><span class="shrink-0">{{ deleteFileActionLabel }}&nbsp;</span>-->
  <!--          <FileName optimize class="min-w-0 max-w-56">"{{ deleteFileAlertDialog.name }}"?</FileName>-->
  <!--        </AlertDialogTitle>-->
  <!--        <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore this item from Trash.' }}</AlertDialogDescription>-->
  <!--      </AlertDialogHeader>-->

  <!--      <AlertDialogFooter>-->

  <!--        &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--        <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">-->

  <!--          &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--          <Button size="default" type="button" variant="destructive" :loading="deleteFileAlertDialog.processing">-->
  <!--            {{ deleteFileActionLabel }}-->
  <!--          </Button>-->
  <!--        </AlertDialogAction>-->

  <!--        &lt;!&ndash; Cancel &ndash;&gt;-->
  <!--        <AlertDialogCancel type="button" variant="primary" :disabled="deleteFileAlertDialog.processing">-->
  <!--          Cancel-->
  <!--        </AlertDialogCancel>-->
  <!--      </AlertDialogFooter>-->
  <!--    </AlertDialogContent>-->
  <!--  </AlertDialog>-->

  <!--  &lt;!&ndash; Confirm selected file deletion &ndash;&gt;-->
  <!--  <AlertDialog-->
  <!--      :open="deleteMultipleFilesAlertDialog.isOpen"-->
  <!--      :dismissible="!deleteMultipleFilesAlertDialog.processing"-->
  <!--      :processing="deleteMultipleFilesAlertDialog.processing"-->
  <!--      @update:open="open => { if (!deleteMultipleFilesAlertDialog.processing) deleteMultipleFilesAlertDialog.setOpen(open); }">-->
  <!--    <AlertDialogContent>-->
  <!--      <AlertDialogHeader>-->
  <!--        <AlertDialogTitle>{{ props.isTrash ? 'Permanently delete' : 'Move' }} {{ deleteMultipleCount }} selected {{ deleteMultipleCount === 1 ? 'item' : 'items' }}{{ props.isTrash ? '?' : ' to Trash?' }}</AlertDialogTitle>-->
  <!--        <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore these items from Trash.' }}</AlertDialogDescription>-->
  <!--      </AlertDialogHeader>-->

  <!--      <AlertDialogFooter>-->

  <!--        &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--        <AlertDialogAction as-child variant="destructive" @click.prevent="deleteMultipleFilesAlertDialog.handleSubmit()">-->

  <!--          &lt;!&ndash; Move to Trash &ndash;&gt;-->
  <!--          <Button size="default" type="button" variant="destructive" :loading="deleteMultipleFilesAlertDialog.processing">-->
  <!--            <Trash2/>-->
  <!--            {{ deleteFileActionLabel }}-->
  <!--          </Button>-->
  <!--        </AlertDialogAction>-->

  <!--        &lt;!&ndash; Cancel &ndash;&gt;-->
  <!--        <AlertDialogCancel type="button" variant="outline" :disabled="deleteMultipleFilesAlertDialog.processing">-->
  <!--          <X/>-->
  <!--          Cancel-->
  <!--        </AlertDialogCancel>-->
  <!--      </AlertDialogFooter>-->
  <!--    </AlertDialogContent>-->
  <!--  </AlertDialog>-->

  <!--  &lt;!&ndash; Rename &ndash;&gt;-->
  <!--  <Dialog-->
  <!--      :open="renameDialog.isOpen"-->
  <!--      :dismissible="!renameDialog.processing"-->
  <!--      :processing="renameDialog.processing"-->
  <!--      @update:open="renameDialog.setOpen">-->
  <!--    <DialogContent @open-auto-focus="focusRenameName">-->
  <!--      <DialogHeader>-->
  <!--        <DialogTitle>Rename</DialogTitle>-->
  <!--      </DialogHeader>-->

  <!--      <div>-->
  <!--        <form id="rename-file-form" @submit.prevent="renameDialog.handleSubmit()">-->
  <!--          <FieldGroup>-->

  <!--            &lt;!&ndash; File name &ndash;&gt;-->
  <!--            <Field orientation="vertical" :data-invalid="Boolean(renameDialog.errors.name)">-->
  <!--              <FieldLabel for="rename-file-name">File name</FieldLabel>-->
  <!--              <FieldContent>-->

  <!--                &lt;!&ndash; File name &ndash;&gt;-->
  <!--                <InputGroup>-->
  <!--                  <InputGroupInput id="rename-file-name" type="text" v-model="renameDialog.name" required :maxlength="255 - renameSuffix.length" :disabled="renameDialog.processing" />-->

  <!--                  <InputGroupAddon v-if="renameSuffix" align="inline-end">{{ renameSuffix }}</InputGroupAddon>-->
  <!--                </InputGroup>-->
  <!--                <FieldError v-if="renameDialog.errors.name" :errors="[renameDialog.errors.name]"/>-->
  <!--              </FieldContent>-->
  <!--            </Field>-->
  <!--          </FieldGroup>-->
  <!--        </form>-->
  <!--      </div>-->

  <!--      <DialogFooter>-->

  <!--        &lt;!&ndash; Cancel &ndash;&gt;-->
  <!--        <DialogClose as-child>-->

  <!--          &lt;!&ndash; Cancel &ndash;&gt;-->
  <!--          <Button type="button" variant="outline" size="default" :disabled="renameDialog.processing">-->
  <!--            Cancel-->
  <!--          </Button>-->
  <!--        </DialogClose>-->

  <!--        &lt;!&ndash; Save &ndash;&gt;-->
  <!--        <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameDialog.processing" :disabled="renameDialog.processing">-->
  <!--          Save-->
  <!--        </Button>-->
  <!--      </DialogFooter>-->
  <!--    </DialogContent>-->
  <!--  </Dialog>-->

  <!--  &lt;!&ndash; New Folder &ndash;&gt;-->
  <!--  <Dialog-->
  <!--      :open="newFolderDialog.isOpen"-->
  <!--      :dismissible="!newFolderDialog.processing"-->
  <!--      :processing="newFolderDialog.processing"-->
  <!--      @update:open="newFolderDialog.setOpen">-->
  <!--    <DialogContent>-->
  <!--      <DialogHeader>-->
  <!--        <DialogTitle>New Folder</DialogTitle>-->
  <!--      </DialogHeader>-->

  <!--      <div>-->
  <!--        <form id="new-folder-form" @submit.prevent="newFolderDialog.handleSubmit()">-->
  <!--          <FieldGroup>-->

  <!--            &lt;!&ndash; Folder Name &ndash;&gt;-->
  <!--            <Field orientation="vertical" :data-invalid="Boolean(newFolderDialog.errors.name)">-->
  <!--              <FieldLabel for="folder-name">Folder Name</FieldLabel>-->
  <!--              <FieldContent>-->

  <!--                &lt;!&ndash; Folder Name &ndash;&gt;-->
  <!--                <Input-->
  <!--                    id="folder-name"-->
  <!--                    type="text"-->
  <!--                    v-model="newFolderDialog.name"-->
  <!--                    required-->
  <!--                    maxlength="255"-->
  <!--                    :disabled="newFolderDialog.processing" />-->
  <!--                <FieldError v-if="newFolderDialog.errors.name" :errors="[newFolderDialog.errors.name]"/>-->
  <!--              </FieldContent>-->
  <!--            </Field>-->
  <!--          </FieldGroup>-->
  <!--        </form>-->
  <!--      </div>-->

  <!--      <DialogFooter>-->

  <!--        &lt;!&ndash; Cancel &ndash;&gt;-->
  <!--        <DialogClose as-child>-->

  <!--          &lt;!&ndash; Cancel &ndash;&gt;-->
  <!--          <Button type="button" variant="outline" size="default" :disabled="newFolderDialog.processing">-->
  <!--            Cancel-->
  <!--          </Button>-->
  <!--        </DialogClose>-->

  <!--        &lt;!&ndash; Save &ndash;&gt;-->
  <!--        <Button type="submit" form="new-folder-form" variant="primary" size="default" :loading="newFolderDialog.processing" :disabled="newFolderDialog.processing">-->
  <!--          Save-->
  <!--        </Button>-->
  <!--      </DialogFooter>-->
  <!--    </DialogContent>-->
  <!--  </Dialog>-->

  <!--  &lt;!&ndash; Move to folder &ndash;&gt;-->
  <!--  <Dialog-->
  <!--      :open="moveDialogOpen"-->
  <!--      :dismissible="!movingFiles"-->
  <!--      :processing="movingFiles"-->
  <!--      @update:open="moveDialogOpen = $event">-->
  <!--    <DialogContent>-->
  <!--      <DialogHeader>-->
  <!--        <DialogTitle>Move to folder</DialogTitle>-->
  <!--      </DialogHeader>-->

  <!--      <div class="max-h-80 overflow-y-auto">-->

  <!--        &lt;!&ndash; Destination folders &ndash;&gt;-->
  <!--        <Tree :data="moveFolderNodes" :default-expanded-ids="expandedFolderUids" :selected-id="props.currentFolder ?? '/'" @activate="moveItemsToFolder">-->
  <!--        </Tree>-->
  <!--      </div>-->
  <!--    </DialogContent>-->
  <!--  </Dialog>-->
</template>

<style scoped>
</style>
