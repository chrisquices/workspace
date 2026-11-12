<script setup lang="ts">
import {Link, Head} from "@inertiajs/vue3";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ArrowUpDown,
  Grid2X2,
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
import {toastFirstValidationError, useInertiaHelperForm} from "workspace-packages/inertia-helper";
import {createSelection} from "workspace-packages/ui-engines/selection";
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
import {mediaIcons} from "@/lib/media";
import {useLocalPreference} from "@/lib/local-preferences";
import type {LibraryFolder, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";
import UploadController from "@/actions/App/Http/Controllers/UploadController";
import {Dropzone, DropzoneOverlay, DropzoneProvider} from "@/components/Dropzone";
import {UploadPanel} from "@/components/Upload";
import type {UploadFile} from "@/components/Upload";

const props = defineProps<{
  items?: LibraryItem[]
  folders: LibraryFolder[]
  currentFolder: string | null
  isTrash: boolean
  search: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
  folderPath: LibraryItem[]
  breadcrumbs: BreadcrumbItemData[]
  albumPath?: { label: string, href?: string }[]
}>();

// region --- Uploads --------------------------------------------------------------------------------------------------
type LibraryUploadItem = UploadFile & { file: globalThis.File | null, parentUid: string | null, folderPath: string[] };
const uploadFiles = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: false,
  },
  form: {
    file: null as globalThis.File | null,
    clientId: "",
    parentUid: null as string | null,
    folderPath: [] as string[],

    handleSubmit(): void {
      if (this.processing) return;

      const item = upload.pendingUploads.shift();

      if (!item) return;

      item.state = "uploading";
      this.file = item.file;
      this.clientId = item.id;
      this.parentUid = item.parentUid;
      this.folderPath = [...item.folderPath];

      this.clearErrors();
      this.submit(item);
    },

    submit(item: LibraryUploadItem): void {
      this.post(UploadController.store().url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveScroll: true,
        preserveState: true,

        onProgress: function (progress) {
          item.progress = progress?.percentage ?? 0;
        },

        onSuccess: function () {
          item.state = "completed";
          item.progress = 100;
        },

        onError: function (errors) {
          item.state = "failed";
          item.error = Object.values(errors)[0];

          toastFirstValidationError(errors);
        },

        onHttpException: function () {
          item.state = "failed";
          item.error = "Upload failed. Please try again.";

          toast.error(item.error);

          return false;
        },

        onNetworkError: function () {
          item.state = "failed";
          item.error = "Connection lost. Please try again.";

          toast.error(item.error);

          return false;
        },

        onCancel: function () {
          upload.files = upload.files.filter(function (file) {
            return file.id !== item.id;
          });
        },

        onFinish: function () {
          uploadFiles.file = null;

          uploadFiles.handleSubmit();
        },
      });
    },
  },
});
const upload = reactive({
  dropzone: useTemplateRef<InstanceType<typeof DropzoneProvider>>("libraryDropzone"),
  files: [] as LibraryUploadItem[],
  pendingUploads: [] as LibraryUploadItem[],

  cancel(id: string): void {
    this.pendingUploads = this.pendingUploads.filter(function (file) {
      return file.id !== id;
    });
    this.files = this.files.filter(function (file) {
      return file.id !== id;
    });

    if (uploadFiles.processing && uploadFiles.clientId === id) {
      uploadFiles.cancel();
    }
  },

  retry(id: string): void {
    const file = this.files.find(function (file) {
      return file.id === id && file.state === "failed";
    });

    if (!file) return;

    file.state = "queued";
    file.progress = 0;
    file.error = undefined;

    this.pendingUploads.push(file);
    uploadFiles.handleSubmit();
  },

  addFiles(files: globalThis.File[], folderPaths: string[][]): void {
    for (const file of files) {
      this.enqueue(file, upload.dropzone?.engine?.getFolderPath(file) ?? []);
    }

    for (const path of folderPaths) {
      this.enqueue(null, path);
    }

    upload.dropzone?.engine?.clearFiles();
    uploadFiles.handleSubmit();
  },

  enqueue(file: globalThis.File | null, folderPath: string[]): void {
    const type = file?.type.split("/")[0];
    const icon = file ? (type === "image" || type === "video" || type === "audio" ? type : "file") : "folder";
    const item: LibraryUploadItem = {
      id: crypto.randomUUID().replaceAll("-", ""),
      file: file,
      parentUid: props.currentFolder,
      folderPath: folderPath,
      name: file?.name ?? folderPath[folderPath.length - 1],
      size: file?.size ?? 0,
      sizeFormatted: file ? upload.dropzone?.engine?.getFileSize(file).sizeFormatted ?? `${file.size} B` : "Folder",
      icon: markRaw(mediaIcons[icon]),
      state: "queued",
      progress: 0,
    };

    this.files.push(item);
    this.pendingUploads.push(item);
  },

  openFilePicker(): void {
    upload.dropzone?.openFilePicker();
  },

  openFolderPicker(): void {
    upload.dropzone?.openFolderPicker();
  },
});

