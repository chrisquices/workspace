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
import type {VirtualizerEngine, VirtualizerItem, VirtualizerState} from "workspace-packages/ui-engines/virtualize";
import {Checkbox} from "workspace-packages/ui/checkbox";
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay} from "workspace-packages/ui/grid";
import {Avatar, AvatarFallback, AvatarImage} from "workspace-packages/ui/avatar";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type tableSizes} from "workspace-packages/ui/table";
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from "workspace-packages/ui/breadcrumb";
import FileName from "@/components/FileName.vue";
import FileController, {store} from "@/actions/App/Http/Controllers/FileController";
import {index as libraryIndex, trash as libraryTrash} from "@/actions/App/Http/Controllers/LibraryController";
import {mediaIcons} from "@/lib/media";
import {splitRenameFileName} from "@/lib/file-name";
import {useLocalPreference} from "@/lib/local-preferences";
import type {DownloadFormat, LibraryFilterPage, LibraryFolder, LibraryFolderNode, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";
import UploadController from "@/actions/App/Http/Controllers/UploadController";
import {Dropzone, DropzoneOverlay, DropzoneProvider} from "@/components/Dropzone";
import {UploadPanel} from "@/components/Upload";
import type {UploadFile} from "@/components/Upload";

const props = defineProps<{
  folders: LibraryFolder[]
  selectedFolder: LibraryFolder[]
  currentFolder: string | null
  breadcrumbs: BreadcrumbItemData[]
  items?: LibraryItem[]
  search: string
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
  isTrash: boolean
}>();

// region --- Preferences ----------------------------------------------------------------------------------------------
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
  expandedNodeUids: useLocalPreference("library.expanded-folder-uids", props.selectedFolder.map(function (folder) {
    return folder.uid;
  })),

  open(uid: string): void {
    router.get(libraryIndex.url({
      mergeQuery: {
        folder: uid === "/" ? null : uid,
        search: props.isTrash ? null : props.search || null,
      },
    }), {}, {
      viewTransition: true,
    });
  },
});

// endregion

// region --- Items ----------------------------------------------------------------------------------------------------
type LibraryGridItem = Pick<VirtualizerItem, "index" | "style"> & {
  item: LibraryItem;
};

