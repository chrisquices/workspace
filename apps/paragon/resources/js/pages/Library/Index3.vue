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

// region --- Preview --------------------------------------------------------------------------------------------------
const previewEngine = reactive({
  controller: usePreview(),

  open(item: LibraryItem) {
    if (item.type === "folder") {
      if (!props.isTrash) folders.open(item.uid);

      return;
    }

    thumbnails.hide();
    
    previewEngine.controller.open(function () {
      return sortedLibraryItems.value.filter(function (file): file is LibraryItem & { type: Exclude<LibraryItem["type"], "folder"> } {
        return file.type !== "folder";
      });
    }, item.uid);
  },

  openFocused(index: number | null): void {
    if (index === null) return;

    const item = sortedLibraryItems.value[index];

    if (item) previewEngine.open(item);
  },
});

onBeforeUnmount(function () {
  previewEngine.controller.close();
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
      this.parentUid = props.currentFolder;

      this.submit();
    },

    submit(): void {
      this.post(store.url(), {
        invalidateCacheTags: ["library"],

        onSuccess() {
          newFolderDialog.hide();
        },
      });
    },
  },
});

// endregion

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

    if (this.uploadForm.processing && this.uploadForm.clientId === id) {
      this.uploadForm.cancel();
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
    this.uploadForm.handleSubmit();
  },

  addFiles(files: globalThis.File[], folderPaths: string[][]): void {
    for (const file of files) {
      this.enqueue(file, upload.dropzone?.engine?.getFolderPath(file) ?? []);
    }

    for (const path of folderPaths) {
      this.enqueue(null, path);
    }

    upload.dropzone?.engine?.clearFiles();
    this.uploadForm.handleSubmit();
  },

  enqueue(file: globalThis.File | null, folderPath: string[]): void {
    const type = file?.type.split("/")[0];
    const icon = file ? (type === "image" || type === "video" || type === "audio" ? type : "file") : "folder";
    const item: LibraryUploadItem = {
      id: Array
          .from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
            return byte
                .toString(16)
                .padStart(2, "0");
          })
          .join(""),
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

  uploadForm: uploadFiles,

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

// region --- Folder navigation ----------------------------------------------------------------------------------------
const folders = reactive({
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
  expandedNodeUids: useLocalPreference<string[]>(
      "library.expanded-folder-uids",
      props.folderPath.map(function (folder) {
        return folder.uid;
      }),
      function (value): value is string[] {
        return Array.isArray(value) && value.every(function (uid) {
          return typeof uid === "string";
        });
      },
  ),

  open(uid: string): void {
    previewEngine.controller.close();

    detailsSidebar.uid = null;

    selection.engine?.clear();

    router.get(libraryIndex.url({
      mergeQuery: {
        folder: uid === "/" ? null : uid,
        ...(props.isTrash
            ? {
              search: null,
            }
            : {}),
      },
    }), {}, {
      viewTransition: true,
    });
  },
});

const libraryRoute = computed(function () {
  return props.isTrash ? libraryTrash : libraryIndex;
});
const folderLoading = computed(function () {
  return props.items === undefined;
});
const libraryLoading = computed(function () {
  return folderLoading.value || searchLoading.value;
});
// endregion

// region --- File type filtering --------------------------------------------------------------------------------------
const fileTypes = reactive({
  page: usePage<{ config: { supportedFileFormats: Record<string, string[]> } }>(),
  selected: null as string[] | null,
  labels: {
    image: "Images",
    video: "Videos",
    audio: "Audio",
    document: "Documents",
  } as Record<string, string>,

  groupState(keys: string[]): boolean | "indeterminate" {
    const count = keys.filter(function (key) {
      return checkedFileTypeKeys.value.has(key);
    }).length;

    if (count === 0) return false;

    return count === keys.length ? true : "indeterminate";
  },

  setChecked(keys: string[], checked: boolean): void {
    const next = new Set(checkedFileTypeKeys.value);

    for (const key of keys) {
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
    }

    fileTypes.selected = next.size ? [...next] : null;
  },

  selectAll(): void {
    fileTypes.selected = null;
  },
});