onBeforeUnmount(function () {
  upload.pendingUploads.length = 0;

  uploadFiles.cancel();
});

// endregion

// region --- Library Items -------------------------------------------------------------------------------------------
const libraryItems = computed(function () {
  return props.items ?? [];
});
// endregion

// region --- Display preferences --------------------------------------------------------------------------------------
const libraryView = reactive({
  mode: useLocalPreference("library.view-mode"),
  gridSize: useLocalPreference("library.grid-size"),
});

// endregion

// region --- Item grid ------------------------------------------------------------------------------------------------
const itemGrid = reactive({
  component: useTemplateRef<InstanceType<typeof Grid>>("libraryGrid"),
  virtualizer: shallowRef<VirtualizerEngine | null>(null),
  state: shallowRef<VirtualizerState | null>(null),
  virtualizedElement: null as HTMLElement | null,

  unmount(): void {
    itemGrid.virtualizer?.destroy();

    itemGrid.virtualizer = null;
    itemGrid.state = null;
    itemGrid.virtualizedElement = null;
  },

  sync(): void {
    if (!itemGridElement.value) return;

    const gridElement = itemGridElement.value;
    const scrollElement = gridElement
        .closest("[data-slot=\"page-section-content\"]")
        ?.querySelector<HTMLElement>("[data-slot=\"scroll-area-viewport\"]");

    if (!scrollElement) return;

    const items = libraryItems.value;

    const getItemKey = function (index: number) {
      return items[index]?.uid ?? `pending-${index}`;
    };

    if (itemGrid.virtualizedElement === gridElement && itemGrid.virtualizer) {
      itemGrid.virtualizer.config.items = {
        count: items.length,
        getItemKey: getItemKey,
      };
      return;
    }

    itemGrid.unmount();

    itemGrid.virtualizedElement = gridElement;
    itemGrid.virtualizer = createVirtualizer({
      element: itemGridElement.value,
      config: {
        items: {
          count: items.length,
          getItemKey: getItemKey,
        },
        layout: {
          strategy: "virtual",
        },
        viewport: {
          scrollElement: scrollElement,
        },
        events: {
          onChange: function (state) {
            itemGrid.state = state;
          },

          onError: function (error) {
            toast.error(error.message);
          },
        },
      },
    });
  },

  async focus(index: number): Promise<void> {
    const gridElement = itemGridElement.value;

    if (!gridElement || gridElement.querySelector(`[data-library-index="${index}"]`)) {
      return;
    }

    itemGrid.virtualizer?.scrollToIndex(index);

    await new Promise<void>(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          resolve();
        });
      });
    });

    await nextTick();

    if (selection.engine?.getState().focused !== index) {
      return;
    }

    itemGridElement.value
        ?.querySelector<HTMLElement>(`[data-library-index="${index}"]`)
        ?.focus();
  },

  collectIndicesInRect(rect: SelectionRect): number[] {
    return itemGrid.virtualizer?.getIndicesInRect(rect) ?? [];
  },

  focusFromCheckbox(event: MouseEvent): void {
    if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    event.currentTarget
        .closest<HTMLElement>("[data-library-item]")
        ?.focus({
          preventScroll: true,
        });
  },
});

const visibleGridItems = computed(function () {
  const items = libraryItems.value;
  const rendered = itemGrid.state?.items ?? items
      .slice(0, 1)
      .map(function (item, index) {
        return {
          key: item.uid,
          index: index,
          style: {},
        };
      });

  return rendered.flatMap(function (entry) {
    const item = items[entry.index];

    return item
        ? [
          {
            item: item,
            index: entry.index,
            style: entry.style,
          },
        ]
        : [];
  });
});
const itemGridElement = computed(function () {
  return itemGrid.component?.$el as HTMLElement | undefined;
});

