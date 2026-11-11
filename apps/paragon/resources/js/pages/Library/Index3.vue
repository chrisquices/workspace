<script setup lang="ts">
import { router, usePage, usePoll, Link } from "@inertiajs/vue3";
import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Folder, Grid2X2, House, Maximize2, List, Info, RotateCcw, Search, Square, SquareCheck, Trash2, X, Plus, Files, ChevronDown, Filter, Minus, Image, Music, Video, Download, FolderInput, LibraryBig, Pencil, Scan, Upload } from "@lucide/vue";
import { computed, reactive, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, markRaw } from "vue";
import { toast } from "vue-sonner";
import { useEventListener, useTimeoutFn, useMediaQuery } from "@vueuse/core";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { createSelection } from "workspace-packages/ui-engines/selection";
import { sort } from "workspace-packages/utilities/sort";
import { createDroppable } from "workspace-packages/ui-engines/droppable";
import type { DroppableState } from "workspace-packages/ui-engines/droppable";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { ButtonGroup } from "workspace-packages/ui/button-group";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger, ContextMenuGroup, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger } from "workspace-packages/ui/context-menu";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuGroup } from "workspace-packages/ui/dropdown-menu";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "workspace-packages/ui/page";
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group";
import { Slider } from "workspace-packages/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { Input } from "workspace-packages/ui/input";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, EmptyContent } from "workspace-packages/ui/empty";
import { FileMetadata } from "workspace-packages/ui/file-metadata";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { createVirtualizer } from "workspace-packages/ui-engines/virtualize";
import type { VirtualizerEngine, VirtualizerState } from "workspace-packages/ui-engines/virtualize";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "workspace-packages/ui/breadcrumb";
import FileName from "@/components/FileName.vue";
import FileController, { store } from "@/actions/App/Http/Controllers/FileController";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";
import { usePreview, MediaPreview } from "@/components/Preview";
import { mediaIcons } from "@/lib/media";
import { splitRenameFileName } from "@/lib/file-name";
import { useLocalPreference } from "@/lib/local-preferences";
import type { LibraryFolder, LibraryFolderNode, LibraryItem } from "@/types/library";
import type { BreadcrumbItem as BreadcrumbItemData } from "@/types/navigation";
import UploadController from "@/actions/App/Http/Controllers/UploadController";
import { Dropzone, DropzoneOverlay, DropzoneProvider } from "@/components/Dropzone";
import { UploadPanel } from "@/components/Upload";
import type { UploadFile } from "@/components/Upload";

// region --- Types ----------------------------------------------------------------------------------------------------
type LibraryUploadItem = UploadFile & { file: globalThis.File | null, parentUid: string | null, folderPath: string[] };
type SortField = "name" | "type" | "size" | "created_at";
// endregion

// region --- Library --------------------------------------------------------------------------------------------------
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
const libraryRoute = computed(function () {
    return props.isTrash ? libraryTrash : libraryIndex;
});

onBeforeUnmount(function () {
    preview.close();
});

const folderNodes = computed(function () {
    return buildFolderNodes(props.folders);
});
const expandedFolderUids = computed(function () {
    return props.folderPath.map(function (folder) {
        return folder.uid;
    });
});

// region --- LibrarySidebar (inlined) ---------------------------------------------------------------------------------
const sidebarExpandedFolderUids = useLocalPreference<string[]>("library.expanded-folder-uids", expandedFolderUids.value, function (value): value is string[] {
    return Array.isArray(value) && value.every(function (uid) {
        return typeof uid === "string";
    });
});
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

function openNewFolder(): void {
    newFolderDialog.show();
}

// endregion

// region --- LibraryUploads (inlined) ---------------------------------------------------------------------------------
const dropzone = ref<InstanceType<typeof DropzoneProvider> | null>(null);
const uploadForm = useInertiaHelperForm({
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
                    uploadForm.file = null;

                    uploadForm.handleSubmit();
                },
            });
        },
    },
});
const upload = reactive({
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
            this.enqueue(file, dropzone.value?.engine?.getFolderPath(file) ?? []);
        }

        for (const path of folderPaths) {
            this.enqueue(null, path);
        }

        dropzone.value?.engine?.clearFiles();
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
            sizeFormatted: file ? dropzone.value?.engine?.getFileSize(file).sizeFormatted ?? `${file.size} B` : "Folder",
            icon: markRaw(mediaIcons[icon]),
            state: "queued",
            progress: 0,
        };

        this.files.push(item);
        this.pendingUploads.push(item);
    },

    uploadForm: uploadForm,
});

function openFilePicker(): void {
    dropzone.value?.openFilePicker();
}

function openFolderPicker(): void {
    dropzone.value?.openFolderPicker();
}

onBeforeUnmount(function () {
    upload.pendingUploads.length = 0;

    uploadForm.cancel();
});

// endregion

function folderUrl(uid: string): string {
    return libraryIndex.url({
        mergeQuery: {
            folder: uid === "/" ? null : uid,
            ...(props.isTrash
                ? {
                        search: null,
                    }
                : {}),
        },
    });
}

function openFolder(uid: string): void {
    preview.close();

    detailsUid.value = null;

    selection.value?.clear();

    router.get(folderUrl(uid), {}, {
        viewTransition: true,
    });
}

function handleLibraryNavigationShortcut(event: KeyboardEvent): void {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
        return;
    }

    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.defaultPrevented) {
        return;
    }

    const root = libraryRoot.value;
    const target = event.target;

    if (!root || !(target instanceof HTMLElement) || (target !== root.ownerDocument.body && !root.contains(target))) {
        return;
    }

    if (
        preview.isOpen || contextMenuOpen.value || target.isContentEditable
        || target.closest("input, textarea, select, [role=\"textbox\"], [role=\"searchbox\"], [role=\"combobox\"]")
        || target.closest("[role=\"dialog\"], [role=\"alertdialog\"], [role=\"menu\"]")
    ) {
        return;
    }

    if (event.key === "ArrowDown" && target !== selectionElement.value && !target.matches("[data-library-item]")) {
        return;
    }

    event.preventDefault();

    if (event.repeat) return;

    if (event.key === "ArrowDown") {
        openFocusedItem(selection.value?.getState().focused ?? null);

        return;
    }

    if (props.currentFolder) {
        openFolder(props.folderPath.at(-2)?.uid ?? "/");
    }
}

useEventListener("keydown", handleLibraryNavigationShortcut, {
    capture: true,
});

const folderPrefetch = useTimeoutFn(function (uid: string) {
    router.prefetch(folderUrl(uid), {}, {
        cacheTags: ["library"],
    });
}, 75, {
    immediate: false,
});

function folderHoverTarget(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element
        ? target.closest<HTMLElement>("[data-library-folder], [data-library-folder-tree] [data-tree-id]")
        : null;
}

function scheduleFolderPrefetch(event: PointerEvent): void {
    const folder = folderHoverTarget(event.target);

    if (!folder || event.buttons || folder === folderHoverTarget(event.relatedTarget)) {
        return;
    }

    const uid = folder.dataset.treeId ?? (props.isTrash ? undefined : folder.dataset.libraryFolder);

    if (uid) folderPrefetch.start(uid);
}

function cancelFolderPrefetch(event: PointerEvent): void {
    const folder = folderHoverTarget(event.target);

    if (folder && folder !== folderHoverTarget(event.relatedTarget)) {
        folderPrefetch.stop();
    }
}

const page = usePage<{ config: { supportedFileFormats: Record<string, string[]> } }>();
const selectedFileTypes = ref<string[] | null>(null);

// region --- FileTypeFilter (inlined) ---------------------------------------------------------------------------------
const fileTypeLabels: Record<string, string> = {
    image: "Images",
    video: "Videos",
    audio: "Audio",
    document: "Documents",
};
const fileTypeGroups = computed(function () {
    return Object
        .entries(page.props.config.supportedFileFormats)
        .map(function ([type, extensions]) {
            return {
                type: type,
                label: fileTypeLabels[type] ?? type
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
    return new Set(selectedFileTypes.value ?? []);
});

function fileTypeGroupState(keys: string[]): boolean | "indeterminate" {
    const count = keys.filter(function (key) {
        return checkedFileTypeKeys.value.has(key);
    }).length;

    if (count === 0) return false;

    return count === keys.length ? true : "indeterminate";
}

function setFileTypeChecked(keys: string[], checked: boolean): void {
    const next = new Set(checkedFileTypeKeys.value);

    for (const key of keys) {
        if (checked) {
            next.add(key);
        } else {
            next.delete(key);
        }
    }

    selectedFileTypes.value = next.size ? [...next] : null;
}

function setAllFileTypes(): void {
    selectedFileTypes.value = null;
}

// endregion

const items = computed(function () {
    const items = props.items ?? [];

    if (selectedFileTypes.value === null) return items;

    const selected = new Set(selectedFileTypes.value);

    return items.filter(function (item) {
        return selected.has(item.type === "folder" ? "folder" : `extension:${item.extension.toLowerCase()}`);
    });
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

// region --- Search ---------------------------------------------------------------------------------------------------
let searchActive = true;
const searchFilesForm = useInertiaHelperForm({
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
                    if (searchActive && !searchDelay.isPending.value && searchFilesForm.search.trim() !== submittedSearch) {
                        searchFilesForm.handleSubmit();
                    }
                },
            });
        },
    },
});