const items = reactive({
  list: computed(function () {
    return props.items ?? [];
  }),
  isLoading: computed(function () {
    return props.items === undefined;
  }),
  grid: {
    element: null as HTMLElement | null,
    visible: computed(function (): LibraryGridItem[] {
      if (!items.virtualizer.state) {
        return items.list.slice(0, 1).map(function (item) {
          return {item, index: 0, style: {}};
        });
      }

      return items.virtualizer.state.items.flatMap(function (entry) {
        const item = items.list[entry.index];

        return item
          ? [{item, index: entry.index, style: entry.style}]
          : [];
      });
    }),
  },
  virtualizer: {
    engine: shallowRef<VirtualizerEngine | null>(null),
    element: null as HTMLElement | null,
    state: shallowRef<VirtualizerState | null>(null),

    unmount() {
      items.virtualizer?.engine?.destroy();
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
      this.parentUid = props.currentFolder;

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

// region --- Thumbnail Refresh ----------------------------------------------------------------------------------------
usePoll(2000, {
    only: ["items"],

    onBefore: function () {
        return props.items?.some(function (item) {
            return item.thumbnailPending;
        }) ?? false;
    },
});
// endregion

// region --- Animated Thumbnail ---------------------------------------------------------------------------------------
const animatedThumbnail = reactive({
    uid: null as string | null,
    enabled: useMediaQuery("(hover: hover) and (prefers-reduced-motion: no-preference)"),

    play(item: LibraryItem, event: PointerEvent): void {
        if (!this.enabled || event.pointerType === "touch" || !item.thumbnailAnimatedUrl) {
            return;
        }

        this.uid = item.uid;
    },

    stop(): void {
        this.uid = null;
    },
});

watch(function () {
    return animatedThumbnail.enabled;
}, function (enabled) {
    if (!enabled) animatedThumbnail.stop();
});
// endregion

// region --- Rename File Inline ---------------------------------------------------------------------------------------
const renameFileInline = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uid: "",
        name: "",

        handleSubmit(file: LibraryItem, name: string): void {
            if (this.processing) return;
            if (props.isTrash || name === splitRenameFileName(file).name) return;

            this.uid = file.uid;
            this.name = name;

            this.submit();
        },

        submit(): void {
            this.patch(FileController.update(this.uid).url, {
                invalidateCacheTags: ["library"],
                preserveScroll: true,
                preserveState: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
// endregion

// region --- Download File --------------------------------------------------------------------------------------------
const downloadFile = reactive({
  submit(uid: string, format: DownloadFormat): void {
    window.location.assign(FileController.download.url(uid, {
      query: {
        format: format,
      },
    }));
  },
});
// endregion

// region --- Download Files -------------------------------------------------------------------------------------------
const downloadFiles = reactive({
  submit(uids: string[]): void {
    if (!uids.length) return;

    window.location.assign(FileController.downloadMultiple.url({
      query: {
        uids: uids,
      },
    }));
  },
});
// endregion

// region --- Details Sidebar ------------------------------------------------------------------------------------------
const detailsSidebar = reactive({
    isOpen: useLocalPreference("library.details-sidebar-open"),
    uid: null as string | null,

    file: computed(function (): LibraryItem | null {
        return props.items?.find(function (item) {
            return item.uid === detailsSidebar.uid;
        }) ?? null;
    }),

    toggle(): void {
        detailsSidebar.isOpen = !detailsSidebar.isOpen;
    },

    close(): void {
        detailsSidebar.isOpen = false;
    },
});
// endregion

// region --- Filters --------------------------------------------------------------------------------------------------
const filters = reactive({
    page: usePage<LibraryFilterPage>(),
    search: props.search,
    sortBy: props.sortBy,
    sortDirection: props.sortDirection,
    types: [] as string[],

    apply(): void {
        searchFiles.handleSubmit();
    },

    sort(field: typeof props.sortBy): void {
        if (field === filters.sortBy) {
            filters.sortDirection = filters.sortDirection === "asc" ? "desc" : "asc";
        }

        filters.sortBy = field;
    },

    reset(): void {
        filters.search = "";
        filters.sortBy = "created_at";
        filters.sortDirection = "desc";
        filters.types = [];
    },
});

const searchFiles = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        handleSubmit(): void {
            if (this.processing) return;

            const types = new URLSearchParams(filters.page.url.split("?")[1]).getAll("types[]");

            if (filters.search.trim() === props.search
                && filters.sortBy === props.sortBy
                && filters.sortDirection === props.sortDirection
                && filters.types.join() === types.join()) {
                return;
            }

            this.transform(function () {
                return {
                    search: filters.search,
                    sortBy: filters.sortBy,
                    sortDirection: filters.sortDirection,
                    types: [...filters.types],
                };
            });

            this.submit();
        },

        submit(): void {
            const route = props.isTrash ? libraryTrash : libraryIndex;

            this.get(route.url({
                mergeQuery: {
                    search: null,
                    sortBy: null,
                    sortDirection: null,
                    types: null,
                },
            }), {
                only: ["items", "search", "sortBy", "sortDirection"],
                showProgress: false,
                preserveState: true,
                preserveScroll: true,
                replace: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

watch(function () {
    return filters.page.url;
}, function () {
    filters.search = props.search;
    filters.sortBy = props.sortBy;
    filters.sortDirection = props.sortDirection;
    filters.types = new URLSearchParams(filters.page.url.split("?")[1]).getAll("types[]");
}, {
    immediate: true,
});

watch([
    function () { return filters.search; },
    function () { return filters.sortBy; },
    function () { return filters.sortDirection; },
    function () { return [...filters.types]; },
], function ([search, sortBy, sortDirection, types], [previousSearch, previousSortBy, previousDirection, previousTypes], onCleanup) {
    searchFiles.cancel();

    const delay = search !== previousSearch
        && sortBy === previousSortBy
        && sortDirection === previousDirection
        && types.join() === previousTypes.join()
        ? 300
        : 0;
    const timeout = setTimeout(filters.apply, delay);

    onCleanup(function () {
        clearTimeout(timeout);
    });
});

onBeforeUnmount(function () {
    searchFiles.cancel();
});
// endregion

// region --- Move Files -----------------------------------------------------------------------------------------------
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
            if (!uids.length || props.isTrash) return;
            if (targetUid === (props.currentFolder ?? "/")) return;
            if (uids.includes(targetUid)) return;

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
                    toast.success(count === 1 ? "File moved." : "Files moved.");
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
</template>

<style scoped>
</style>