onMounted(itemGrid.sync);
onBeforeUnmount(itemGrid.unmount);
watch([
  itemGridElement,
  function () {
    return libraryItems.value;
  },
  function () {
    return libraryView.gridSize[0];
  },
], function () {
  if (!itemGridElement.value) {
    itemGrid.unmount();

    return;
  }

  itemGrid.sync();
}, {
  flush: "post",
});

// endregion

// region --- Item table -----------------------------------------------------------------------------------------------
const itemTable = reactive({
  component: useTemplateRef<InstanceType<typeof TableBody>>("libraryTableBody"),

  focusFromCheckbox(event: MouseEvent): void {
    if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    event.currentTarget
        .closest<HTMLElement>("[data-library-item]")
        ?.focus({
          preventScroll: true,
        });
  },
});

const tableElement = computed(function () {
  return itemTable.component?.$el as HTMLElement | undefined;
});
// endregion

// region --- Selection ------------------------------------------------------------------------------------------------
const selection = reactive({
  engine: shallowRef<ReturnType<typeof createSelection<string>> | null>(null),
  marquee: shallowRef<SelectionRect | null>(null),
  uids: [] as string[],

  mount(): void {
    if (!selectionElement.value) return;
    if (selection.engine) return;

    const uids = libraryItems.value.map(function (item) {
      return item.uid;
    });

    selection.engine = createSelection<string>({
      element: selectionElement.value,
      config: {
        items: {
          count: uids.length,

          getItemKey: function (index) {
            return uids[index];
          },

          selector: "[data-library-item]",

          getItemIndex: function (element) {
            return Number((element as HTMLElement).dataset.libraryIndex);
          },

          calculateColumnCount: function () {
            return libraryView.mode === "grid" ? itemGrid.state?.columns ?? 1 : 1;
          },
        },
        mode: "multi",
        marquee: {
          enabled: libraryView.mode === "grid",

          collectIndicesInRect: function (rect) {
            return itemGrid.collectIndicesInRect(rect) ?? [];
          },
        },
        events: {
          onChange: function (state) {
            selection.uids = state.selected;
            selection.marquee = state.marquee;
          },

          onFocusRequest: function ({index}) {
            if (libraryView.mode === "grid") {
              void itemGrid.focus(index);
            }
          },
        },
      },
    });
  },

  unmount(): void {
    selection.engine?.destroy();

    selection.engine = null;
  },

  activate(index: number, event?: MouseEvent): void {
    selection.engine?.handleItemClick(index, event);
  },
});

const singleSelectedItem = computed(function () {
  if (selection.uids.length !== 1) return null;

  return libraryItems.value.find(function (item) {
    return item.uid === selection.uids[0];
  }) ?? null;
});
const selectionElement = computed(function () {
  return libraryView.mode === "grid"
      ? itemGridElement.value
      : tableElement.value;
});

onMounted(selection.mount);
onBeforeUnmount(selection.unmount);
watch([
  function () {
    return libraryItems.value.map(function (item) {
      return item.uid;
    });
  },
  selectionElement,
], function ([uids, container]) {
  selection.mount();

  if (!selection.engine) return;

  selection.engine.setCollection(uids.length, function (index) {
    return uids[index];
  });
  selection.engine.setElement(container ?? null);

  selection.engine.config.marquee.enabled = libraryView.mode === "grid";
}, {
  flush: "post",
});
watch([selectionElement, function () {
  return props.items === undefined;
}], async function ([container, loading], [, wasLoading]) {
  if (!container || loading) return;

  // The loading transition can still have the item area hidden during this watcher.
  await nextTick();

  if (selectionElement.value !== container || props.items === undefined) {
    return;
  }

  const {activeElement, body} = container.ownerDocument;

  if (activeElement === body || (wasLoading && activeElement?.id === "library-search")) {
    container.focus({
      preventScroll: true,
    });
  }
}, {
  flush: "post",
});

// endregion

