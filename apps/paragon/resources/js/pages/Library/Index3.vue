<script setup lang="ts">
import { router, usePage, usePoll, Link, Head } from "@inertiajs/vue3";
import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Folder, Grid2X2, House, Maximize2, List, Info, RotateCcw, Search, Square, SquareCheck, Trash2, X, Plus, Files, ChevronDown, Filter, Minus, Image, Music, Video, Download, FolderInput, FolderPlus, FileUp, FolderUp, LibraryBig, Pencil, Scan, Upload } from "@lucide/vue";
import { computed, reactive, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, markRaw } from "vue";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuGroup } from "workspace-packages/ui/dropdown-menu";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "workspace-packages/ui/page";
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group";
import { Slider } from "workspace-packages/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { Input } from "workspace-packages/ui/input";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "workspace-packages/ui/sidebar";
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
const filePreview = reactive({
    controller: usePreview(),

    open(item: LibraryItem) {
        if (item.type === "folder") {
            if (!props.isTrash) {
                folderNavigation.open(item.uid);
            }

            return;
        }

        thumbnails.hide();
        filePreview.controller.open(function () {
            return sortedLibraryItems.value.filter(function (file): file is LibraryItem & { type: Exclude<LibraryItem["type"], "folder"> } {
                return file.type !== "folder";
            });
        }, item.uid);
    },

    openFocused(index: number | null): void {
        if (index === null) return;

        const item = sortedLibraryItems.value[index];

        if (item) filePreview.open(item);
    },
});

onBeforeUnmount(function () {
    filePreview.controller.close();
});

// endregion