const fileTypeGroups = computed(function () {
  return Object
      .entries(fileTypes.page.props.config.supportedFileFormats)
      .map(function ([type, extensions]) {
        return {
          type: type,
          label: fileTypes.labels[type] ?? type
              .charAt(0)
              .toUpperCase() + type.slice(1),
          formats: extensions.map(function (extension) {
            return ({
              key: `extension:${extension.toLowerCase()}`,
              label: extension.toUpperCase(),
            });
          }),
        };
      });
});
const checkedFileTypeKeys = computed(function () {
  return new Set(fileTypes.selected ?? []);
});
const items = computed(function () {
  const items = props.items ?? [];

  if (fileTypes.selected === null) return items;

  const selected = new Set(fileTypes.selected);

  return items.filter(function (item) {
    return selected.has(item.type === "folder" ? "folder" : `extension:${item.extension.toLowerCase()}`);
  });
});
// endregion

// region --- File search ----------------------------------------------------------------------------------------------
const fileSearch = reactive({
  active: true,
  delay: useTimeoutFn(function () {
    searchFiles.handleSubmit();
  }, 300, {
    immediate: false,
  }),

  clear(): void {
    searchFiles.search = "";
  },

  focus(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "f") {
      return;
    }

    const input = document.getElementById("library-search");

    if (!(input instanceof HTMLInputElement)) return;

    event.preventDefault();
    input.focus();
    input.select();
  },
});

const searchFiles = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: true,
    minimumLoadingDuration: 3000,
  },
  form: {
    search: props.search,

    handleSubmit(): void {
      if (this.processing) return;
      if (this.search.trim() === props.search) return;

      this.transform(function (data) {
        return {
          search: data.search.trim(),
        };
      });
      this.submit();
    },

    submit(): void {
      const submittedSearch = this.search.trim();

      this.get(libraryRoute.value.url({
        mergeQuery: {
          search: null,
        },
      }), {
        showProgress: false,
        only: ["items", "search"],
        preserveState: true,
        preserveScroll: true,
        replace: true,
        onError: toastFirstValidationError,

        onFinish: function () {
          if (fileSearch.active && !fileSearch.delay.isPending && searchFiles.search.trim() !== submittedSearch) {
            searchFiles.handleSubmit();
          }
        },
      });
    },
  },
});

useEventListener("keydown", fileSearch.focus);

const searchLoading = computed(function () {
  return fileSearch.delay.isPending || searchFiles.processing;
});

watch(function () {
  return searchFiles.search;
}, function () {
  searchFiles.cancel();
  fileSearch.delay.start();
});
onBeforeUnmount(function () {
  fileSearch.active = false;

  fileSearch.delay.stop();
  searchFiles.cancel();
});

// endregion

// region --- Sorting --------------------------------------------------------------------------------------------------
const sorting = reactive({
  update(sortBy: string, sortDirection: string): void {
    if (!["name", "type", "size", "created_at"].includes(sortBy) || !["asc", "desc"].includes(sortDirection)) {
      return;
    }

    router.push({
      url: libraryRoute.value.url({
        mergeQuery: {
          sortBy: sortBy,
          sortDirection: sortDirection,
        },
      }),

      props: function (pageProps) {
        return {
          ...pageProps,
          sortBy: sortBy,
          sortDirection: sortDirection,
        };
      },

      preserveState: true,
      preserveScroll: true,
    });
  },

  setField(value: unknown): void {
    if (typeof value !== "string") return;

    sorting.update(value, props.sortDirection);
  },

  setDirection(value: unknown): void {
    if (typeof value !== "string") return;

    sorting.update(props.sortBy, value);
  },
});

const sortedLibraryItems = computed(function () {
  const folders = sort(items.value.filter(function (item) {
    return item.type === "folder";
  }), {
    by: function (item) {
      return item.name;
    },

    direction: "asc",
  });
  const files = sort(items.value.filter(function (item) {
    return item.type !== "folder";
  }), {
    by: function (item) {
      return props.sortBy === "created_at" ? new Date(item.createdAt) : item[props.sortBy];
    },

    direction: props.sortDirection,
  });

  return [...folders, ...files];
});
// endregion

// region --- Thumbnail refresh ----------------------------------------------------------------------------------------
// TODO Replace entire flow with laravel reverb
const pendingThumbnails = reactive({
  hasPendingThumbnails: computed(function () {
    return sortedLibraryItems.value.some(function (item) {
      return item.thumbnailPending;
    });
  }),
  thumbnailPoll: usePoll(2000, {
    only: ["items"],
  }, {
    autoStart: false,
  }),

  startPolling(): void {
    onMounted(function () {
      if (pendingThumbnails.hasPendingThumbnails) {
        pendingThumbnails.thumbnailPoll.start();
      }
    });
    watch(function () {
      return pendingThumbnails.hasPendingThumbnails;
    }, function (pending) {
      return pending ? pendingThumbnails.thumbnailPoll.start() : pendingThumbnails.thumbnailPoll.stop();
    });
  },
});