// region --- File moving ----------------------------------------------------------------------------------------------
const libraryRoot = ref<HTMLElement | null>(null);
const fileMove = reactive({
  engine: shallowRef<ReturnType<typeof createDroppable<string[], string>> | null>(null),
  state: shallowRef<DroppableState<string[], string> | null>(null),
  previewState: shallowRef<DroppableState<string[], string> | null>(null),
  previews: shallowRef<LibraryItem[]>([]),
  targetCleanups: [] as (() => void)[],
  observer: shallowRef<MutationObserver | null>(null),
  suppressClick: false,

  resetClick(): void {
    fileMove.suppressClick = false;
  },

  preventClick(event: MouseEvent): void {
    if (!fileMove.suppressClick) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    fileMove.suppressClick = false;
  },

  getFiles(event: PointerEvent): string[] | null {
    if (props.isTrash || event.button !== 0 || !event.isPrimary) {
      return null;
    }

    const target = event.target;

    if (!(target instanceof Element)) return null;

    if (target.closest("input, button, a, [role=\"checkbox\"], [role=\"slider\"]")) {
      return null;
    }

    const uid = target.closest<HTMLElement>("[data-library-file]")?.dataset.libraryFile;

    if (!uid) return null;

    return selection.uids.includes(uid)
        ? [
          uid,
          ...selection.uids.filter(function (selectedUid) {
            return selectedUid !== uid;
          }),
        ]
        : [uid];
  },

  canMove(uids: string[], targetUid: string): boolean {
    if (targetUid === (props.currentFolder ?? "/") || uids.includes(targetUid)) {
      return false;
    }

    const pending = [...props.folders];

    while (pending.length) {
      const folder = pending.pop()!;

      if (uids.includes(folder.uid) && fileMove.containsFolder(folder.children, targetUid)) {
        return false;
      }

      pending.push(...folder.children);
    }
    return true;
  },

  containsFolder(folders: LibraryFolder[], uid: string): boolean {
    return folders.some(function (folder) {
      return folder.uid === uid || fileMove.containsFolder(folder.children, uid);
    });
  },

  refreshTargets(): void {
    fileMove.targetCleanups
        .splice(0)
        .forEach(function (cleanup) {
          cleanup();
        });

    if (!libraryRoot.value || !fileMove.engine) return;

    libraryRoot.value
        .querySelectorAll<HTMLElement>("[data-library-folder], [data-tree-id]")
        .forEach(function (element) {
          const uid = element.dataset.libraryFolder ?? element.dataset.treeId;

          if (!uid) return;

          fileMove.targetCleanups.push(fileMove.engine!.registerTarget(element, uid));
        });
  },
});

onMounted(function () {
  if (!libraryRoot.value) return;

  fileMove.engine = createDroppable<string[], string>({
    element: libraryRoot.value,
    config: {
      getPayload: fileMove.getFiles,
      canDrop: fileMove.canMove,
      events: {
        onChange: function (state) {
          if (state.dragging) {
            if (!fileMove.state?.dragging) {
              fileMove.previews = (state.payload ?? [])
                  .slice(0, 3)
                  .flatMap(function (uid) {
                    const item = libraryItems.value.find(function (file) {
                      return file.uid === uid;
                    });

                    return item ? [item] : [];
                  });
            }

            fileMove.previewState = state;
            fileMove.suppressClick = true;
          }

          fileMove.state = state;

          libraryRoot.value
              ?.querySelectorAll<HTMLElement>("[data-library-folder], [data-tree-id]")
              .forEach(function (element) {
                const uid = element.dataset.libraryFolder ?? element.dataset.treeId;

                element.toggleAttribute("data-drop-active", state.dragging && state.canDropHere && uid === state.activeTarget);
              });
        },

        onError: function (error) {
          toast.error(error.message);
        },
      },
    },
  });

  fileMove.refreshTargets();

  fileMove.observer = new MutationObserver(fileMove.refreshTargets);

  fileMove.observer.observe(libraryRoot.value, {
    childList: true,
    subtree: true,
  });
});
onBeforeUnmount(function () {
  fileMove.observer?.disconnect();
  fileMove.targetCleanups
      .splice(0)
      .forEach(function (cleanup) {
        cleanup();
      });
  fileMove.engine?.destroy();

  fileMove.engine = null;
});

// endregion



</script>

<template>

</template>

<style>
</style>