// region --- Folder creation ------------------------------------------------------------------------------------------
const createFolder = useInertiaHelperForm({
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
                    createFolder.hide();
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
const folderTree = reactive({
    buildNodes(folders: LibraryFolder[]): LibraryFolderNode[] {
        return folders.map(function (folder) {
            return {
                id: folder.uid,
                label: folder.name,
                icon: folder.uid === "/" ? House : Folder,
                children: folderTree.buildNodes(folder.children),
            };
        });
    },
});

const folderNodes = computed(function () {
    return folderTree.buildNodes(props.folders);
});
const expandedFolderUids = computed(function () {
    return props.folderPath.map(function (folder) {
        return folder.uid;
    });
});
const librarySidebar = reactive({
    expandedFolderUids: useLocalPreference<string[]>("library.expanded-folder-uids", expandedFolderUids.value, function (value): value is string[] {
        return Array.isArray(value) && value.every(function (uid) {
            return typeof uid === "string";
        });
    }),
});

const libraryRoute = computed(function () {
    return props.isTrash ? libraryTrash : libraryIndex;
});
const folderNavigation = reactive({
    url(uid: string): string {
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
    },

    open(uid: string): void {
        filePreview.controller.close();

        detailsSidebar.uid = null;

        selection.engine?.clear();

        router.get(folderNavigation.url(uid), {}, {
            viewTransition: true,
        });
    },

    handleShortcut(event: KeyboardEvent): void {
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
            filePreview.controller.isOpen || contextMenu.isOpen || target.isContentEditable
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
            filePreview.openFocused(selection.engine?.getState().focused ?? null);

            return;
        }

        if (props.currentFolder) {
            folderNavigation.open(props.folderPath.at(-2)?.uid ?? "/");
        }
    },
});

useEventListener("keydown", folderNavigation.handleShortcut, {
    capture: true,
});

const folderPrefetch = reactive({
    delay: useTimeoutFn(function (uid: string) {
        router.prefetch(folderNavigation.url(uid), {}, {
            cacheTags: ["library"],
        });
    }, 75, {
        immediate: false,
    }),

    target(target: EventTarget | null): HTMLElement | null {
        return target instanceof Element
            ? target.closest<HTMLElement>("[data-library-folder], [data-library-folder-tree] [data-tree-id]")
            : null;
    },

    schedule(event: PointerEvent): void {
        const folder = folderPrefetch.target(event.target);

        if (!folder || event.buttons || folder === folderPrefetch.target(event.relatedTarget)) {
            return;
        }

        const uid = folder.dataset.treeId ?? (props.isTrash ? undefined : folder.dataset.libraryFolder);

        if (uid) folderPrefetch.delay.start(uid);
    },

    cancel(event: PointerEvent): void {
        const folder = folderPrefetch.target(event.target);

        if (folder && folder !== folderPrefetch.target(event.relatedTarget)) {
            folderPrefetch.delay.stop();
        }
    },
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
type SortField = "name" | "type" | "size" | "created_at";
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

    sortColumn(field: SortField): void {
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

                    onItemClick: function ({ index }) {
                        detailsSidebar.show(index);
                    },

                    onEnter: function ({ state }) {
                        filePreview.openFocused(state.focused);
                    },

                    onFocusRequest: function ({ index }) {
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

// region --- File renaming --------------------------------------------------------------------------------------------
const renameFile = useInertiaHelperForm({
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
                    renameFile.hide();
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

    submitContext(node: { id: string }): void {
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

    return fileMove.disableDestinations(folderNodes.value, uids);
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

    moveToFolder(node: { id: string }): void {
        fileMove.submitContext(node);

        contextMenu.moveDialogOpen = false;
    },

    confirmTrashDeletion(item: LibraryItem): void {
        if (selection.uids.length > 1 && selection.uids.includes(item.uid)) {
            selectedFileDeletion.show();

            return;
        }

        contextMenu.confirmDeletion(item);
    },

    restore(uid: string): void {
        restoreFiles.handleSubmit([uid]);
    },

    confirmDeletion(item: LibraryItem): void {
        deleteFile.show({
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

// region --- File deletion --------------------------------------------------------------------------------------------
const deleteFileActionLabel = computed(function () {
    return props.isTrash ? "Delete permanently" : "Move to Trash";
});
const deleteFile = useInertiaHelperForm({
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
                    return deleteFile.hide();
                },

                onError: toastFirstValidationError,
            });
        },
    },
});

// Keep the confirmation count visible while the form resets during its closing fade.
const selectedFileDeletion = reactive({
    count: 0,

    show(): void {
        if (deleteSelectedFiles.processing || !selection.uids.length) {
            return;
        }

        const uids = [...selection.uids];

        selectedFileDeletion.count = uids.length;

        deleteSelectedFiles.clearErrors();
        deleteSelectedFiles.show({
            uids: uids,
        });
    },
});

const deleteSelectedFiles = useInertiaHelperForm({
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
                    return deleteSelectedFiles.hide();
                },

                onError: function (errors) {
                    const remainingUids = new Set(sortedLibraryItems.value.map(function (item) {
                        return item.uid;
                    }));

                    deleteSelectedFiles.uids = deleteSelectedFiles.uids.filter(function (uid) {
                        return remainingUids.has(uid);
                    });

                    toastFirstValidationError(errors);

                    if (deleteSelectedFiles.uids.length) {
                        selectedFileDeletion.count = deleteSelectedFiles.uids.length;
                    } else {
                        deleteSelectedFiles.hide();
                    }
                },
            });
        },
    },
});
const trashActionProcessing = computed(function () {
    return restoreFiles.processing || deleteFile.processing || deleteSelectedFiles.processing;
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
    <Head :title="props.isTrash ? 'Trash' : 'Library'" />

    <div ref="libraryRoot" class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-primary [&_[data-drop-active]]:ring-inset" @click.capture="fileMove.preventClick"
         @pointerdown.capture="fileMove.resetClick" @pointerover="folderPrefetch.schedule" @pointerout="folderPrefetch.cancel" @dragstart.prevent>

        <!-- Dragged files -->
        <Transition enter-active-class="transition-[opacity,scale] duration-400 ease-out" enter-from-class="opacity-0 scale-90" enter-to-class="opacity-100 scale-100"
                    leave-active-class="transition-[opacity,scale] duration-100 ease-in motion-reduce:transition-none" leave-from-class="opacity-100 scale-100" leave-to-class="opacity-0 scale-95">
            <div v-if="fileMove.state?.dragging && fileMove.previewState?.point" class="pointer-events-none fixed z-50 w-28 translate-x-5 translate-y-5" :style="{left: `${fileMove.previewState.point.x}px`, top: `${fileMove.previewState.point.y}px`}">
                <div class="relative size-28">
                    <div v-for="(item, index) in fileMove.previews" :key="item.uid" :class="[
                        'absolute inset-0 overflow-hidden rounded-xl border border-border bg-surface-muted shadow-xl',
                        {'ring-2 ring-primary': index === 0 && fileMove.previewState.canDropHere},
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
                    <Badge v-if="(fileMove.previewState.payload?.length ?? 0) > 1" size="sm" class="absolute -top-2 -left-2 z-10 shadow-md">
                        {{ fileMove.previewState.payload?.length }}
                    </Badge>
                </div>

                <!-- Move here -->
                <Badge v-if="fileMove.previewState.canDropHere" size="sm" class="mt-2 shadow-md">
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
                        <DropdownMenuItem @select="createFolder.show()">
                            <FolderPlus />
                            <span>New Folder</span>
                        </DropdownMenuItem>

                        <!-- Upload File -->
                        <DropdownMenuItem @select="upload.openFilePicker()">
                            <FileUp />
                            <span>Upload File</span>
                        </DropdownMenuItem>

                        <!-- Upload Folder -->
                        <DropdownMenuItem @select="upload.openFolderPicker()">
                            <FolderUp />
                            <span>Upload Folder</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarHeader>

            <!-- Library content -->
            <SidebarContent data-library-folder-tree>

                <!-- Library folders -->
                <Tree v-model:expanded-ids="librarySidebar.expandedFolderUids" :data="folderNodes" :selected-id="props.isTrash ? undefined : props.currentFolder ?? '/'" @activate="folderNavigation.open($event.id)" />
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
        <DropzoneProvider v-if="!props.isTrash" ref="libraryDropzone"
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

                                    <InputGroupInput id="library-search" type="search" v-model="searchFiles.search" placeholder="Search files..." maxlength="255" />
                                </InputGroup>

                                <!-- Details -->
                                <Tooltip>
                                    <TooltipTrigger as-child>

                                        <!-- Details -->
                                        <Button type="button" variant="secondary" size="icon-xs" title="Details" aria-label="Details" @click.exact="detailsSidebar.toggle()">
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
                                            <span>{{ fileTypes.selected === null ? 'All file types' : 'File types' }}</span>
                                            <ChevronDown />
                                        </Button>
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">

                                        <!-- All file types -->
                                        <DropdownMenuCheckboxItem :model-value="fileTypes.selected === null ? true : 'indeterminate'" @select.prevent @update:model-value="fileTypes.selectAll">
                                            <template v-if="fileTypes.selected?.length" #indicator-icon>
                                                <Minus />
                                            </template>
                                            <span>All file types</span>
                                        </DropdownMenuCheckboxItem>

                                        <!-- Folders -->
                                        <DropdownMenuCheckboxItem :model-value="checkedFileTypeKeys.has('folder')" @select.prevent @update:model-value="fileTypes.setChecked(['folder'], $event)">
                                            <span>Folders</span>
                                        </DropdownMenuCheckboxItem>

                                        <!-- Format groups -->
                                        <DropdownMenuGroup v-for="group in fileTypeGroups" :key="group.type">

                                            <!-- Format category -->
                                            <DropdownMenuCheckboxItem :model-value="fileTypes.groupState(group.formats.map(format => format.key))" @select.prevent @update:model-value="fileTypes.setChecked(group.formats.map(format => format.key), $event)">
                                                <template v-if="fileTypes.groupState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon>
                                                    <Minus />
                                                </template>
                                                <span class="sr-only" aria-hidden="true">Format category</span>
                                                <span>{{ group.label }}</span>
                                            </DropdownMenuCheckboxItem>

                                            <!-- File format -->
                                            <DropdownMenuCheckboxItem
                                                v-for="format in group.formats"
                                                :key="format.key"
                                                class="ml-4"
                                                :model-value="checkedFileTypeKeys.has(format.key)"
                                                @select.prevent
                                                @update:model-value="fileTypes.setChecked([format.key], $event)">
                                                <span class="sr-only" aria-hidden="true">File format</span>
                                                <span>{{ format.label }}</span>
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
                                                    <DropdownMenuRadioGroup :model-value="props.sortBy" @update:model-value="sorting.setField">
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
                                        <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" title="Sort direction" aria-label="Sort direction" @click.exact="sorting.setDirection(props.sortDirection === 'asc' ? 'desc' : 'asc')">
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
                                        <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" title="View mode" aria-label="View mode" @click.exact="libraryView.set(libraryView.mode === 'grid' ? 'table' : 'grid')">
                                            <Grid2X2 v-if="libraryView.mode === 'grid'" />
                                            <List v-else />
                                            <span class="sr-only">View mode</span>
                                            <span>{{ libraryView.mode === 'grid' ? 'Grid' : 'Table' }}</span>
                                        </Button>
                                    </TooltipTrigger>

                                    <TooltipContent>View mode</TooltipContent>
                                </Tooltip>
                            </div>
                        </PageSectionHeadingActions>
                    </PageSectionHeading>

                    <PageSectionContent class="library-view-content flex-1 gap-0 overflow-hidden" :content-class="['pt-[2px] pb-2', {'px-4': viewSpacing.mode === 'grid'}]">

                        <!-- Library area actions -->
                        <ContextMenu v-model:open="contextMenu.isOpen">
                            <ContextMenuTrigger as-child>
                                <div class="relative flex flex-1 flex-col" @contextmenu.capture="contextMenu.show(null)">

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
                                                    <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="createFolder.show()">
                                                        <Plus />
                                                        <span>New Folder</span>
                                                    </Button>

                                                    <!-- Upload Files -->
                                                    <Button type="button" variant="primary" size="default" title="Upload Files" aria-label="Upload Files" @click.exact="upload.openFilePicker">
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
                                                    <EmptyDescription>{{ props.search && !(fileTypes.selected !== null) ? `Nothing matches “${props.search}” in this folder.` : 'No files match the current filters.' }}</EmptyDescription>
                                                </EmptyHeader>

                                                <EmptyContent v-if="Boolean(searchFiles.search)">

                                                    <!-- Clear search -->
                                                    <Button type="button" variant="secondary" size="default" title="Clear search" aria-label="Clear search" @click.exact="fileSearch.clear">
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
                                                @before-enter="viewSpacing.sync">

                                                <!-- Library files -->
                                                <Grid v-if="items.length && libraryView.mode === 'grid'" ref="libraryGrid" key="grid" as="ul" :item-size="`${libraryView.gridSize[0]}rem`" class="relative flex-1 content-start select-none" :style="itemGrid.state?.containerStyle"
                                                      tabindex="0">
                                                    <GridItem v-for="{item, index, style} in visibleGridItems" :key="item.uid" as="li" class="group/grid-item relative" :style="style" interactive
                                                              :selected="selection.uids.includes(item.uid) || detailsSidebar.uid === item.uid" :data-library-index="index" data-library-item :data-library-file="item.uid"
                                                              :data-library-folder="item.type === 'folder' ? item.uid : undefined" role="button" tabindex="0"
                                                              @click.passive="selection.activate(index, $event)"
                                                              @dblclick="filePreview.open(item)" @contextmenu="contextMenu.show(item)"
                                                              @pointerenter="thumbnails.show(item, $event)" @pointerleave="thumbnails.hide()">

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
                                                                    thumbnails.hide();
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
                                                            <Checkbox :class="[
                                                                'pointer-events-auto absolute top-3 right-3 size-5 rounded-full transition-all duration-200',
                                                                {'opacity-75': selection.uids.length > 0},
                                                                {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !selection.uids.length},
                                                            ]" :model-value="selection.uids.includes(item.uid)" @click.stop="itemGrid.focusFromCheckbox" @dblclick.stop @update:model-value="selection.engine?.toggle(index)" />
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
                                                <Table v-else-if="items.length && libraryView.mode === 'table'" key="table">
                                                    <TableHeader>
                                                        <TableRow>

                                                            <!-- Selection -->
                                                            <TableHead :size="tableControlSize" class="w-10">

                                                                <!-- Select all -->
                                                                <Checkbox :model-value="allSelected" @update:model-value="allSelected ? selection.engine?.clear() : selection.engine?.selectAll()" />
                                                            </TableHead>

                                                            <!-- Name -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'name'" :sort-direction="props.sortDirection" @click.passive="itemTable.sortColumn('name')">
                                                                Name
                                                            </TableHead>

                                                            <!-- Type -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'type'" :sort-direction="props.sortDirection" @click.passive="itemTable.sortColumn('type')">
                                                                Type
                                                            </TableHead>

                                                            <!-- Size -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'size'" :sort-direction="props.sortDirection" @click.passive="itemTable.sortColumn('size')">
                                                                Size
                                                            </TableHead>

                                                            <!-- Created -->
                                                            <TableHead :size="tableControlSize" sortable :sorted="props.sortBy === 'created_at'" :sort-direction="props.sortDirection" @click.passive="itemTable.sortColumn('created_at')">
                                                                Created
                                                            </TableHead>
                                                        </TableRow>
                                                    </TableHeader>

                                                    <TableBody ref="libraryTableBody" tabindex="0">

                                                        <!-- Files -->
                                                        <TableRow v-for="(item, index) in sortedLibraryItems" :key="item.uid" class="cursor-pointer" :data-state="selection.uids.includes(item.uid) || detailsSidebar.uid === item.uid ? 'selected' : undefined" :data-library-index="index"
                                                                  data-library-item :data-library-file="item.uid"
                                                                  :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @click.passive="selection.activate(index, $event)" @dblclick="filePreview.open(item)"
                                                                  @contextmenu="contextMenu.show(item)">

                                                            <!-- Selection -->
                                                            <TableCell :size="tableControlSize">

                                                                <!-- Select file -->
                                                                <Checkbox :model-value="selection.uids.includes(item.uid)" @click.stop="itemTable.focusFromCheckbox" @dblclick.stop @update:model-value="selection.engine?.toggle(index)" />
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

                                            <div v-if="selection.marquee" class="pointer-events-none absolute z-30 border border-primary bg-primary/15" :style="{left: `${selection.marquee.x}px`, top: `${selection.marquee.y}px`, width: `${selection.marquee.width}px`, height: `${selection.marquee.height}px`}" />
                                        </div>
                                    </Transition>
                                </div>
                            </ContextMenuTrigger>

                            <ContextMenuContent class="w-56" @close-auto-focus="event => { if (contextMenu.moveDialogOpen || renameFile.isOpen || deleteFile.isOpen || deleteSelectedFiles.isOpen) {
                                event.preventDefault();
                            } }">

                                <!-- Labels -->
                                <ContextMenuLabelContainer v-if="contextMenu.item">

                                    <!-- Label -->
                                    <ContextMenuLabel v-if="props.isTrash || !selection.uids.length">
                                        <component :is="mediaIcons[contextMenu.item.type]" />

                                        <!-- File name -->
                                        <TruncateMiddle>{{ contextMenu.item.name }}</TruncateMiddle>
                                    </ContextMenuLabel>

                                    <!-- Label -->
                                    <ContextMenuLabel v-else>
                                        <Files />
                                        Selected ({{ selection.uids.length }}) files
                                    </ContextMenuLabel>
                                </ContextMenuLabelContainer>

                                <!-- Labels -->
                                <ContextMenuLabelContainer v-if="!contextMenu.item">

                                    <!-- Label -->
                                    <ContextMenuLabel>
                                        <LibraryBig />
                                        {{ props.isTrash ? 'Trash' : 'Library Actions' }}
                                    </ContextMenuLabel>
                                </ContextMenuLabelContainer>

                                <!-- Preview -->
                                <ContextMenuItem v-if="contextMenu.item && contextMenu.item.type !== 'folder' && selection.uids.length <= 1" @select="filePreview.open(contextMenu.item)">
                                    <Scan />
                                    <span>Preview</span>
                                </ContextMenuItem>

                                <!-- Restore -->
                                <ContextMenuItem v-if="props.isTrash && (contextMenu.item)" :disabled="trashActionProcessing" @select="contextMenu.restore(contextMenu.item.uid)">
                                    <RotateCcw />
                                    <span>Restore</span>
                                </ContextMenuItem>

                                <!-- Delete permanently -->
                                <ContextMenuItem v-if="props.isTrash && (contextMenu.item)" :disabled="trashActionProcessing" @select="contextMenu.confirmTrashDeletion(contextMenu.item)">
                                    <Trash2 />
                                    <span>Delete permanently</span>
                                </ContextMenuItem>

                                <!-- Rename 2 -->
                                <ContextMenuItem v-if="!props.isTrash && (contextMenu.item && !selection.uids.length)" @select="renameFile.show({uid: contextMenu.item.uid, name: contextMenu.item.name, newName: contextMenu.item.name})">
                                    <Pencil />
                                    <span>Rename 2</span>
                                </ContextMenuItem>

                                <!-- Move to -->
                                <ContextMenuItem v-if="!props.isTrash && contextMenu.item" :disabled="movingFiles" @select="contextMenu.moveDialogOpen = true">
                                    <FolderInput />
                                    <span>Move to</span>
                                </ContextMenuItem>

                                <!-- Download -->
                                <ContextMenuSub v-if="!props.isTrash && (contextMenu.item && contextMenu.item.type !== 'folder' && !selection.uids.length)">
                                    <ContextMenuSubTrigger>
                                        <Download />
                                        Download
                                    </ContextMenuSubTrigger>

                                    <!-- Download Menu -->
                                    <ContextMenuSubContent class="w-80">

                                        <!-- Source -->
                                        <ContextMenuItem @select="downloadFile.submit(contextMenu.item, 'original')">
                                            <span class="sr-only" aria-hidden="true">Source</span>
                                            <component :is="mediaIcons[contextMenu.item.type]" />
                                            <span>
                                                Source
                                                <template v-if="contextMenu.item.dimensions">&nbsp; · &nbsp;{{ contextMenu.item.dimensions }}</template>
                                                &nbsp; · &nbsp;{{ contextMenu.item.extension.toUpperCase() }}
                                            </span>
                                        </ContextMenuItem>

                                        <!-- Separator -->
                                        <ContextMenuSeparator v-if="contextMenu.item.resolutions.length" />

                                        <!-- Resolution -->
                                        <ContextMenuItem v-for="resolution in contextMenu.item.resolutions" :key="`${resolution.value}-source`" @select="downloadFile.submit(contextMenu.item, `${resolution.value}-source`)">
                                            <Image />
                                            <span class="sr-only">Resolution</span>
                                            <span>
                                                {{ resolution.value.toUpperCase() }}
                                                &nbsp; · &nbsp;
                                                {{ resolution.width }} × {{ resolution.height }}
                                                &nbsp; · &nbsp;
                                                {{ contextMenu.item.extension.toUpperCase() }}
                                            </span>
                                        </ContextMenuItem>

                                        <ContextMenuGroup v-if="contextMenu.item.resolutions.length && !['jpg', 'jpeg'].includes(contextMenu.item.extension.toLowerCase())">

                                            <!-- Separator -->
                                            <ContextMenuSeparator />

                                            <!-- Label -->
                                            <ContextMenuLabel>
                                                <Image />
                                                JPG variants for max compatibility
                                            </ContextMenuLabel>

                                            <!-- JPG -->
                                            <ContextMenuItem v-for="resolution in contextMenu.item.resolutions" :key="`${resolution.value}-jpg`" @select="downloadFile.submit(contextMenu.item, `${resolution.value}-jpg`)">
                                                <Image />
                                                <span class="sr-only" aria-hidden="true">JPG</span>
                                                <span>{{ resolution.value.toUpperCase() }} &nbsp; · &nbsp; {{ resolution.width }} × {{ resolution.height }} &nbsp; · &nbsp; JPG</span>
                                            </ContextMenuItem>
                                        </ContextMenuGroup>
                                    </ContextMenuSubContent>
                                </ContextMenuSub>

                                <!-- Download -->
                                <ContextMenuItem v-if="!props.isTrash && (contextMenu.item && (selection.uids.length || contextMenu.item.type === 'folder'))" @select="downloadFile.archive(selection.uids.length ? selection.uids : [contextMenu.item.uid])">
                                    <Download />
                                    <span class="sr-only" aria-hidden="true">Download</span>
                                    <span>Download ({{ selection.uids.length || 1 }})</span>
                                </ContextMenuItem>

                                <!-- Move to Trash -->
                                <ContextMenuItem v-if="!props.isTrash && (contextMenu.item && !selection.uids.length)" :disabled="deleteFile.processing" @select="contextMenu.confirmDeletion(contextMenu.item)">
                                    <Trash2 />
                                    <span>Move to Trash</span>
                                </ContextMenuItem>

                                <!-- Move to Trash -->
                                <ContextMenuItem v-if="!props.isTrash && (contextMenu.item && selection.uids.length)" :disabled="deleteSelectedFiles.processing" @select="selectedFileDeletion.show()">
                                    <Trash2 />
                                    <span class="sr-only" aria-hidden="true">Move to Trash</span>
                                    <span>Move to Trash ({{ selection.uids.length }})</span>
                                </ContextMenuItem>

                                <!-- New Folder -->
                                <ContextMenuItem v-if="!props.isTrash && (!contextMenu.item)" @select="createFolder.show()">
                                    <Plus />
                                    <span>New Folder</span>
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
                            <Slider size="sm" class="w-24" v-model="viewSize" :min="libraryView.mode === 'grid' ? 8 : 0" :max="libraryView.mode === 'grid' ? 20 : tableSizing.steps.length - 1" :step="1" />
                        </Badge>
                    </TooltipTrigger>

                    <TooltipContent>Item size</TooltipContent>
                </Tooltip>

                <!-- Floating selection toolbar -->
                <div v-if="selection.uids.length" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group">

                    <!-- Selection count -->
                    <span class="px-2 text-xs font-medium whitespace-nowrap" role="status">
                        {{ selection.uids.length }} of {{ items.length }} selected
                        <span class="mx-1">·</span>
                        {{ selectedSizeFormatted }}
                    </span>

                    <!-- Deselect All -->
                    <Button v-if="allSelected" type="button" variant="secondary" size="sm" title="Deselect All" aria-label="Deselect All" @click.exact="selection.engine?.clear()">
                        <Square />
                        <span>Deselect All</span>
                    </Button>

                    <!-- Select All -->
                    <Button v-else type="button" variant="secondary" size="sm" title="Select All" aria-label="Select All" @click.exact="selection.engine?.selectAll()">
                        <SquareCheck />
                        <span>Select All</span>
                    </Button>

                    <!-- Selected Media Actions -->
                    <ButtonGroup v-if="props.isTrash">

                        <!-- Restore -->
                        <Button type="button" variant="secondary" size="sm" :disabled="trashActionProcessing" title="Restore" aria-label="Restore" @click.exact="restoreFiles.handleSubmit(selection.uids)">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button v-if="singleSelectedItem" type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" title="Delete permanently" aria-label="Delete permanently" @click.exact="deleteFile.show({uid: singleSelectedItem.uid, name: singleSelectedItem.name})">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button v-else type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" title="Delete permanently" aria-label="Delete permanently" @click.exact="selectedFileDeletion.show()">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Move selected files to Trash -->
                    <ButtonGroup v-else-if="!props.isTrash">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="sm" :disabled="deleteSelectedFiles.processing" title="Move to Trash" aria-label="Move to Trash" @click.exact="selectedFileDeletion.show()">
                            <Trash2 />
                            <span class="sm:not-sr-only">Move to Trash</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Clear Selection -->
                    <Button type="button" variant="ghost" size="icon-sm" title="Clear Selection" aria-label="Clear Selection" @click.exact="selection.engine?.clear()">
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
            <div v-if="detailsSidebar.isOpen" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

                <!-- File details -->
                <Sidebar size="default" side="right" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border" collapsible="none">
                    <SidebarHeader class="flex-row items-center justify-end px-4">

                        <!-- Close details -->
                        <Button type="button" variant="ghost" size="icon-sm" title="Close details" aria-label="Close details" @click.exact="detailsSidebar.close">
                            <X />
                            <span class="sr-only">Close details</span>
                        </Button>
                    </SidebarHeader>

                    <!-- Selected file information -->
                    <SidebarContent class="gap-4 p-4">
                        <template v-if="inspectedFile">

                            <!-- Media preview -->
                            <MediaPreview
                                :key="inspectedFile.uid"
                                :source="inspectedFile.type === 'folder' ? '' : FileController.show(inspectedFile.uid).url"
                                :player-id="`sidebar-${inspectedFile.uid}`"
                                :autoplay="false"
                                class="aspect-[2/3] h-auto shrink-0 overflow-hidden rounded-lg"
                                :file="inspectedFile"
                                :interactive="false" />

                            <!-- File name -->
                            <div class="flex min-w-0 items-center gap-2">

                                <!-- Editable file name -->
                                <Editable :key="inspectedFile.uid + inspectedFile.name" class="min-w-0 flex-1" :default-value="detailsRenameName.name" activation-mode="focus" :disabled="renameInspectedFile.processing" :readonly="props.isTrash"
                                          @update:state="detailsSidebar.editing = $event === 'edit'" @submit="renameInspectedFile.handleSubmit">
                                    <EditableArea>
                                        <EditablePreview class="px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent">

                                            <!-- File name -->
                                            <TruncateMiddle optimize>{{ inspectedFile.name }}</TruncateMiddle>
                                        </EditablePreview>

                                        <EditableInput class="bg-none! px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent!" :maxlength="255 - detailsRenameName.suffix.length" />
                                    </EditableArea>
                                </Editable>

                                <span v-if="detailsSidebar.editing && detailsRenameName.suffix" class="shrink-0 text-sm text-foreground-muted">{{ detailsRenameName.suffix }}</span>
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
        :open="deleteFile.isOpen"
        :dismissible="!deleteFile.processing"
        :processing="deleteFile.processing"
        @update:open="open => { if (!deleteFile.processing) {
            deleteFile.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="flex min-w-0 items-center justify-center">
                    <span class="shrink-0">{{ deleteFileActionLabel }}&nbsp;</span>
                    <FileName class="min-w-0 max-w-56" optimize>"{{ deleteFile.name }}"?</FileName>
                </AlertDialogTitle>

                <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore this item from Trash.' }}</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Move to Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFile.handleSubmit()">

                    <!-- Confirm action -->
                    <Button type="button" variant="destructive" size="default" :loading="deleteFile.processing" :title="deleteFileActionLabel" :aria-label="deleteFileActionLabel">
                        <span class="sr-only">Confirm action</span>
                        <span>{{ deleteFileActionLabel }}</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="primary" :disabled="deleteFile.processing">
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    <!-- Confirm selected file deletion -->
    <AlertDialog
        :open="deleteSelectedFiles.isOpen"
        :dismissible="!deleteSelectedFiles.processing"
        :processing="deleteSelectedFiles.processing"
        @update:open="open => { if (!deleteSelectedFiles.processing) {
            deleteSelectedFiles.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{{ props.isTrash ? 'Permanently delete' : 'Move' }} {{ selectedFileDeletion.count }} selected {{ selectedFileDeletion.count === 1 ? 'item' : 'items' }}{{ props.isTrash ? '?' : ' to Trash?' }}</AlertDialogTitle>
                <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore these items from Trash.' }}</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Move to Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteSelectedFiles.handleSubmit()">

                    <!-- Confirm action -->
                    <Button type="button" variant="destructive" size="default" :loading="deleteSelectedFiles.processing" :title="deleteFileActionLabel" :aria-label="deleteFileActionLabel">
                        <Trash2 />
                        <span class="sr-only">Confirm action</span>
                        <span>{{ deleteFileActionLabel }}</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="outline" :disabled="deleteSelectedFiles.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    <!-- Rename -->
    <Dialog
        :open="renameFile.isOpen"
        :dismissible="!renameFile.processing"
        :processing="renameFile.processing"
        @update:open="renameFile.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Rename</DialogTitle>
            </DialogHeader>

            <div>
                <form id="rename-file-form" @submit.prevent="renameFile.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(renameFile.errors.newName)">
                            <FieldLabel for="rename-file-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <InputGroup>
                                    <InputGroupInput id="rename-file-name" type="text" v-model="renameFile.newName" required :disabled="renameFile.processing" />
                                </InputGroup>

                                <FieldError v-if="renameFile.errors.newName" :errors="[renameFile.errors.newName]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" :disabled="renameFile.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameFile.processing" :disabled="renameFile.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- New Folder -->
    <Dialog
        :open="createFolder.isOpen"
        :dismissible="!createFolder.processing"
        :processing="createFolder.processing"
        @update:open="createFolder.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>New Folder</DialogTitle>
            </DialogHeader>

            <div>
                <form id="new-folder-form" @submit.prevent="createFolder.handleSubmit()">
                    <FieldGroup>

                        <!-- Folder Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(createFolder.errors.name)">
                            <FieldLabel for="folder-name">Folder Name</FieldLabel>
                            <FieldContent>

                                <!-- Folder Name -->
                                <Input
                                    id="folder-name"
                                    type="text"
                                    v-model="createFolder.name"
                                    required
                                    maxlength="255"
                                    :disabled="createFolder.processing" />

                                <FieldError v-if="createFolder.errors.name" :errors="[createFolder.errors.name]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" :disabled="createFolder.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-folder-form" variant="primary" size="default" :loading="createFolder.processing" :disabled="createFolder.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Move to folder -->
    <Dialog
        :open="contextMenu.moveDialogOpen"
        :dismissible="!movingFiles"
        :processing="movingFiles"
        @update:open="contextMenu.moveDialogOpen = $event">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Move to folder</DialogTitle>
            </DialogHeader>

            <div class="max-h-80 overflow-y-auto">

                <!-- Destination folders -->
                <Tree :data="moveFolderNodes" :default-expanded-ids="expandedFolderUids" :selected-id="props.currentFolder ?? '/'" @activate="contextMenu.moveToFolder" />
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