function clearSearch(): void {
    searchFilesForm.search = "";
}

function focusLibrarySearch(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "f") {
        return;
    }

    const input = document.getElementById("library-search");

    if (!(input instanceof HTMLInputElement)) return;

    event.preventDefault();
    input.focus();
    input.select();
}

useEventListener("keydown", focusLibrarySearch);

const searchDelay = useTimeoutFn(function () {
    searchFilesForm.handleSubmit();
}, 300, {
    immediate: false,
});
const searchLoading = computed(function () {
    return searchDelay.isPending.value || searchFilesForm.processing;
});

watch(function () {
    return searchFilesForm.search;
}, function () {
    searchFilesForm.cancel();
    searchDelay.start();
});
onBeforeUnmount(function () {
    searchActive = false;

    searchDelay.stop();
    searchFilesForm.cancel();
});

// endregion

// region --- Folder Loading -------------------------------------------------------------------------------------------
const folderLoading = computed(function () {
    return props.items === undefined;
});
const libraryLoading = computed(function () {
    return folderLoading.value || searchLoading.value;
});

// endregion

// region --- Sorting --------------------------------------------------------------------------------------------------
function updateSort(sortBy: string, sortDirection: string): void {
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
}

function setSortBy(value: unknown): void {
    if (typeof value !== "string") return;

    updateSort(value, props.sortDirection);
}

function setSortDirection(value: unknown): void {
    if (typeof value !== "string") return;

    updateSort(props.sortBy, value);
}

// endregion

// region --- Folder Actions -------------------------------------------------------------------------------------------
function buildFolderNodes(folders: LibraryFolder[]): LibraryFolderNode[] {
    return folders.map(function (folder) {
        return {
            id: folder.uid,
            label: folder.name,
            icon: folder.uid === "/" ? House : Folder,
            children: buildFolderNodes(folder.children),
        };
    });
}

// endregion

// region --- Pending Thumbnails ---------------------------------------------------------------------------------------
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

// region --- Selection ------------------------------------------------------------------------------------------------
const selection = shallowRef<ReturnType<typeof createSelection<string>> | null>(null);
const libraryView = useLocalPreference<"grid" | "table">("library.view-mode", "grid", function (value): value is "grid" | "table" {
    return value === "grid" || value === "table";
});
const gridSize = useLocalPreference<number[]>("library.grid-size", [10], function (value): value is number[] {
    return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 8 && value[0] <= 20;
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
        return libraryView.value === "grid" ? gridSize.value : tableSizing.value;
    },

    set: function (value: number[]) {
        if (libraryView.value === "grid") {
            gridSize.value = value;
        } else {
            tableSizing.value = value;
        }
    },
});
const viewPaddingMode = ref(libraryView.value);

function syncViewSpacing(): void {
    viewPaddingMode.value = libraryView.value;
}

watch(libraryView, function () {
    if (!items.value.length) syncViewSpacing();
});

function setLibraryView(value: unknown): void {
    if (value === "grid" || value === "table") {
        libraryView.value = value;
    }
}

// region --- ItemGrid (inlined) ---------------------------------------------------------------------------------------
const thumbnails = reactive({
    loadedAnimatedUrl: null as string | null,
    activeThumbnailUid: null as string | null,
    canAnimateThumbnails: useMediaQuery("(hover: hover) and (prefers-reduced-motion: no-preference)"),

    showAnimatedThumbnail(item: LibraryItem, event: PointerEvent): void {
        if (!this.canAnimateThumbnails || event.pointerType === "touch" || !item.thumbnailAnimatedUrl) {
            return;
        }

        this.activeThumbnailUid = item.uid;
        this.loadedAnimatedUrl = null;
    },

    hideAnimatedThumbnail(): void {
        this.activeThumbnailUid = null;
        this.loadedAnimatedUrl = null;
    },
});

watch(function () {
    return thumbnails.canAnimateThumbnails;
}, function () {
    return thumbnails.hideAnimatedThumbnail();
});

const itemGrid = shallowRef<InstanceType<typeof Grid> | null>(null);
const gridVirtualizer = shallowRef<VirtualizerEngine | null>(null);
const virtualGridState = shallowRef<VirtualizerState | null>(null);
let virtualizedGridElement: HTMLElement | null = null;
const visibleGridItems = computed(function () {
    const items = sortedLibraryItems.value;
    const rendered = virtualGridState.value?.items ?? items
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

function unmountGridVirtualizer(): void {
    gridVirtualizer.value?.destroy();

    gridVirtualizer.value = null;
    virtualGridState.value = null;
    virtualizedGridElement = null;
}

const itemGridElement = computed(function () {
    return itemGrid.value?.$el as HTMLElement | undefined;
});

function syncGridVirtualizer(): void {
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

    if (virtualizedGridElement === gridElement && gridVirtualizer.value) {
        gridVirtualizer.value.config.items = {
            count: items.length,
            getItemKey: getItemKey,
        };
        return;
    }

    unmountGridVirtualizer();

    virtualizedGridElement = gridElement;
    gridVirtualizer.value = createVirtualizer({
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
                    virtualGridState.value = state;
                },

                onError: function (error) {
                    toast.error(error.message);
                },
            },
        },
    });
}

async function focusVirtualGridItem(index: number): Promise<void> {
    const gridElement = itemGridElement.value;

    if (!gridElement || gridElement.querySelector(`[data-library-index="${index}"]`)) {
        return;
    }

    gridVirtualizer.value?.scrollToIndex(index);

    await new Promise<void>(function (resolve) {
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                resolve();
            });
        });
    });

    await nextTick();

    if (selection.value?.getState().focused !== index) {
        return;
    }

    itemGridElement.value
        ?.querySelector<HTMLElement>(`[data-library-index="${index}"]`)
        ?.focus();
}

onMounted(syncGridVirtualizer);
onBeforeUnmount(unmountGridVirtualizer);
watch([
    itemGridElement,
    function () {
        return sortedLibraryItems.value;
    },
    function () {
        return gridSize.value[0];
    },
], function () {
    if (!itemGridElement.value) {
        unmountGridVirtualizer();
        hideAnimatedThumbnail();

        return;
    }

    syncGridVirtualizer();
}, {
    flush: "post",
});

const gridColumns = computed(function () {
    return virtualGridState.value?.columns ?? 1;
});

function collectIndicesInRect(rect: SelectionRect): number[] {
    return gridVirtualizer.value?.getIndicesInRect(rect) ?? [];
}

function hideAnimatedThumbnail(): void {
    thumbnails.hideAnimatedThumbnail();
}

function focusItemFromCheckbox(event: MouseEvent): void {
    if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
        return;
    }

    event.currentTarget
        .closest<HTMLElement>("[data-library-item]")
        ?.focus({
            preventScroll: true,
        });
}

// endregion

// region --- ItemTable (inlined) --------------------------------------------------------------------------------------
const itemTable = shallowRef<InstanceType<typeof TableBody> | null>(null);
const tableElement = computed(function () {
    return itemTable.value?.$el as HTMLElement | undefined;
});

function sortTableColumn(field: SortField): void {
    const direction = props.sortBy === field
        ? (props.sortDirection === "asc" ? "desc" : "asc")
        : props.sortDirection;

    updateSort(field, direction);
}

function focusTableItemFromCheckbox(event: MouseEvent): void {
    if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
        return;
    }

    event.currentTarget
        .closest<HTMLElement>("[data-library-item]")
        ?.focus({
            preventScroll: true,
        });
}

// endregion

const selectionMarquee = shallowRef<SelectionRect | null>(null);
const selectedUids = ref<string[]>([]);
const detailsUid = ref<string | null>(null);

// region --- LibraryDetailsSidebar (inlined) --------------------------------------------------------------------------
const detailsSidebarOpen = useLocalPreference("library.details-sidebar-open", false, function (value): value is boolean {
    return typeof value === "boolean";
});

function toggleDetailsSidebar(): void {
    detailsSidebarOpen.value = !detailsSidebarOpen.value;
}

function closeDetailsSidebar(): void {
    detailsSidebarOpen.value = false;
}