pendingThumbnails.startPolling();

// endregion

// region --- Display preferences --------------------------------------------------------------------------------------
const libraryView = reactive({
  mode: useLocalPreference<"grid" | "table">("library.view-mode", "grid", function (value): value is "grid" | "table" {
    return value === "grid" || value === "table";
  }),
  gridSize: useLocalPreference<number[]>("library.grid-size", [10], function (value): value is number[] {
    return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 8 && value[0] <= 20;
  }),

  set(value: unknown): void {
    if (value === "grid" || value === "table") {
      libraryView.mode = value;
    }
  },
});

const tableSizing = reactive({
  steps: ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const,
  value: useLocalPreference<number[]>("library.table-size", [3], function (value): value is number[] {
    return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= 6;
  }),
});

const tableControlSize = computed(function () {
  return tableSizing.steps[tableSizing.value[0]] ?? "default";
});
const viewSize = computed({
  get: function () {
    return libraryView.mode === "grid" ? libraryView.gridSize : tableSizing.value;
  },

  set: function (value: number[]) {
    if (libraryView.mode === "grid") {
      libraryView.gridSize = value;
    } else {
      tableSizing.value = value;
    }
  },
});
const viewSpacing = reactive({
  mode: libraryView.mode,

  sync(): void {
    viewSpacing.mode = libraryView.mode;
  },
});

watch(function () {
  return libraryView.mode;
}, function () {
  if (!items.value.length) viewSpacing.sync();
});

// endregion

// region --- Item grid ------------------------------------------------------------------------------------------------
const thumbnails = reactive({
  loadedAnimatedUrl: null as string | null,
  activeThumbnailUid: null as string | null,
  canAnimateThumbnails: useMediaQuery("(hover: hover) and (prefers-reduced-motion: no-preference)"),

  show(item: LibraryItem, event: PointerEvent): void {
    if (!this.canAnimateThumbnails || event.pointerType === "touch" || !item.thumbnailAnimatedUrl) {
      return;
    }

    this.activeThumbnailUid = item.uid;
    this.loadedAnimatedUrl = null;
  },

  hide(): void {
    this.activeThumbnailUid = null;
    this.loadedAnimatedUrl = null;
  },
});

watch(function () {
  return thumbnails.canAnimateThumbnails;
}, function () {
  return thumbnails.hide();
});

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

    const items = sortedLibraryItems.value;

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
  const items = sortedLibraryItems.value;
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
    return sortedLibraryItems.value;
  },
  function () {
    return libraryView.gridSize[0];
  },
], function () {
  if (!itemGridElement.value) {
    itemGrid.unmount();
    thumbnails.hide();

    return;
  }

  itemGrid.sync();
}, {
  flush: "post",
});

const gridColumns = computed(function () {
  return itemGrid.state?.columns ?? 1;
});
// endregion

// region --- Item table -----------------------------------------------------------------------------------------------
const itemTable = reactive({
  component: useTemplateRef<InstanceType<typeof TableBody>>("libraryTableBody"),

  sortColumn(field: typeof props.sortBy): void {
    const direction = props.sortBy === field
        ? (props.sortDirection === "asc" ? "desc" : "asc")
        : props.sortDirection;

    sorting.update(field, direction);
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

const tableElement = computed(function () {
  return itemTable.component?.$el as HTMLElement | undefined;
});
// endregion

// region --- Details sidebar ------------------------------------------------------------------------------------------
const detailsSidebar = reactive({
  isOpen: useLocalPreference("library.details-sidebar-open", false, function (value): value is boolean {
    return typeof value === "boolean";
  }),
  uid: null as string | null,
  editing: false,

  toggle(): void {
    detailsSidebar.isOpen = !detailsSidebar.isOpen;
  },

  close(): void {
    detailsSidebar.isOpen = false;
  },

  show(index: number): void {
    detailsSidebar.uid = sortedLibraryItems.value[index]?.uid ?? null;
  },
});

const inspectedFile = computed(function () {
  return sortedLibraryItems.value.find(function (item) {
    return item.uid === detailsSidebar.uid;
  }) ?? null;
});
const detailsMetadata = computed(function (): Record<string, string | number> {
  const file = inspectedFile.value;

  if (!file) return {};

  return {
    Type: file.type
        .charAt(0)
        .toUpperCase() + file.type.slice(1),
    ...(file.type !== "folder"
        ? {
          Format: file.extension.toUpperCase() || file.mimeType,
          Size: file.sizeFormatted,
        }
        : {}),
    ...(file.dimensions
        ? {
          Dimensions: file.dimensions,
        }
        : {}),
    ...(file.durationFormatted
        ? {
          Duration: file.durationFormatted,
        }
        : {}),
    Created: file.createdAtFormatted,
  };
});
const detailsRenameName = computed(function () {
  return inspectedFile.value
      ? splitRenameFileName(inspectedFile.value)
      : {
        name: "",
        suffix: "",
      };
});
const renameInspectedFile = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: false,
  },
  form: {
    uid: "",
    name: "",

    handleSubmit(name: string | null | undefined): void {
      if (this.processing) return;

      const file = inspectedFile.value;

      if (props.isTrash || !file || `${name}${detailsRenameName.value.suffix}` === file.name) {
        return;
      }

      this.uid = file.uid;
      this.name = name ?? "";

      this.submit();
    },

    submit(): void {
      this.patch(FileController.update(this.uid).url, {
        invalidateCacheTags: ["library"],
        preserveScroll: true,
        preserveState: true,
        onError: toastFirstValidationError,
      });
    },
  },
});