const detailsMetadata = computed(function (): Record<string, string | number> {
    const file = selectedFile.value;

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
const detailsRenameEditing = ref(false);
const detailsRenameName = computed(function () {
    return selectedFile.value
        ? splitRenameFileName(selectedFile.value)
        : {
                name: "",
                suffix: "",
            };
});
const detailsRenameFileForm = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uid: "",
        name: "",

        handleSubmit(name: string | null | undefined): void {
            if (this.processing) return;

            const file = selectedFile.value;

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

// endregion

function showFileDetails(index: number): void {
    detailsUid.value = sortedLibraryItems.value[index]?.uid ?? null;
}

const selectedFile = computed(function () {
    return sortedLibraryItems.value.find(function (item) {
        return item.uid === detailsUid.value;
    }) ?? null;
});

watch(function () {
    return selectedFile.value;
}, function () {
    detailsRenameEditing.value = false;
});

const selectedSizeFormatted = computed(function () {
    const selected = new Set(selectedUids.value);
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
    return sortedLibraryItems.value.length > 0 && selectedUids.value.length === sortedLibraryItems.value.length;
});
const selectionElement = computed(function () {
    return libraryView.value === "grid"
        ? itemGridElement.value
        : tableElement.value;
});

function mountSelection(): void {
    if (!selectionElement.value) return;
    if (selection.value) return;

    const uids = sortedLibraryItems.value.map(function (item) {
        return item.uid;
    });

    selection.value = createSelection<string>({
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
                    return libraryView.value === "grid" ? gridColumns.value ?? 1 : 1;
                },
            },
            mode: "multi",
            marquee: {
                enabled: libraryView.value === "grid",

                collectIndicesInRect: function (rect) {
                    return collectIndicesInRect(rect) ?? [];
                },
            },
            events: {
                onChange: function (state) {
                    selectedUids.value = state.selected;
                    selectionMarquee.value = state.marquee;
                },

                onItemClick: function ({ index }) {
                    showFileDetails(index);
                },

                onEnter: function ({ state }) {
                    openFocusedItem(state.focused);
                },

                onFocusRequest: function ({ index }) {
                    showFileDetails(index);

                    if (libraryView.value === "grid") {
                        void focusVirtualGridItem(index);
                    }
                },
            },
        },
    });
}

function unmountSelection(): void {
    selection.value?.destroy();

    selection.value = null;
}

onMounted(mountSelection);
onBeforeUnmount(unmountSelection);
watch([
    function () {
        return sortedLibraryItems.value.map(function (item) {
            return item.uid;
        });
    },
    selectionElement,
], function ([uids, container]) {
    mountSelection();

    if (!selection.value) return;

    selection.value.setCollection(uids.length, function (index) {
        return uids[index];
    });
    selection.value.setElement(container ?? null);

    selection.value.config.marquee.enabled = libraryView.value === "grid";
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

    const { activeElement, body } = container.ownerDocument;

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
const renameSuffix = ref("");
const renameDialog = useInertiaHelperForm({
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
                    renameDialog.hide();
                },
            });
        },
    },
});

function openRenameDialog(item: LibraryItem): void {
    const { name, suffix } = splitRenameFileName(item);

    renameSuffix.value = suffix;

    renameDialog.clearErrors();
    renameDialog.show({
        uid: item.uid,
        name: name,
    });
}

async function focusRenameName(event: Event): Promise<void> {
    event.preventDefault();
    await nextTick();

    const input = document.getElementById("rename-file-name");

    if (!(input instanceof HTMLInputElement)) return;

    input.focus();
    input.select();
}

// endregion

// region --- File Actions ---------------------------------------------------------------------------------------------
function activateItem(index: number, event?: MouseEvent): void {
    selection.value?.handleItemClick(index, event);
}

function openFocusedItem(index: number | null): void {
    if (index === null) return;

    const item = sortedLibraryItems.value[index];

    if (item) showPreview(item);
}

// endregion

// region --- Move Files -----------------------------------------------------------------------------------------------
const libraryRoot = ref<HTMLElement | null>(null);
const fileDroppable = shallowRef<ReturnType<typeof createDroppable<string[], string>> | null>(null);
const fileDragState = shallowRef<DroppableState<string[], string> | null>(null);
const dragPreviewState = shallowRef<DroppableState<string[], string> | null>(null);
const draggedPreviews = shallowRef<LibraryItem[]>([]);
const moveFilesForm = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],
        destinationFolderUid: null as string | null,

        handleSubmit(uids: string[], targetUid: string): void {
            if (this.processing) return;
            if (!canMoveFiles(uids, targetUid)) return;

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
                    contextMenuOpen.value = false;

                    toast.success(count === 1 ? "File moved." : "Files moved.");
                },

                onError: toastFirstValidationError,
            });
        },
    },
});
const movingFiles = computed(function () {
    return moveFilesForm.processing;
});
const dropTargetCleanups: (() => void)[] = [];
let folderObserver: MutationObserver | null = null;
let suppressDragClick = false;

function resetDragClick(): void {
    suppressDragClick = false;
}

function preventDragClick(event: MouseEvent): void {
    if (!suppressDragClick) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    suppressDragClick = false;
}

function getDragFiles(event: PointerEvent): string[] | null {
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

    return selectedUids.value.includes(uid)
        ? [
                uid,
                ...selectedUids.value.filter(function (selectedUid) {
                    return selectedUid !== uid;
                }),
            ]
        : [uid];
}

function canMoveFiles(uids: string[], targetUid: string): boolean {
    if (movingFiles.value || targetUid === (props.currentFolder ?? "/") || uids.includes(targetUid)) {
        return false;
    }

    const pending = [...props.folders];

    while (pending.length) {
        const folder = pending.pop()!;

        if (uids.includes(folder.uid) && containsFolder(folder.children, targetUid)) {
            return false;
        }

        pending.push(...folder.children);
    }
    return true;
}

function containsFolder(folders: LibraryFolder[], uid: string): boolean {
    return folders.some(function (folder) {
        return folder.uid === uid || containsFolder(folder.children, uid);
    });
}

function moveFiles(uids: string[], targetUid: string): void {
    moveFilesForm.handleSubmit(uids, targetUid);
}

const moveFolderNodes = computed(function () {
    const uids = selectedUids.value.length ? [...selectedUids.value] : contextItem.value ? [contextItem.value.uid] : [];

    return disableMoveDestinations(folderNodes.value, uids);
});

function disableMoveDestinations(nodes: LibraryFolderNode[], uids: string[]): LibraryFolderNode[] {
    return nodes.map(function (node) {
        return {
            ...node,
            selectionDisabled: !uids.length || !canMoveFiles(uids, node.id),
            children: disableMoveDestinations(node.children, uids),
        };
    });
}

function moveContextItems(node: { id: string }): void {
    if (!contextItem.value || movingFiles.value) return;

    const uids = selectedUids.value.length ? [...selectedUids.value] : [contextItem.value.uid];

    if (!canMoveFiles(uids, node.id)) {
        toast.error("Choose a different destination folder.");

        return;
    }

    moveFilesForm.handleSubmit(uids, node.id);
}

function refreshDropTargets(): void {
    dropTargetCleanups
        .splice(0)
        .forEach(function (cleanup) {
            cleanup();
        });

    if (!libraryRoot.value || !fileDroppable.value) return;

    libraryRoot.value
        .querySelectorAll<HTMLElement>("[data-library-folder], [data-tree-id]")
        .forEach(function (element) {
            const uid = element.dataset.libraryFolder ?? element.dataset.treeId;

            if (!uid) return;

            dropTargetCleanups.push(fileDroppable.value!.registerTarget(element, uid));
        });
}