watch(function () {
  return inspectedFile.value;
}, function () {
  detailsSidebar.editing = false;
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

    const uids = sortedLibraryItems.value.map(function (item) {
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
            return libraryView.mode === "grid" ? gridColumns.value ?? 1 : 1;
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

          onItemClick: function ({index}) {
            detailsSidebar.show(index);
          },

          onEnter: function ({state}) {
            previewEngine.openFocused(state.focused);
          },

          onFocusRequest: function ({index}) {
            detailsSidebar.show(index);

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

const selectedSizeFormatted = computed(function () {
  const selected = new Set(selection.uids);
  let size = items.value.reduce(function (total, item) {
    return total + (selected.has(item.uid) && item.type !== "folder" ? item.size : 0);
  }, 0);
  const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  let unit = 0;

  while (size >= 1000 && unit < units.length - 1) {
    size /= 1000;
    unit++;
  }
  return `${size.toFixed(1)} ${units[unit]}`;
});
const allSelected = computed(function () {
  return sortedLibraryItems.value.length > 0 && selection.uids.length === sortedLibraryItems.value.length;
});
const singleSelectedItem = computed(function () {
  if (selection.uids.length !== 1) return null;

  return items.value.find(function (item) {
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
    return sortedLibraryItems.value.map(function (item) {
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
watch([selectionElement, libraryLoading], async function ([container, loading], [, wasLoading]) {
  if (!container || loading) return;

  // The loading transition can still have the item area hidden during this watcher.
  await nextTick();

  if (selectionElement.value !== container || libraryLoading.value) {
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

// region --- Rename File ----------------------------------------------------------------------------------------------
const renameFileDialog = useInertiaHelperForm({
  config: {
    openable: true,
    minimumLoading: true,
  },
  form: {
    uid: "",
    name: "",
    newName: "",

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
      });
    },
  },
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
    if (props.isTrash || event.button !== 0 || !event.isPrimary || movingFiles.value) {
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
    if (movingFiles.value || targetUid === (props.currentFolder ?? "/") || uids.includes(targetUid)) {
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

  submit(uids: string[], targetUid: string): void {
    moveFiles.handleSubmit(uids, targetUid);
  },

  disableDestinations(nodes: LibraryFolderNode[], uids: string[]): LibraryFolderNode[] {
    return nodes.map(function (node) {
      return {
        ...node,
        selectionDisabled: !uids.length || !fileMove.canMove(uids, node.id),
        children: fileMove.disableDestinations(node.children, uids),
      };
    });
  },

  submitContext(node: Pick<LibraryFolderNode, "id">): void {
    if (!contextMenu.item || movingFiles.value) return;

    const uids = selection.uids.length ? [...selection.uids] : [contextMenu.item.uid];

    if (!fileMove.canMove(uids, node.id)) {
      toast.error("Choose a different destination folder.");

      return;
    }

    moveFiles.handleSubmit(uids, node.id);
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

const moveFiles = useInertiaHelperForm({
  config: {
    openable: false,
    minimumLoading: false,
  },
  form: {
    uids: [] as string[],
    destinationFolderUid: null as string | null,

    handleSubmit(uids: string[], targetUid: string): void {
      if (this.processing) return;
      if (!fileMove.canMove(uids, targetUid)) return;

      this.uids = [...uids];
      this.destinationFolderUid = targetUid === "/" ? null : targetUid;

      this.submit();
    },

    submit(): void {
      const count = this.uids.length;

      this.patch(FileController.move().url, {
        invalidateCacheTags: ["library"],
        only: ["items", "folders"],
        showProgress: false,
        preserveState: true,
        preserveScroll: true,

        onSuccess: function () {
          contextMenu.isOpen = false;

          toast.success(count === 1 ? "File moved." : "Files moved.");
        },

        onError: toastFirstValidationError,
      });
    },
  },
});
const movingFiles = computed(function () {
  return moveFiles.processing;
});
const moveFolderNodes = computed(function () {
  const uids = selection.uids.length ? [...selection.uids] : contextMenu.item ? [contextMenu.item.uid] : [];

  return fileMove.disableDestinations(folders.nodes.value, uids);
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
                    const item = sortedLibraryItems.value.find(function (file) {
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

        onDrop: fileMove.submit,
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

// region --- Context menu ---------------------------------------------------------------------------------------------
const contextMenu = reactive({
  item: null as LibraryItem | null,
  isOpen: false,
  moveDialogOpen: false,

  show(item: LibraryItem | null): void {
    contextMenu.item = item;
  },

  moveToFolder(node: Pick<LibraryFolderNode, "id">): void {
    fileMove.submitContext(node);

    contextMenu.moveDialogOpen = false;
  },

  confirmTrashDeletion(item: LibraryItem): void {
    if (selection.uids.length > 1 && selection.uids.includes(item.uid)) {
      purgeFilesAlertDialog.show({
        uids: [...selection.uids],
      });

      return;
    }

    purgeFileAlertDialog.show({
      uid: item.uid,
      name: item.name,
    });
  },

  restore(uid: string): void {
    restoreFiles.handleSubmit([uid]);
  },

  confirmDeletion(item: LibraryItem): void {
    deleteFileAlertDialog.show({
      uid: item.uid,
      name: item.name,
    });
  },
});

// endregion

// region --- File restoration -----------------------------------------------------------------------------------------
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
        onError: toastFirstValidationError,
      });
    },
  },
});
// endregion

// region --- Delete File ----------------------------------------------------------------------------------------------
const trashActionProcessing = computed(function () {
  return restoreFiles.processing || purgeFileAlertDialog.processing || purgeFilesAlertDialog.processing;
});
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
          return deleteFileAlertDialog.hide();
        },

        onError: toastFirstValidationError,
      });
    },
  },
});
// endregion

// region --- Delete Files ---------------------------------------------------------------------------------------------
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
          return deleteFilesAlertDialog.hide();
        },

        onError: function (errors) {
          const remainingUids = new Set(sortedLibraryItems.value.map(function (item) {
            return item.uid;
          }));

          deleteFilesAlertDialog.uids = deleteFilesAlertDialog.uids.filter(function (uid) {
            return remainingUids.has(uid);
          });

          toastFirstValidationError(errors);

          if (!deleteFilesAlertDialog.uids.length) {
            deleteFilesAlertDialog.hide();
          }
        },
      });
    },
  },
});
// endregion

// region --- Purge File -----------------------------------------------------------------------------------------------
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
          return purgeFileAlertDialog.hide();
        },

        onError: toastFirstValidationError,
      });
    },
  },
});
// endregion

// region --- Purge File -----------------------------------------------------------------------------------------------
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
          return purgeFilesAlertDialog.hide();
        },

        onError: function (errors) {
          const remainingUids = new Set(sortedLibraryItems.value.map(function (item) {
            return item.uid;
          }));

          purgeFilesAlertDialog.uids = purgeFilesAlertDialog.uids.filter(function (uid) {
            return remainingUids.has(uid);
          });

          toastFirstValidationError(errors);

          if (!purgeFilesAlertDialog.uids.length) {
            purgeFilesAlertDialog.hide();
          }
        },
      });
    },
  },
});
// endregion

// region --- Downloads ------------------------------------------------------------------------------------------------
const downloadFile = reactive({
  submit(item: LibraryItem, format: "original" | `${LibraryItem["resolutions"][number]["value"]}-${"source" | "png" | "jpg"}`): void {
    window.location.assign(FileController.download(item.uid, {
      query: {
        format: format,
      },
    }).url);
  },

  archive(uids: string[]): void {
    if (!uids.length) return;

    window.location.assign(FileController.downloadMultiple({
      query: {
        uids: uids,
      },
    }).url);
  },
});
// endregion

</script>

<template>

</template>

<style>
</style>