onMounted(function () {
    if (!libraryRoot.value) return;

    fileDroppable.value = createDroppable<string[], string>({
        element: libraryRoot.value,
        config: {
            getPayload: getDragFiles,
            canDrop: canMoveFiles,
            events: {
                onChange: function (state) {
                    if (state.dragging) {
                        if (!fileDragState.value?.dragging) {
                            draggedPreviews.value = (state.payload ?? [])
                                .slice(0, 3)
                                .flatMap(function (uid) {
                                    const item = sortedLibraryItems.value.find(function (file) {
                                        return file.uid === uid;
                                    });

                                    return item ? [item] : [];
                                });
                        }

                        dragPreviewState.value = state;
                        suppressDragClick = true;
                    }

                    fileDragState.value = state;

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

                onDrop: moveFiles,
            },
        },
    });

    refreshDropTargets();

    folderObserver = new MutationObserver(refreshDropTargets);

    folderObserver.observe(libraryRoot.value, {
        childList: true,
        subtree: true,
    });
});
onBeforeUnmount(function () {
    folderObserver?.disconnect();
    dropTargetCleanups
        .splice(0)
        .forEach(function (cleanup) {
            cleanup();
        });
    fileDroppable.value?.destroy();

    fileDroppable.value = null;
});

// endregion

// region --- Preview --------------------------------------------------------------------------------------------------
const preview = usePreview();
const contextItem = ref<LibraryItem | null>(null);
const contextMenuOpen = ref(false);

function showContextMenu(item: LibraryItem | null): void {
    contextItem.value = item;
}

function showPreview(item: LibraryItem) {
    if (item.type === "folder") {
        if (!props.isTrash) openFolder(item.uid);

        return;
    }

    hideAnimatedThumbnail();
    preview.open(function () {
        return sortedLibraryItems.value.filter(function (file): file is LibraryItem & { type: Exclude<LibraryItem["type"], "folder"> } {
            return file.type !== "folder";
        });
    }, item.uid);
}

// endregion

// region --- Trash Actions --------------------------------------------------------------------------------------------
const restoreFilesForm = useInertiaHelperForm({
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
const deleteFileActionLabel = computed(function () {
    return props.isTrash ? "Delete permanently" : "Move to Trash";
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
            const route = props.isTrash ? FileController.purge : FileController.deleteMethod;

            this.delete(route(this.uid).url, {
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
const singleSelectedItem = computed(function () {
    if (selectedUids.value.length !== 1) return null;

    return items.value.find(function (item) {
        return item.uid === selectedUids.value[0];
    }) ?? null;
});
const trashActionProcessing = computed(function () {
    return restoreFilesForm.processing || deleteFileAlertDialog.processing || deleteMultipleFilesAlertDialog.processing;
});
// endregion

// region --- Delete Multiple Files ------------------------------------------------------------------------------------
// Keep the confirmation count visible while the form resets during its closing fade.
const deleteMultipleCount = ref(0);
const deleteMultipleFilesAlertDialog = useInertiaHelperForm({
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
            const route = props.isTrash ? FileController.purgeMultiple() : FileController.deleteMultiple();

            this.delete(route.url, {
                invalidateCacheTags: ["library"],
                only: ["items", "folders"],
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    return deleteMultipleFilesAlertDialog.hide();
                },

                onError: function (errors) {
                    const remainingUids = new Set(sortedLibraryItems.value.map(function (item) {
                        return item.uid;
                    }));

                    deleteMultipleFilesAlertDialog.uids = deleteMultipleFilesAlertDialog.uids.filter(function (uid) {
                        return remainingUids.has(uid);
                    });

                    toastFirstValidationError(errors);

                    if (deleteMultipleFilesAlertDialog.uids.length) {
                        deleteMultipleCount.value = deleteMultipleFilesAlertDialog.uids.length;
                    } else {
                        deleteMultipleFilesAlertDialog.hide();
                    }
                },
            });
        },
    },
});

function showDeleteMultipleFilesAlertDialog(): void {
    if (deleteMultipleFilesAlertDialog.processing || !selectedUids.value.length) {
        return;
    }

    const uids = [...selectedUids.value];

    deleteMultipleCount.value = uids.length;

    deleteMultipleFilesAlertDialog.clearErrors();
    deleteMultipleFilesAlertDialog.show({
        uids: uids,
    });
}

// endregion

// region --- Download File --------------------------------------------------------------------------------------------
const downloadFile = reactive({
    submit(item: LibraryItem, format: "original" | `${LibraryItem["resolutions"][number]["value"]}-${"source" | "png" | "jpg"}`): void {
        window.location.assign(FileController.download(item.uid, {
            query: {
                format: format,
            },
        }).url);
    },
});

function downloadArchive(uids: string[]): void {
    if (!uids.length) return;

    window.location.assign(FileController.downloadMultiple({
        query: {
            uids: uids,
        },
    }).url);
}

// endregion

// endregion

// region --- ItemContextMenu (inlined) --------------------------------------------------------------------------------
const moveDialogOpen = ref(false);

function moveItemsToFolder(node: { id: string }): void {
    moveContextItems(node);

    moveDialogOpen.value = false;
}

function confirmTrashDeletion(item: LibraryItem): void {
    if (selectedUids.value.length > 1 && selectedUids.value.includes(item.uid)) {
        showDeleteMultipleFilesAlertDialog();

        return;
    }

    confirmContextFileDeletion(item);
}

function restoreContextFile(uid: string): void {
    restoreFilesForm.handleSubmit([uid]);
}

function confirmContextFileDeletion(item: LibraryItem): void {
    deleteFileAlertDialog.show({
        uid: item.uid,
        name: item.name,
    });
}
// endregion

</script>

<template>
    <Head :title="props.isTrash ? 'Trash' : 'Library'" />

    <div ref="libraryRoot" class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-primary [&_[data-drop-active]]:ring-inset" @click.capture="preventDragClick"
         @pointerdown.capture="resetDragClick" @pointerover="scheduleFolderPrefetch" @pointerout="cancelFolderPrefetch" @dragstart.prevent>

        <!-- Dragged files -->
        <Transition enter-active-class="transition-[opacity,scale] duration-400 ease-out" enter-from-class="opacity-0 scale-90" enter-to-class="opacity-100 scale-100"
                    leave-active-class="transition-[opacity,scale] duration-100 ease-in motion-reduce:transition-none" leave-from-class="opacity-100 scale-100" leave-to-class="opacity-0 scale-95">
            <div v-if="fileDragState?.dragging && dragPreviewState?.point" class="pointer-events-none fixed z-50 w-28 translate-x-5 translate-y-5" :style="{left: `${dragPreviewState.point.x}px`, top: `${dragPreviewState.point.y}px`}">
                <div class="relative size-28">
                    <div v-for="(item, index) in draggedPreviews" :key="item.uid" :class="[
                        'absolute inset-0 overflow-hidden rounded-xl border border-border bg-surface-muted shadow-xl',
                        {'ring-2 ring-primary': index === 0 && dragPreviewState.canDropHere},
                    ]" :style="{zIndex: 3 - index, transform: `translate(${index * 7}px, ${index * -6}px) rotate(${index * 6}deg)`}">
                        <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" class="size-full object-cover" draggable="false">
                        <div v-else class="flex size-full items-center justify-center text-foreground-muted">
                            <component :is="mediaIcons[item.type]" class="size-10" />
                        </div>

                        <div v-if="index === 0" class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-2 pt-6 pb-2 text-white">
                            <span class="block truncate text-xs font-medium">{{ item.name }}</span>
                        </div>
                    </div>

                    <!-- Dragged file count -->
                    <Badge v-if="(dragPreviewState.payload?.length ?? 0) > 1" size="sm" class="absolute -top-2 -left-2 z-10 shadow-md">
                        {{ dragPreviewState.payload?.length }}
                    </Badge>
                </div>

                <!-- Move here -->
                <Badge v-if="dragPreviewState.canDropHere" size="sm" class="mt-2 shadow-md">
                    Move here
                </Badge>
            </div>
        </Transition>

        <!-- Library sidebar -->
        <Sidebar size="default" class="shrink-0 border-r border-border" collapsible="none">
            <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
                <h1 class="font-semibold tracking-wide">Library</h1>

                <!-- New -->
                <DropdownMenu>
                    <DropdownMenuTrigger as-child :disabled="props.isTrash">

                        <!-- New -->
                        <Button type="button" variant="ghost" size="icon" :disabled="props.isTrash" title="New" aria-label="New">
                            <Plus />
                            <span class="sr-only">New</span>
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end">

                        <!-- New Folder -->
                        <DropdownMenuItem @select="openNewFolder()">
                            <FolderPlus />
                            New Folder
                        </DropdownMenuItem>

                        <!-- Upload File -->
                        <DropdownMenuItem @select="openFilePicker()">
                            <FileUp />
                            Upload File
                        </DropdownMenuItem>

                        <!-- Upload Folder -->
                        <DropdownMenuItem @select="openFolderPicker()">
                            <FolderUp />
                            Upload Folder
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarHeader>

            <!-- Library content -->
            <SidebarContent data-library-folder-tree>

                <!-- Library folders -->
                <Tree v-model:expanded-ids="sidebarExpandedFolderUids" :data="folderNodes" :selected-id="props.isTrash ? undefined : props.currentFolder ?? '/'" @activate="openFolder($event.id)" />
            </SidebarContent>

            <!-- Trash navigation -->
            <SidebarFooter>

                <!-- Trash -->
                <Button :as="Link" type="button" :href="libraryTrash({query: {sortBy: props.sortBy, sortDirection: props.sortDirection}})" view-transition prefetch cache-tags="library" :variant="props.isTrash ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" title="Trash" aria-label="Trash">
                    <Trash2 />
                    <span>Trash</span>
                </Button>
            </SidebarFooter>
        </Sidebar>

        <!-- Library Dropzone -->
        <DropzoneProvider v-if="!props.isTrash" ref="dropzone"
                          @files-added="(files, folderPaths) => upload.addFiles(files, folderPaths)" @error="error => toast.error(error.message)">
            <DropzoneOverlay>
                <Dropzone />
            </DropzoneOverlay>
        </DropzoneProvider>

        <!-- Upload Panel -->
        <UploadPanel v-if="upload.files.length" :files="upload.files" @cancel="upload.cancel($event)" @retry="upload.retry($event)" />
        <div class="relative flex min-h-0 min-w-0 flex-1 flex-col">

            <!-- Library browser -->
            <Page class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

                <!-- Library -->
                <PageSection class="min-h-0 flex-1 gap-0 mb-0 overflow-hidden sm:gap-0 sm:mb-0">
                    <PageSectionHeading class="relative shrink-0 px-4 py-4 pb-4 sm:flex-wrap h-auto!">
                        <PageSectionHeadingTitle as="div" class="h-auto min-w-0">{{ props.breadcrumbs.at(-1)?.title }}</PageSectionHeadingTitle>
                        <PageSectionHeadingActions class="contents">
                            <div class="flex items-center gap-4">

                                <!-- Search files -->
                                <InputGroup class="w-64">
                                    <InputGroupAddon align="inline-start">
                                        <Search />
                                    </InputGroupAddon>

                                    <InputGroupInput id="library-search" type="search" v-model="searchFilesForm.search" placeholder="Search files..." maxlength="255" />
                                </InputGroup>

                                <!-- Details -->
                                <Tooltip>
                                    <TooltipTrigger as-child>

                                        <!-- Details -->
                                        <Button type="button" variant="secondary" size="icon-xs" title="Details" aria-label="Details" @click.exact="toggleDetailsSidebar()">
                                            <Info />
                                            <span class="sr-only">Details</span>
                                        </Button>
                                    </TooltipTrigger>

                                    <TooltipContent>Details</TooltipContent>
                                </Tooltip>
                            </div>

                            <!-- Library sorting -->
                            <div class="flex w-full basis-full items-center justify-start gap-4">

                                <!-- File types -->
                                <DropdownMenu>
                                    <DropdownMenuTrigger as-child>

                                        <!-- File types -->
                                        <Button type="button" variant="secondary" size="xs" title="File types" aria-label="File types">
                                            <Filter />
                                            <span class="sr-only">File types</span>
                                            <span>{{ selectedFileTypes === null ? 'All file types' : 'File types' }}</span>
                                            <ChevronDown />
                                        </Button>
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">

                                        <!-- All file types -->
                                        <DropdownMenuCheckboxItem :model-value="selectedFileTypes === null ? true : 'indeterminate'" @select.prevent @update:model-value="setAllFileTypes">
                                            <template v-if="selectedFileTypes?.length" #indicator-icon>
                                                <Minus />
                                            </template>
                                            <span>All file types</span>
                                        </DropdownMenuCheckboxItem>

                                        <!-- Folders -->
                                        <DropdownMenuCheckboxItem :model-value="checkedFileTypeKeys.has('folder')" @select.prevent @update:model-value="setFileTypeChecked(['folder'], $event)">
                                            <span>Folders</span>
                                        </DropdownMenuCheckboxItem>

                                        <!-- Format groups -->
                                        <DropdownMenuGroup v-for="group in fileTypeGroups" :key="group.type">

                                            <!-- Format category -->
                                            <DropdownMenuCheckboxItem :model-value="fileTypeGroupState(group.formats.map(format => format.key))" @select.prevent @update:model-value="setFileTypeChecked(group.formats.map(format => format.key), $event)">
                                                <template v-if="fileTypeGroupState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon>
                                                    <Minus />
                                                </template>
                                                {{ group.label }}
                                            </DropdownMenuCheckboxItem>

                                            <!-- File format -->
                                            <DropdownMenuCheckboxItem
                                                v-for="format in group.formats"
                                                :key="format.key"
                                                class="ml-4"
                                                :model-value="checkedFileTypeKeys.has(format.key)"
                                                @select.prevent
                                                @update:model-value="setFileTypeChecked([format.key], $event)">
                                                {{ format.label }}
                                            </DropdownMenuCheckboxItem>
                                        </DropdownMenuGroup>
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <!-- Sort -->
                                <Tooltip>
                                    <TooltipTrigger as-child>
                                        <span class="inline-flex">

                                            <!-- Sort -->
                                            <DropdownMenu>
                                                <DropdownMenuTrigger as-child>

                                                    <!-- Sort -->
                                                    <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" title="Sort" aria-label="Sort">
                                                        <ArrowUpDown />
                                                        <span class="sr-only">Sort</span>
                                                        <span>Sort by {{ {name: 'Name', type: 'Type', size: 'Size', created_at: 'Created'}[props.sortBy] }}</span>
                                                    </Button>
                                                </DropdownMenuTrigger>

                                                <DropdownMenuContent align="start" class="w-48">

                                                    <!-- Label -->
                                                    <DropdownMenuLabel>
                                                        Sort by
                                                    </DropdownMenuLabel>

                                                    <!-- Sort field -->
                                                    <DropdownMenuRadioGroup :model-value="props.sortBy" @update:model-value="setSortBy">
                                                        <DropdownMenuRadioItem value="name" @select.prevent>Name</DropdownMenuRadioItem>
                                                        <DropdownMenuRadioItem value="type" @select.prevent>Type</DropdownMenuRadioItem>
                                                        <DropdownMenuRadioItem value="size" @select.prevent>Size</DropdownMenuRadioItem>
                                                        <DropdownMenuRadioItem value="created_at" @select.prevent>Created</DropdownMenuRadioItem>
                                                    </DropdownMenuRadioGroup>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </span>
                                    </TooltipTrigger>

                                    <TooltipContent>Sort</TooltipContent>
                                </Tooltip>

                                <!-- Direction -->
                                <Tooltip>
                                    <TooltipTrigger as-child>

                                        <!-- Sort direction -->
                                        <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" title="Sort direction" aria-label="Sort direction" @click.exact="setSortDirection(props.sortDirection === 'asc' ? 'desc' : 'asc')">
                                            <ArrowDownAZ v-if="props.sortDirection === 'asc'" />
                                            <ArrowUpAZ v-else />
                                            <span class="sr-only">Sort direction</span>
                                            <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
                                        </Button>
                                    </TooltipTrigger>

                                    <TooltipContent>Direction</TooltipContent>
                                </Tooltip>

                                <!-- View mode -->
                                <Tooltip>
                                    <TooltipTrigger as-child>

                                        <!-- View mode -->
                                        <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" title="View mode" aria-label="View mode" @click.exact="setLibraryView(libraryView === 'grid' ? 'table' : 'grid')">
                                            <Grid2X2 v-if="libraryView === 'grid'" />
                                            <List v-else />
                                            <span class="sr-only">View mode</span>
                                            <span>{{ libraryView === 'grid' ? 'Grid' : 'Table' }}</span>
                                        </Button>
                                    </TooltipTrigger>

                                    <TooltipContent>View mode</TooltipContent>
                                </Tooltip>
                            </div>
                        </PageSectionHeadingActions>
                    </PageSectionHeading>

                    <PageSectionContent class="library-view-content flex-1 gap-0 overflow-hidden" :content-class="['pt-[2px] pb-2', {'px-4': viewPaddingMode === 'grid'}]">

                        <!-- Library area actions -->
                        <ContextMenu v-model:open="contextMenuOpen">
                            <ContextMenuTrigger as-child>
                                <div class="relative flex flex-1 flex-col" @contextmenu.capture="showContextMenu(null)">

                                    <!-- Library loading -->
                                    <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                                leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                                        <div v-if="libraryLoading" class="pointer-events-none absolute inset-0 z-10 overflow-hidden">

                                            <!-- Dot loader -->
                                            <DotLoader view-box="0 0 780 780" preserveAspectRatio="xMidYMid slice" :label="folderLoading ? 'Loading files' : 'Searching files'" start-at-edge />
                                        </div>
                                    </Transition>

                                    <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                                leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                                        <div v-show="!libraryLoading" class="flex min-w-0 flex-1 flex-col" :inert="libraryLoading">

                                            <!-- The Library is empty -->
                                            <Empty v-if="!items.length && !props.search && !props.items?.length">
                                                <EmptyHeader>
                                                    <EmptyMedia>
                                                        <Trash2 v-if="props.isTrash" class="size-10" />
                                                        <Image v-else class="size-10" />
                                                    </EmptyMedia>

                                                    <EmptyTitle>{{ props.isTrash ? 'Trash is empty' : props.currentFolder ? 'The folder is empty' : 'The library is empty' }}</EmptyTitle>
                                                    <EmptyDescription v-if="!props.isTrash">Upload files to get started</EmptyDescription>
                                                </EmptyHeader>

                                                <EmptyContent v-if="!props.isTrash" class="max-w-none flex-row justify-center">

                                                    <!-- New Folder -->
                                                    <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="newFolderDialog.show()">
                                                        <Plus />
                                                        <span>New Folder</span>
                                                    </Button>

                                                    <!-- Upload Files -->
                                                    <Button type="button" variant="primary" size="default" title="Upload Files" aria-label="Upload Files" @click.exact="openFilePicker">
                                                        <Upload />
                                                        <span>Upload Files</span>
                                                    </Button>
                                                </EmptyContent>
                                            </Empty>

                                            <!-- No files found -->
                                            <Empty v-if="!items.length && (props.search || props.items?.length)">
                                                <EmptyHeader>
                                                    <EmptyMedia>
                                                        <Search class="size-10" />
                                                    </EmptyMedia>

                                                    <EmptyTitle>No files found</EmptyTitle>
                                                    <EmptyDescription>{{ props.search && !(selectedFileTypes !== null) ? `Nothing matches “${props.search}” in this folder.` : 'No files match the current filters.' }}</EmptyDescription>
                                                </EmptyHeader>

                                                <EmptyContent v-if="Boolean(searchFilesForm.search)">

                                                    <!-- Clear search -->
                                                    <Button type="button" variant="secondary" size="default" title="Clear search" aria-label="Clear search" @click.exact="clearSearch">
                                                        <span>Clear search</span>
                                                    </Button>
                                                </EmptyContent>
                                            </Empty>

                                            <!-- Library view transition -->
                                            <Transition
                                                mode="out-in"
                                                enter-active-class="transition-opacity duration-160 ease-out motion-reduce:transition-none"
                                                enter-from-class="opacity-0"
                                                enter-to-class="opacity-100"
                                                leave-active-class="pointer-events-none transition-opacity duration-120 ease-in motion-reduce:transition-none"
                                                leave-from-class="opacity-100"
                                                leave-to-class="opacity-0"
                                                @before-enter="syncViewSpacing">

                                                <!-- Library files -->
                                                <Grid v-if="items.length && libraryView === 'grid'" ref="itemGrid" key="grid" as="ul" :item-size="`${gridSize[0]}rem`" class="relative flex-1 content-start select-none" :style="virtualGridState?.containerStyle" tabindex="0">
                                                    <GridItem v-for="{item, index, style} in visibleGridItems" :style="style" :data-library-index="index" data-library-item :data-library-file="item.uid" :data-library-folder="item.type === 'folder' ? item.uid : undefined" :key="item.uid" as="li" role="button" tabindex="0"
                                                              class="group/grid-item relative" @contextmenu="showContextMenu(item)" interactive
                                                              :selected="selectedUids.includes(item.uid) || detailsUid === item.uid"
                                                              @pointerenter="thumbnails.showAnimatedThumbnail(item, $event)" @pointerleave="thumbnails.hideAnimatedThumbnail()"
                                                              @click="activateItem(index, $event)" @dblclick="showPreview(item)">

                                                        <!-- File preview -->
                                                        <GridItemContent>

                                                            <!-- Thumbnail -->
                                                            <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" decoding="async" width="500" height="500"
                                                                 class="size-full object-cover" draggable="false" loading="lazy">

                                                            <!-- Thumbnail Animated (if available) -->
                                                            <img
                                                                v-if="!item.thumbnailPending && thumbnails.canAnimateThumbnails && thumbnails.activeThumbnailUid === item.uid && item.thumbnailAnimatedUrl"
                                                                :key="item.thumbnailAnimatedUrl"
                                                                :src="item.thumbnailAnimatedUrl"
                                                                alt=""
                                                                decoding="async"
                                                                :class="[
                                                                    'pointer-events-none absolute inset-0 size-full object-cover',
                                                                    { 'opacity-0': thumbnails.loadedAnimatedUrl !== item.thumbnailAnimatedUrl },
                                                                ]"
                                                                draggable="false"
                                                                @load="() => { if (thumbnails.activeThumbnailUid === item.uid) {
                                                                    thumbnails.loadedAnimatedUrl = item.thumbnailAnimatedUrl;
                                                                } }"
                                                                @error="() => { if (thumbnails.activeThumbnailUid === item.uid) {
                                                                    thumbnails.hideAnimatedThumbnail();
                                                                } }">

                                                            <!-- Fallback Thumbnail -->
                                                            <div v-if="!item.thumbnailUrl || item.thumbnailPending" class="flex size-full items-center justify-center bg-surface-muted text-foreground-muted">

                                                                <!-- Thumbnail loading -->
                                                                <DotLoader v-if="item.thumbnailPending" label="Generating thumbnail" />
                                                                <div v-else class="relative flex size-28 items-center justify-center">

                                                                    <!-- Type Icon -->
                                                                    <component :is="mediaIcons[item.type]" class="size-10" />
                                                                </div>
                                                            </div>
                                                        </GridItemContent>

                                                        <!-- File selection and duration -->
                                                        <GridItemOverlay class="pointer-events-none">

                                                            <!-- Media Duration -->
                                                            <Badge v-if="item.durationFormatted" variant="ghost" class="absolute left-2 top-2">
                                                                {{ item.durationFormatted }}
                                                            </Badge>

                                                            <!-- Selection Checkbox -->
                                                            <Checkbox :model-value="selectedUids.includes(item.uid)" :class="[
                                                                'pointer-events-auto absolute top-3 right-3 size-5 rounded-full transition-all duration-200',
                                                                {'opacity-75': selectedUids.length > 0},
                                                                {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !selectedUids.length},
                                                            ]" @click.stop="focusItemFromCheckbox" @dblclick.stop @update:model-value="selection?.toggle(index)" />
                                                        </GridItemOverlay>

                                                        <!-- Filename -->
                                                        <GridItemLabel class="flex items-center gap-2 w-full" truncate>
                                                            <Folder v-if="item.type === 'folder'" class="size-3 shrink-0" />
                                                            <Image v-if="item.type === 'image'" class="size-3 shrink-0" />
                                                            <Video v-if="item.type === 'video'" class="size-3 shrink-0" />
                                                            <Music v-if="item.type === 'audio'" class="size-3 shrink-0" />
                                                            <FileName class="w-full" optimize>{{ item.name }}</FileName>
                                                        </GridItemLabel>
                                                    </GridItem>
                                                </Grid>

                                                <!-- Library table -->
                                                <Table v-else-if="items.length && libraryView === 'table'" key="table">
                                                    <TableHeader>
                                                        <TableRow>

                                                            <!-- Selection -->
                                                            <TableHead :size="tableControlSize" class="w-10">

                                                                <!-- Select all -->
                                                                <Checkbox :model-value="allSelected" @update:model-value="allSelected ? selection?.clear() : selection?.selectAll()" />
                                                            </TableHead>

                                                            <!-- Name -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'name'" :sort-direction="props.sortDirection" @click="sortTableColumn('name')">
                                                                Name
                                                            </TableHead>

                                                            <!-- Type -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'type'" :sort-direction="props.sortDirection" @click="sortTableColumn('type')">
                                                                Type
                                                            </TableHead>

                                                            <!-- Size -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'size'" :sort-direction="props.sortDirection" @click="sortTableColumn('size')">
                                                                Size
                                                            </TableHead>

                                                            <!-- Created -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'created_at'" :sort-direction="props.sortDirection" @click="sortTableColumn('created_at')">
                                                                Created
                                                            </TableHead>
                                                        </TableRow>
                                                    </TableHeader>

                                                    <TableBody ref="itemTable" tabindex="0">

                                                        <!-- Files -->
                                                        <TableRow v-for="(item, index) in sortedLibraryItems" :key="item.uid" :data-library-index="index" data-library-item :data-library-file="item.uid" :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0"
                                                                  :data-state="selectedUids.includes(item.uid) || detailsUid === item.uid ? 'selected' : undefined" class="cursor-pointer" @contextmenu="showContextMenu(item)" @click="activateItem(index, $event)"
                                                                  @dblclick="showPreview(item)">

                                                            <!-- Selection -->
                                                            <TableCell :size="tableControlSize">

                                                                <!-- Select file -->
                                                                <Checkbox :model-value="selectedUids.includes(item.uid)" @click.stop="focusTableItemFromCheckbox" @dblclick.stop @update:model-value="selection?.toggle(index)" />
                                                            </TableCell>

                                                            <!-- Name -->
                                                            <TableCell :size="tableControlSize" class="max-w-80">
                                                                <div class="flex min-w-0 items-center gap-2">

                                                                    <!-- File thumbnail -->
                                                                    <Avatar class="rounded-[4px]">
                                                                        <AvatarImage v-if="!item.thumbnailPending && item.thumbnailUrl" :src="item.thumbnailUrl" :alt="item.name" />
                                                                        <AvatarFallback>
                                                                            <component :is="mediaIcons[item.type]" class="size-4" />
                                                                        </AvatarFallback>
                                                                    </Avatar>

                                                                    <FileName class="min-w-0 flex-1" optimize>{{ item.name }}</FileName>
                                                                </div>
                                                            </TableCell>

                                                            <!-- Type -->
                                                            <TableCell :size="tableControlSize" class="capitalize">
                                                                {{ item.type }}
                                                            </TableCell>

                                                            <!-- Size -->
                                                            <TableCell :size="tableControlSize" class="whitespace-nowrap">
                                                                {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                                                            </TableCell>

                                                            <!-- Created -->
                                                            <TableCell :size="tableControlSize" class="whitespace-nowrap">
                                                                {{ item.createdAtFormatted }}
                                                            </TableCell>
                                                        </TableRow>
                                                    </TableBody>
                                                </Table>
                                            </Transition>

                                            <div v-if="selectionMarquee" class="pointer-events-none absolute z-30 border border-primary bg-primary/15" :style="{left: `${selectionMarquee.x}px`, top: `${selectionMarquee.y}px`, width: `${selectionMarquee.width}px`, height: `${selectionMarquee.height}px`}" />
                                        </div>
                                    </Transition>
                                </div>
                            </ContextMenuTrigger>

                            <ContextMenuContent class="w-56" @close-auto-focus="event => { if (moveDialogOpen || renameDialog.isOpen || deleteFileAlertDialog.isOpen || deleteMultipleFilesAlertDialog.isOpen) {
                                event.preventDefault();
                            } }">

                                <!-- Labels -->
                                <ContextMenuLabelContainer v-if="contextItem">

                                    <!-- Label -->
                                    <ContextMenuLabel v-if="props.isTrash || !selectedUids.length">
                                        <component :is="mediaIcons[contextItem.type]" />

                                        <!-- File name -->
                                        <TruncateMiddle>{{ contextItem.name }}</TruncateMiddle>
                                    </ContextMenuLabel>

                                    <!-- Label -->
                                    <ContextMenuLabel v-else>
                                        <Files />
                                        Selected ({{ selectedUids.length }}) files
                                    </ContextMenuLabel>
                                </ContextMenuLabelContainer>

                                <!-- Labels -->
                                <ContextMenuLabelContainer v-if="!contextItem">

                                    <!-- Label -->
                                    <ContextMenuLabel>
                                        <LibraryBig />
                                        {{ props.isTrash ? 'Trash' : 'Library Actions' }}
                                    </ContextMenuLabel>
                                </ContextMenuLabelContainer>

                                <!-- Preview -->
                                <ContextMenuItem v-if="contextItem && contextItem.type !== 'folder' && selectedUids.length <= 1" @select="showPreview(contextItem)">
                                    <Scan />
                                    Preview
                                </ContextMenuItem>

                                <!-- Trash action -->
                                <ContextMenuItem v-if="props.isTrash && (contextItem)" :disabled="trashActionProcessing" @select="restoreContextFile(contextItem.uid)">
                                    <RotateCcw />
                                    Restore
                                </ContextMenuItem>

                                <!-- Trash action -->
                                <ContextMenuItem v-if="props.isTrash && (contextItem)" :disabled="trashActionProcessing" @select="confirmTrashDeletion(contextItem)">
                                    <Trash2 />
                                    Delete permanently
                                </ContextMenuItem>

                                <!-- Rename -->
                                <ContextMenuItem v-if="!props.isTrash && (contextItem && !selectedUids.length)" @select="openRenameDialog(contextItem)">
                                    <Pencil />
                                    Rename
                                </ContextMenuItem>

                                <!-- Move to folder -->
                                <ContextMenuItem v-if="!props.isTrash && contextItem" :disabled="movingFiles" @select="moveDialogOpen = true">
                                    <FolderInput />
                                    Move to
                                </ContextMenuItem>

                                <!-- Download -->
                                <ContextMenuSub v-if="!props.isTrash && (contextItem && contextItem.type !== 'folder' && !selectedUids.length)">
                                    <ContextMenuSubTrigger>
                                        <Download />
                                        Download
                                    </ContextMenuSubTrigger>

                                    <!-- Download Menu -->
                                    <ContextMenuSubContent class="w-80">

                                        <!-- Download Menu - Source -->
                                        <ContextMenuItem @select="downloadFile.submit(contextItem, 'original')">
                                            <component :is="mediaIcons[contextItem.type]" />
                                            Source
                                            <template v-if="contextItem.dimensions">
                                                &nbsp; · &nbsp;
                                                {{ contextItem.dimensions }}
                                            </template>
                                            &nbsp; · &nbsp;
                                            {{ contextItem.extension.toUpperCase() }}
                                        </ContextMenuItem>

                                        <!-- Separator -->
                                        <ContextMenuSeparator v-if="contextItem.resolutions.length" />

                                        <!-- Download Menu - Variants -->
                                        <ContextMenuItem v-for="resolution in contextItem.resolutions" :key="`${resolution.value}-source`"
                                                         @select="downloadFile.submit(contextItem, `${resolution.value}-source`)">
                                            <Image />
                                            {{ resolution.value.toUpperCase() }}
                                            &nbsp; · &nbsp;
                                            {{ resolution.width }} × {{ resolution.height }}
                                            &nbsp; · &nbsp;
                                            {{ contextItem.extension.toUpperCase() }}
                                        </ContextMenuItem>

                                        <ContextMenuGroup v-if="contextItem.resolutions.length && !['jpg', 'jpeg'].includes(contextItem.extension.toLowerCase())">

                                            <!-- Separator -->
                                            <ContextMenuSeparator />

                                            <!-- Label -->
                                            <ContextMenuLabel>
                                                <Image />
                                                JPG variants for max compatibility
                                            </ContextMenuLabel>

                                            <!-- Context Menu Item -->
                                            <ContextMenuItem v-for="resolution in contextItem.resolutions"
                                                             :key="`${resolution.value}-jpg`" @select="downloadFile.submit(contextItem, `${resolution.value}-jpg`)">
                                                <Image />
                                                {{ resolution.value.toUpperCase() }}
                                                &nbsp; · &nbsp;
                                                {{ resolution.width }} × {{ resolution.height }}
                                                &nbsp; · &nbsp;
                                                JPG
                                            </ContextMenuItem>
                                        </ContextMenuGroup>
                                    </ContextMenuSubContent>
                                </ContextMenuSub>

                                <!-- Download ZIP -->
                                <ContextMenuItem v-if="!props.isTrash && (contextItem && (selectedUids.length || contextItem.type === 'folder'))" @select="downloadArchive(selectedUids.length ? selectedUids : [contextItem.uid])">
                                    <Download />
                                    Download ({{ selectedUids.length || 1 }})
                                </ContextMenuItem>

                                <!-- Move to Trash -->
                                <ContextMenuItem v-if="!props.isTrash && (contextItem && !selectedUids.length)" :disabled="deleteFileAlertDialog.processing" @select="confirmContextFileDeletion(contextItem)">
                                    <Trash2 />
                                    Move to Trash
                                </ContextMenuItem>

                                <!-- Move to Trash -->
                                <ContextMenuItem v-if="!props.isTrash && (contextItem && selectedUids.length)" :disabled="deleteMultipleFilesAlertDialog.processing" @select="showDeleteMultipleFilesAlertDialog()">
                                    <Trash2 />
                                    Move to Trash ({{ selectedUids.length }})
                                </ContextMenuItem>

                                <!-- New Folder -->
                                <ContextMenuItem v-if="!props.isTrash && (!contextItem)" @select="newFolderDialog.show()">
                                    <Plus />
                                    New Folder
                                </ContextMenuItem>
                            </ContextMenuContent>
                        </ContextMenu>
                    </PageSectionContent>
                </PageSection>
            </Page>

            <!-- Library status bar -->
            <footer class="relative z-10 flex h-topbar-height-xs shrink-0 items-center justify-end gap-4 px-4">

                <!-- Library path -->
                <!-- Library path -->
                <Breadcrumb>
                    <BreadcrumbList class="text-xs">
                        <template v-for="breadcrumb in props.breadcrumbs.slice(0, -1)" :key="String(breadcrumb.href)">

                            <!-- Parent folder -->
                            <BreadcrumbItem>
                                <BreadcrumbLink as-child>
                                    <Link :href="breadcrumb.href" view-transition prefetch cache-tags="library" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}">{{ breadcrumb.title }}</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>

                            <!-- Separator -->
                            <BreadcrumbSeparator />
                        </template>

                        <!-- Current folder -->
                        <BreadcrumbItem>
                            <BreadcrumbPage>{{ props.breadcrumbs.at(-1)?.title }}</BreadcrumbPage>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>

                <!-- Items -->
                <Tooltip>
                    <TooltipTrigger as-child>

                        <!-- Items -->
                        <Badge variant="ghost" size="default" class="ml-auto" role="status">
                            {{ items.length }} items
                        </Badge>
                    </TooltipTrigger>

                    <TooltipContent>Items</TooltipContent>
                </Tooltip>

                <!-- Item size -->
                <Tooltip>
                    <TooltipTrigger as-child>

                        <!-- Item size -->
                        <Badge as="div" variant="ghost" size="default" class="gap-2">
                            <Maximize2 />

                            <!-- Item size slider -->
                            <Slider size="sm" class="w-24" v-model="viewSize" :min="libraryView === 'grid' ? 8 : 0" :max="libraryView === 'grid' ? 20 : tableSizing.steps.length - 1" :step="1" />
                        </Badge>
                    </TooltipTrigger>

                    <TooltipContent>Item size</TooltipContent>
                </Tooltip>

                <!-- Floating selection toolbar -->
                <div v-if="selectedUids.length" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group">

                    <!-- Selection count -->
                    <span class="px-2 text-xs font-medium whitespace-nowrap" role="status">
                        {{ selectedUids.length }} of {{ items.length }} selected
                        <span class="mx-1">·</span>
                        {{ selectedSizeFormatted }}
                    </span>

                    <!-- Deselect All -->
                    <Button v-if="allSelected" type="button" variant="secondary" size="sm" title="Deselect All" aria-label="Deselect All" @click.exact="selection?.clear()">
                        <Square />
                        <span>Deselect All</span>
                    </Button>

                    <!-- Select All -->
                    <Button v-else type="button" variant="secondary" size="sm" title="Select All" aria-label="Select All" @click.exact="selection?.selectAll()">
                        <SquareCheck />
                        <span>Select All</span>
                    </Button>

                    <!-- Selected Media Actions -->
                    <ButtonGroup v-if="props.isTrash">

                        <!-- Restore -->
                        <Button type="button" variant="secondary" size="sm" :disabled="trashActionProcessing" title="Restore" aria-label="Restore" @click.exact="restoreFilesForm.handleSubmit(selectedUids)">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button v-if="singleSelectedItem" type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" title="Delete permanently" aria-label="Delete permanently" @click.exact="deleteFileAlertDialog.show({uid: singleSelectedItem.uid, name: singleSelectedItem.name})">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button v-else type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" title="Delete permanently" aria-label="Delete permanently" @click.exact="showDeleteMultipleFilesAlertDialog()">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Move selected files to Trash -->
                    <ButtonGroup v-else-if="!props.isTrash">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="sm" :disabled="deleteMultipleFilesAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash" @click.exact="showDeleteMultipleFilesAlertDialog()">
                            <Trash2 />
                            <span class="sm:not-sr-only">Move to Trash</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Clear Selection -->
                    <Button type="button" variant="ghost" size="icon-sm" title="Clear Selection" aria-label="Clear Selection" @click.exact="selection?.clear()">
                        <X />
                        <span class="sr-only">Clear Selection</span>
                    </Button>
                </div>
            </footer>
        </div>

        <!-- File details sidebar -->
        <!-- File details sidebar -->
        <Transition
            enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
            enter-from-class="w-0! opacity-0"
            enter-to-class="w-80 opacity-100"
            leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
            leave-from-class="w-80 opacity-100"
            leave-to-class="w-0! opacity-0">
            <div v-if="detailsSidebarOpen" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

                <!-- File details -->
                <Sidebar size="default" side="right" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border" collapsible="none">
                    <SidebarHeader class="flex-row items-center justify-end px-4">

                        <!-- Close details -->
                        <Button type="button" variant="ghost" size="icon-sm" title="Close details" aria-label="Close details" @click.exact="closeDetailsSidebar">
                            <X />
                            <span class="sr-only">Close details</span>
                        </Button>
                    </SidebarHeader>

                    <!-- Selected file information -->
                    <SidebarContent class="gap-4 p-4">
                        <template v-if="selectedFile">

                            <!-- Media preview -->
                            <MediaPreview
                                :key="selectedFile.uid"
                                :file="selectedFile"
                                :source="selectedFile.type === 'folder' ? '' : FileController.show(selectedFile.uid).url"
                                :player-id="`sidebar-${selectedFile.uid}`"
                                :interactive="false"
                                :autoplay="false"
                                class="aspect-[2/3] h-auto shrink-0 overflow-hidden rounded-lg" />

                            <!-- File name -->
                            <div class="flex min-w-0 items-center gap-2">

                                <!-- Editable file name -->
                                <Editable :key="selectedFile.uid + selectedFile.name" class="min-w-0 flex-1" :default-value="detailsRenameName.name" activation-mode="focus" :disabled="detailsRenameFileForm.processing" :readonly="props.isTrash" @update:state="detailsRenameEditing = $event === 'edit'" @submit="detailsRenameFileForm.handleSubmit">
                                    <EditableArea>
                                        <EditablePreview class="px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent">

                                            <!-- File name -->
                                            <TruncateMiddle optimize>{{ selectedFile.name }}</TruncateMiddle>
                                        </EditablePreview>

                                        <EditableInput class="bg-none! px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent!" :maxlength="255 - detailsRenameName.suffix.length" />
                                    </EditableArea>
                                </Editable>

                                <span v-if="detailsRenameEditing && detailsRenameName.suffix" class="shrink-0 text-sm text-foreground-muted">{{ detailsRenameName.suffix }}</span>
                            </div>

                            <!-- File metadata -->
                            <FileMetadata :metadata="detailsMetadata" />
                        </template>

                        <!-- No file selected -->
                        <Empty v-else class="p-4 md:p-4">
                            <EmptyHeader>
                                <EmptyMedia>
                                    <Files class="size-10" />
                                </EmptyMedia>

                                <EmptyTitle>No file selected</EmptyTitle>
                                <EmptyDescription>Select a file to view its details.</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    </SidebarContent>
                </Sidebar>
            </div>
        </Transition>
    </div>

    <!-- Confirm file deletion -->
    <AlertDialog
        :open="deleteFileAlertDialog.isOpen"
        :dismissible="!deleteFileAlertDialog.processing"
        :processing="deleteFileAlertDialog.processing"
        @update:open="open => { if (!deleteFileAlertDialog.processing) {
            deleteFileAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="flex min-w-0 items-center justify-center">
                    <span class="shrink-0">{{ deleteFileActionLabel }}&nbsp;</span>
                    <FileName class="min-w-0 max-w-56" optimize>"{{ deleteFileAlertDialog.name }}"?</FileName>
                </AlertDialogTitle>

                <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore this item from Trash.' }}</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Move to Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">

                    <!-- Confirm action -->
                    <Button type="button" variant="destructive" size="default" :loading="deleteFileAlertDialog.processing" :title="deleteFileActionLabel" :aria-label="deleteFileActionLabel">
                        <span class="sr-only">Confirm action</span>
                        <span>{{ deleteFileActionLabel }}</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="primary" :disabled="deleteFileAlertDialog.processing">
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    <!-- Confirm selected file deletion -->
    <AlertDialog
        :open="deleteMultipleFilesAlertDialog.isOpen"
        :dismissible="!deleteMultipleFilesAlertDialog.processing"
        :processing="deleteMultipleFilesAlertDialog.processing"
        @update:open="open => { if (!deleteMultipleFilesAlertDialog.processing) {
            deleteMultipleFilesAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{{ props.isTrash ? 'Permanently delete' : 'Move' }} {{ deleteMultipleCount }} selected {{ deleteMultipleCount === 1 ? 'item' : 'items' }}{{ props.isTrash ? '?' : ' to Trash?' }}</AlertDialogTitle>
                <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore these items from Trash.' }}</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Move to Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteMultipleFilesAlertDialog.handleSubmit()">

                    <!-- Confirm action -->
                    <Button type="button" variant="destructive" size="default" :loading="deleteMultipleFilesAlertDialog.processing" :title="deleteFileActionLabel" :aria-label="deleteFileActionLabel">
                        <Trash2 />
                        <span class="sr-only">Confirm action</span>
                        <span>{{ deleteFileActionLabel }}</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="outline" :disabled="deleteMultipleFilesAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    <!-- Rename -->
    <Dialog
        :open="renameDialog.isOpen"
        :dismissible="!renameDialog.processing"
        :processing="renameDialog.processing"
        @update:open="renameDialog.setOpen">
        <DialogContent @open-auto-focus="focusRenameName">
            <DialogHeader>
                <DialogTitle>Rename</DialogTitle>
            </DialogHeader>

            <div>
                <form id="rename-file-form" @submit.prevent="renameDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- File name -->
                        <Field orientation="vertical" :data-invalid="Boolean(renameDialog.errors.name)">
                            <FieldLabel for="rename-file-name">File name</FieldLabel>
                            <FieldContent>

                                <!-- File name -->
                                <InputGroup>
                                    <InputGroupInput id="rename-file-name" type="text" v-model="renameDialog.name" required :maxlength="255 - renameSuffix.length" :disabled="renameDialog.processing" />
                                    <InputGroupAddon v-if="renameSuffix" align="inline-end">{{ renameSuffix }}</InputGroupAddon>
                                </InputGroup>

                                <FieldError v-if="renameDialog.errors.name" :errors="[renameDialog.errors.name]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" :disabled="renameDialog.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameDialog.processing" :disabled="renameDialog.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- New Folder -->
    <Dialog
        :open="newFolderDialog.isOpen"
        :dismissible="!newFolderDialog.processing"
        :processing="newFolderDialog.processing"
        @update:open="newFolderDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>New Folder</DialogTitle>
            </DialogHeader>

            <div>
                <form id="new-folder-form" @submit.prevent="newFolderDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Folder Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(newFolderDialog.errors.name)">
                            <FieldLabel for="folder-name">Folder Name</FieldLabel>
                            <FieldContent>

                                <!-- Folder Name -->
                                <Input
                                    id="folder-name"
                                    type="text"
                                    v-model="newFolderDialog.name"
                                    required
                                    maxlength="255"
                                    :disabled="newFolderDialog.processing" />

                                <FieldError v-if="newFolderDialog.errors.name" :errors="[newFolderDialog.errors.name]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" :disabled="newFolderDialog.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-folder-form" variant="primary" size="default" :loading="newFolderDialog.processing" :disabled="newFolderDialog.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Move to folder -->
    <Dialog
        :open="moveDialogOpen"
        :dismissible="!movingFiles"
        :processing="movingFiles"
        @update:open="moveDialogOpen = $event">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Move to folder</DialogTitle>
            </DialogHeader>

            <div class="max-h-80 overflow-y-auto">

                <!-- Destination folders -->
                <Tree :data="moveFolderNodes" :default-expanded-ids="expandedFolderUids" :selected-id="props.currentFolder ?? '/'" @activate="moveItemsToFolder" />
            </div>
        </DialogContent>
    </Dialog>
</template>

<style>
@supports selector(:active-view-transition) {
    :root:active-view-transition .library-view-content {
        view-transition-name: library-content;
    }

    :root:has(.library-view-content)::view-transition-old(root) {
        display: none;
    }

    :root:has(.library-view-content)::view-transition-group(root),
  :root:has(.library-view-content)::view-transition-new(root) {
        animation: none;
    }

    ::view-transition-group(library-content) {
        animation-duration: 200ms;
    }
}

@media (prefers-reduced-motion: reduce) {
    :root:has(.library-view-content)::view-transition-group(*),
  :root:has(.library-view-content)::view-transition-old(*),
  :root:has(.library-view-content)::view-transition-new(*) {
        animation: none;
    }
}
</style>
