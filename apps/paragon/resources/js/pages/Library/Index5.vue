<script setup lang="ts">
import { router, usePage, usePoll, Link, Head } from "@inertiajs/vue3";
import { Folder, House, ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Grid2X2, Maximize2, List, Info, RotateCcw, Search, Square, SquareCheck, Trash2, X, Plus, Files, Image, Music, Video, Upload, FolderPlus, FileUp, FolderUp, Filter, ChevronDown, Minus } from "@lucide/vue";
import { computed, reactive, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch, markRaw } from "vue";
import { toast } from "vue-sonner";
import { useEventListener, useMediaQuery } from "@vueuse/core";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { createSelection } from "workspace-packages/ui-engines/selection";
import { createDroppable } from "workspace-packages/ui-engines/droppable";
import type { DroppableEngine, DroppableState } from "workspace-packages/ui-engines/droppable";
import type { SelectionEngine, SelectionRect } from "workspace-packages/ui-engines/selection";
import { createVirtualizer } from "workspace-packages/ui-engines/virtualize";
import type { VirtualizerEngine, VirtualizerState } from "workspace-packages/ui-engines/virtualize";
import type { tableSizes } from "workspace-packages/ui/table";
import FileController, { store } from "@/actions/App/Http/Controllers/FileController";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";
import { mediaIcons } from "@/lib/media";
import { splitRenameFileName } from "@/lib/file-name";
import { useLocalPreference } from "@/lib/local-preferences";
import type { DownloadFormat, LibraryFilterPage, LibraryFolder, LibraryFolderNode, LibraryGridItem, LibraryItem, LibraryUploadItem } from "@/types/library";
import type { BreadcrumbItem as BreadcrumbItemData } from "@/types/navigation";
import { store as uploadStore } from "@/actions/App/Http/Controllers/UploadController";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { ButtonGroup } from "workspace-packages/ui/button-group";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuGroup } from "workspace-packages/ui/dropdown-menu";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "workspace-packages/ui/page";
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group";
import { Slider } from "workspace-packages/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { Input } from "workspace-packages/ui/input";
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, EmptyContent } from "workspace-packages/ui/empty";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FileMetadata } from "workspace-packages/ui/file-metadata";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "workspace-packages/ui/breadcrumb";
import { Dropzone, DropzoneOverlay, DropzoneProvider } from "@/components/Dropzone";
import { UploadPanel } from "@/components/Upload";
import FileName from "@/components/FileName.vue";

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

// region --- Items #PUBLIC --------------------------------------------------------------------------------------------
const items = reactive({
    loadedItems: computed(function () {
        return props.items ?? [];
    }),

    loadedItemUids: computed(function (): string[] {
        return items.loadedItems.map(function (item) {
            return item.uid;
        });
    }),

    isLoading: computed(function () {
        return props.items === undefined;
    }),

    grid: {
        component: useTemplateRef<InstanceType<typeof Grid>>("libraryGrid"),
        element: computed(function (): HTMLElement | null {
            return items.grid.component?.$el ?? null;
        }),
        visible: computed(function (): LibraryGridItem[] {
            const entries = items.grid.state?.items ?? [
                {
                    index: 0,
                    style: {},
                },
            ];

            return entries.flatMap(function ({ index, style }) {
                const item = items.loadedItems[index];

                if (!item) return [];

                return [
                    {
                        item: item,
                        index: index,
                        style: style,
                    },
                ];
            });
        }),
        engine: shallowRef<VirtualizerEngine | null>(null),
        state: shallowRef<VirtualizerState | null>(null),
    },

    table: {
        component: useTemplateRef<InstanceType<typeof TableBody>>("libraryTableBody"),
        element: computed(function (): HTMLElement | null {
            return items.table.component?.$el ?? null;
        }),
    },
});

watch([
    function () {
        return items.grid.element;
    },
    function () {
        return preferences.gridSize[0];
    },
], async function ([element], _, onCleanup) {
    if (!element) return;

    let cancelled = false;
    let engine: VirtualizerEngine | null = null;

    onCleanup(function () {
        cancelled = true;

        engine?.destroy();

        items.grid.engine = null;
        items.grid.state = null;
    });

    // Render the first item without the previous virtual rows before measuring it.
    await nextTick();

    if (cancelled) return;

    const scrollElement = element.closest<HTMLElement>(
        "[data-slot=\"scroll-area-viewport\"]",
    );

    if (!scrollElement) return;

    const uids = items.loadedItemUids;

    engine = createVirtualizer({
        element: element,
        config: {
            items: {
                count: uids.length,

                getItemKey: function (index) {
                    return uids[index];
                },
            },
            layout: {
                strategy: "virtual",
            },
            viewport: {
                scrollElement: scrollElement,
            },
            events: {
                onChange: function (state) {
                    items.grid.state = state;
                },

                onError: function (error) {
                    toast.error(error.message);
                },
            },
        },
    });
    items.grid.engine = engine;
}, {
    immediate: true,
    flush: "post",
});

watch(function () {
    return items.loadedItemUids;
}, function (uids) {
    if (!items.grid.engine) return;

    items.grid.engine.config.items = {
        count: uids.length,

        getItemKey: function (index) {
            return uids[index];
        },
    };
}, {
    flush: "post",
});

// endregion

// region --- Uploads --------------------------------------------------------------------------------------------------
const upload = reactive({
    dropzone: useTemplateRef<InstanceType<typeof DropzoneProvider>>("libraryDropzone"),
    files: [] as LibraryUploadItem[],
    pendingUploads: [] as LibraryUploadItem[],

    addFiles(files: globalThis.File[], folderPaths: string[][]): void {
        for (const file of files) {
            upload.enqueue(file, upload.dropzone?.engine?.getFolderPath(file) ?? []);
        }

        for (const folderPath of folderPaths) {
            upload.enqueue(null, folderPath);
        }

        upload.dropzone?.engine?.clearFiles();
        uploadFiles.handleSubmit();
    },

    enqueue(file: globalThis.File | null, folderPath: string[]): void {
        const type = file?.type.split("/")[0];
        let icon: keyof typeof mediaIcons = "folder";

        if (file) {
            icon = type === "image" || type === "video" || type === "audio" ? type : "file";
        }

        const item: LibraryUploadItem = {
            id: crypto
                .randomUUID()
                .replaceAll("-", ""),
            file: file,
            parentUid: props.selectedFolder.at(-1)?.uid ?? null,
            folderPath: [...folderPath],
            name: file?.name ?? folderPath[folderPath.length - 1],
            size: file?.size ?? 0,
            sizeFormatted: file ? upload.dropzone?.engine?.getFileSize(file).sizeFormatted ?? `${file.size} B` : "Folder",
            icon: markRaw(mediaIcons[icon]),
            state: "queued",
            progress: 0,
        };

        upload.files.push(item);
        upload.pendingUploads.push(item);
    },

    cancel(id: string): void {
        const item = upload.files.find(function (file) {
            return file.id === id;
        });

        upload.pendingUploads = upload.pendingUploads.filter(function (file) {
            return file.id !== id;
        });
        upload.files = upload.files.filter(function (file) {
            return file.id !== id;
        });

        if (uploadFiles.processing && item?.state === "uploading") {
            uploadFiles.cancel();
        }
    },

    retry(id: string): void {
        const item = upload.files.find(function (file) {
            return file.id === id && file.state === "failed";
        });

        if (!item) return;

        item.state = "queued";
        item.progress = 0;
        item.error = undefined;

        upload.pendingUploads.push(item);
        uploadFiles.handleSubmit();
    },
});

const uploadFiles = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        handleSubmit(): void {
            if (this.processing) return;

            const item = upload.pendingUploads.shift();

            if (!item) return;

            item.state = "uploading";

            this.clearErrors();
            this.transform(function () {
                return {
                    file: item.file,
                    clientId: item.id,
                    parentUid: item.parentUid,
                    folderPath: [...item.folderPath],
                };
            });
            this.submit(item);
        },

        submit(item: LibraryUploadItem): void {
            this.post(uploadStore.url(), {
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
                    uploadFiles.transform(function (data) {
                        return data;
                    });
                    uploadFiles.handleSubmit();
                },
            });
        },
    },
});

watch(function () {
    return upload.dropzone?.state;
}, function (state) {
    if (!state || (!state.files.length && !state.folderPaths?.length)) {
        return;
    }

    upload.addFiles(state.files.map(function (entry) {
        return entry.file;
    }), state.folderPaths ?? []);
}, {
    flush: "post",
});
onBeforeUnmount(function () {
    upload.pendingUploads.length = 0;

    uploadFiles.cancel();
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
        const folder = uid === "/" ? null : uid;
        const search = props.isTrash ? null : props.search || null;

        router.get(libraryIndex.url({
            mergeQuery: {
                folder: folder,
                search: search,
            },
        }), {}, {
            viewTransition: true,
        });
    },
});

// endregion

// region --- Selection ------------------------------------------------------------------------------------------------
const selection = reactive({
    element: computed(function (): HTMLElement | null {
        return preferences.viewMode === "grid" ? items.grid.element : items.table.element;
    }),

    engine: shallowRef<SelectionEngine<string> | null>(null),
    uids: [] as string[],
    marquee: shallowRef<SelectionRect | null>(null),
    pendingFocus: null as number | null,

    onClick(event: MouseEvent): void {
        const target = event.target;

        if (!(target instanceof Element)) return;

        const item = target.closest<HTMLElement>("[data-library-item]");

        if (!item || !selection.element?.contains(item)) {
            return;
        }

        const control = target.closest("input, button, a, textarea, select, [contenteditable], [role=\"checkbox\"], [role=\"slider\"]");

        if (control && control !== item) return;

        selection.engine?.handleItemClick(Number(item.dataset.libraryIndex), event);
    },

    drag: {
        element: useTemplateRef<HTMLElement>("libraryRoot"),
        engine: shallowRef<DroppableEngine<string[], string> | null>(null),
        suppressClick: false,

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

            return selection.uids.includes(uid) ? [...selection.uids] : [uid];
        },

        onChange(state: DroppableState<string[], string>): void {
            if (state.dragging) {
                selection.drag.suppressClick = true;
            }

            selection.drag.element
                ?.querySelectorAll<HTMLElement>("[data-library-folder], [data-tree-id]")
                .forEach(function (element) {
                    const uid = element.dataset.libraryFolder ?? element.dataset.treeId;

                    element.toggleAttribute(
                        "data-drop-active",
                        state.dragging && state.canDropHere && uid === state.activeTarget,
                    );
                });
        },

        onClick(event: MouseEvent): void {
            if (!selection.drag.suppressClick) return;

            selection.drag.suppressClick = false;

            event.preventDefault();
            event.stopImmediatePropagation();
        },
    },

    moveFiles: useInertiaHelperForm({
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

                if (targetUid === (props.selectedFolder.at(-1)?.uid ?? "/")) {
                    return;
                }

                if (uids.includes(targetUid)) return;

                const pendingFolders = props.folders.map(function (folder) {
                    return {
                        folder: folder,
                        insideFolderBeingMoved: false,
                    };
                });

                while (pendingFolders.length) {
                    const { folder, insideFolderBeingMoved } = pendingFolders.pop()!;

                    if (folder.uid === targetUid && insideFolderBeingMoved) {
                        return;
                    }

                    const movingFolder = insideFolderBeingMoved || uids.includes(folder.uid);

                    for (const child of folder.children) {
                        pendingFolders.push({
                            folder: child,
                            insideFolderBeingMoved: movingFolder,
                        });
                    }
                }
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
    }),
});

watch([
    function () {
        return selection.element;
    },
    function () {
        return items.loadedItemUids;
    },
    function () {
        return preferences.viewMode;
    },
], function ([element, uids, viewMode]) {
    selection.pendingFocus = null;

    const getItemKey = function (index: number): string {
        return uids[index];
    };

    if (selection.engine) {
        selection.engine.setCollection(uids.length, getItemKey);

        selection.engine.config.marquee.enabled = viewMode === "grid";

        selection.engine.setElement(element);

        return;
    }

    if (!element) return;

    selection.engine = createSelection<string>({
        element: element,
        config: {
            items: {
                count: uids.length,
                getItemKey: getItemKey,
                selector: "[data-library-item]",

                getItemIndex: function (element) {
                    return Number((element as HTMLElement).dataset.libraryIndex);
                },

                calculateColumnCount: function () {
                    return preferences.viewMode === "grid" ? items.grid.state?.columns ?? 1 : 1;
                },
            },
            mode: "multi",
            marquee: {
                enabled: viewMode === "grid",

                collectIndicesInRect: function (rect) {
                    return items.grid.engine?.getIndicesInRect(rect) ?? [];
                },
            },
            events: {
                onChange: function (state) {
                    selection.uids = state.selected;
                    selection.marquee = state.marquee;

                    if (selection.pendingFocus !== state.focused) {
                        selection.pendingFocus = null;
                    }
                },

                onFocusRequest: function ({ index }) {
                    if (preferences.viewMode === "grid") {
                        selection.pendingFocus = index;
                    }
                },
            },
        },
    });
}, {
    immediate: true,
    flush: "post",
});
useEventListener(function () {
    return selection.element;
}, "click", selection.onClick);
watch([
    function () {
        return selection.pendingFocus;
    },
    function () {
        return items.grid.state;
    },
    function () {
        return items.grid.engine;
    },
], function ([index, , engine]) {
    if (index === null) return;

    const element = selection.element;

    if (!element || preferences.viewMode !== "grid" || selection.engine?.getState().focused !== index) {
        selection.pendingFocus = null;
        return;
    }

    const { activeElement, body } = element.ownerDocument;

    if (activeElement && activeElement !== body && !element.contains(activeElement)) {
        selection.pendingFocus = null;
        return;
    }

    const item = element.querySelector<HTMLElement>(`[data-library-index="${index}"]`);

    if (!item) {
        engine?.scrollToIndex(index);

        return;
    }

    selection.pendingFocus = null;

    if (element.ownerDocument.activeElement !== item) {
        item.focus();
    }
}, {
    flush: "post",
});

watch([
    function () {
        return selection.element;
    },
    function () {
        return items.isLoading;
    },
], async function ([element, loading], [, wasLoading], onCleanup) {
    if (!element || loading) return;

    let cancelled = false;

    onCleanup(function () {
        cancelled = true;
    });
    await nextTick();

    if (cancelled || selection.element !== element || items.isLoading) {
        return;
    }

    const { activeElement, body } = element.ownerDocument;

    if (activeElement === body || (wasLoading && activeElement?.id === "library-search")) {
        element.focus({
            preventScroll: true,
        });
    }
}, {
    flush: "post",
});
onBeforeUnmount(function () {
    selection.pendingFocus = null;

    selection.engine?.destroy();

    selection.engine = null;
});
useEventListener(function () {
    return selection.drag.element;
}, "pointerdown", function () {
    selection.drag.suppressClick = false;
}, {
    capture: true,
});
useEventListener(function () {
    return selection.drag.element;
}, "click", selection.drag.onClick, {
    capture: true,
});
watch(function () {
    return selection.drag.element;
}, function (root, _, onCleanup) {
    if (!root) return;

    const engine = createDroppable<string[], string>({
        element: root,
        config: {
            getPayload: function (event) {
                return selection.drag.getFiles(event);
            },

            events: {
                onChange: function (state) {
                    selection.drag.onChange(state);
                },

                onDrop: function (uids, folderUid) {
                    selection.moveFiles.handleSubmit(uids, folderUid);
                },

                onError: function (error) {
                    toast.error(error.message);
                },
            },
        },
    });

    selection.drag.engine = engine;
    const cleanups: (() => void)[] = [];

    const refreshTargets = function (): void {
        for (const cleanup of cleanups.splice(0)) cleanup();

        for (const element of root.querySelectorAll<HTMLElement>(
            "[data-library-folder], [data-tree-id]",
        )) {
            const uid = element.dataset.libraryFolder ?? element.dataset.treeId;

            if (uid) {
                cleanups.push(engine.registerTarget(element, uid));
            }
        }
    };

    const observer = new MutationObserver(refreshTargets);

    refreshTargets();
    observer.observe(root, {
        childList: true,
        subtree: true,
    });
    onCleanup(function () {
        observer.disconnect();

        for (const cleanup of cleanups) cleanup();

        engine.destroy();

        selection.drag.engine = null;
        selection.drag.suppressClick = false;
    });
}, {
    immediate: true,
    flush: "post",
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
            this.parentUid = props.selectedFolder.at(-1)?.uid ?? null;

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

            if (props.isTrash || name === splitRenameFileName(file).name) {
                return;
            }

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

    typeState(keys: string[]): boolean | "indeterminate" {
        const count = keys.filter(function (key) {
            return filters.types.includes(key);
        }).length;

        if (!count) return false;

        return count === keys.length ? true : "indeterminate";
    },

    setTypes(keys: string[], checked: boolean): void {
        const types = new Set(filters.types);

        for (const key of keys) {
            if (checked) {
                types.add(key);
            } else {
                types.delete(key);
            }
        }

        filters.types = [...types];
    },

    clearTypes(): void {
        filters.types = [];
    },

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

</script>

<template>
    <Head :title="props.isTrash ? 'Trash' : 'Library'" />

    <div ref="libraryRoot" class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-primary [&_[data-drop-active]]:ring-inset" @dragstart.prevent>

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
                        <DropdownMenuItem @select="newFolderDialog.show()">
                            <FolderPlus />
                            <span>New Folder</span>
                        </DropdownMenuItem>

                        <!-- Upload File -->
                        <DropdownMenuItem @select="upload.dropzone?.openFilePicker()">
                            <FileUp />
                            <span>Upload File</span>
                        </DropdownMenuItem>

                        <!-- Upload Folder -->
                        <DropdownMenuItem @select="upload.dropzone?.openFolderPicker()">
                            <FolderUp />
                            <span>Upload Folder</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarHeader>

            <!-- Library content -->
            <SidebarContent data-library-folder-tree>

                <!-- Library folders -->
                <Tree v-model:expanded-ids="folderNavigation.expandedNodeUids" :data="folderNavigation.nodes" :selected-id="props.isTrash ? undefined : props.selectedFolder.at(-1)?.uid ?? '/'" @activate="folderNavigation.open($event.id)" />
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
                          @error="error => toast.error(error.message)">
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

                                    <InputGroupInput id="library-search" type="search" v-model="filters.search" placeholder="Search files..." maxlength="255" />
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
                                            <span>{{ filters.types.length ? 'File types' : 'All file types' }}</span>
                                            <ChevronDown />
                                        </Button>
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent align="start" class="max-h-80 w-48 overflow-y-auto">

                                        <!-- All file types -->
                                        <DropdownMenuCheckboxItem :model-value="filters.types.length ? 'indeterminate' : true" @select.prevent @update:model-value="filters.clearTypes">
                                            <template v-if="filters.types.length" #indicator-icon><Minus /></template>
                                            <span>All file types</span>
                                        </DropdownMenuCheckboxItem>

                                        <!-- Folders -->
                                        <DropdownMenuCheckboxItem :model-value="filters.types.includes('folder')" @select.prevent @update:model-value="filters.setTypes(['folder'], $event === true)">
                                            <span>Folders</span>
                                        </DropdownMenuCheckboxItem>

                                        <DropdownMenuGroup v-for="group in filters.page.props.config.fileTypeGroups" :key="group.type">

                                            <!-- File type group -->
                                            <DropdownMenuCheckboxItem :model-value="filters.typeState(group.formats.map(format => format.key))" @select.prevent @update:model-value="filters.setTypes(group.formats.map(format => format.key), $event === true)">
                                                <template v-if="filters.typeState(group.formats.map(format => format.key)) === 'indeterminate'" #indicator-icon><Minus /></template>
                                                <span class="sr-only">File type group</span>
                                                <span>{{ group.label }}</span>
                                            </DropdownMenuCheckboxItem>

                                            <!-- File format -->
                                            <DropdownMenuCheckboxItem
                                                v-for="format in group.formats"
                                                :key="format.key"
                                                class="ml-4"
                                                :model-value="filters.types.includes(format.key)"
                                                @select.prevent
                                                @update:model-value="filters.setTypes([format.key], $event === true)">
                                                <span class="sr-only">File format</span>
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
                                                    <DropdownMenuRadioGroup v-model="filters.sortBy">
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
                                        <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" title="Sort direction" aria-label="Sort direction" @click.exact="filters.sort(filters.sortBy)">
                                            <ArrowDownAZ v-if="props.sortDirection === 'asc'" />
                                            <ArrowUpAZ v-else />
                                            <span class="sr-only">Sort direction</span>
                                            <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
                                        </Button>
                                    </TooltipTrigger>

                                    <TooltipContent>Direction</TooltipContent>
                                </Tooltip>

                                <!-- View mode -->
                                <DropdownMenu>
                                    <DropdownMenuTrigger as-child>
                                        <Button type="button" variant="secondary" size="xs" class="cursor-pointer" title="View mode" aria-label="View mode">
                                            <Grid2X2 v-if="preferences.viewMode === 'grid'" />
                                            <List v-else />
                                            <span class="sr-only">View mode</span>
                                            <span>{{ preferences.viewMode === 'grid' ? 'Grid' : 'Table' }}</span>
                                        </Button>
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent align="start">

                                        <!-- Label -->
                                        <DropdownMenuLabel>
                                            View mode
                                        </DropdownMenuLabel>

                                        <DropdownMenuRadioGroup v-model="preferences.viewMode">
                                            <DropdownMenuRadioItem value="grid">Grid</DropdownMenuRadioItem>
                                            <DropdownMenuRadioItem value="table">Table</DropdownMenuRadioItem>
                                        </DropdownMenuRadioGroup>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </PageSectionHeadingActions>
                    </PageSectionHeading>

                    <PageSectionContent class="library-view-content flex-1 gap-0 overflow-hidden" :content-class="['pt-[2px] pb-2', {'px-4': preferences.viewMode === 'grid'}]">

                        <!-- Library items -->
                        <div class="relative flex flex-1 flex-col">

                            <!-- Library loading -->
                            <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                        leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                                <div v-if="(items.isLoading || searchFiles.processing)" class="pointer-events-none absolute inset-0 z-10 overflow-hidden">

                                    <!-- Dot loader -->
                                    <DotLoader view-box="0 0 780 780" preserveAspectRatio="xMidYMid slice" :label="items.isLoading ? 'Loading files' : 'Searching files'" start-at-edge />
                                </div>
                            </Transition>

                            <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                        leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                                <div v-show="!(items.isLoading || searchFiles.processing)" class="flex min-w-0 flex-1 flex-col" :inert="(items.isLoading || searchFiles.processing)">

                                    <!-- The Library is empty -->
                                    <Empty v-if="!items.loadedItems.length && !props.search && !filters.types.length">
                                        <EmptyHeader>
                                            <EmptyMedia>
                                                <Trash2 v-if="props.isTrash" class="size-10" />
                                                <Image v-else class="size-10" />
                                            </EmptyMedia>

                                            <EmptyTitle v-if="props.isTrash">Trash is empty</EmptyTitle>
                                            <EmptyTitle v-else-if="props.selectedFolder.length">The folder is empty</EmptyTitle>
                                            <EmptyTitle v-else>The library is empty</EmptyTitle>
                                            <EmptyDescription v-if="!props.isTrash">Upload files to get started</EmptyDescription>
                                        </EmptyHeader>

                                        <EmptyContent v-if="!props.isTrash" class="max-w-none flex-row justify-center">

                                            <!-- New Folder -->
                                            <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="newFolderDialog.show()">
                                                <Plus />
                                                <span>New Folder</span>
                                            </Button>

                                            <!-- Upload Files -->
                                            <Button type="button" variant="primary" size="default" title="Upload Files" aria-label="Upload Files" @click.exact="upload.dropzone?.openFilePicker()">
                                                <Upload />
                                                <span>Upload Files</span>
                                            </Button>
                                        </EmptyContent>
                                    </Empty>

                                    <!-- No files found -->
                                    <Empty v-if="!items.loadedItems.length && (props.search || filters.types.length)">
                                        <EmptyHeader>
                                            <EmptyMedia>
                                                <Search class="size-10" />
                                            </EmptyMedia>

                                            <EmptyTitle>No files found</EmptyTitle>
                                            <EmptyDescription>{{ props.search && !filters.types.length ? `Nothing matches “${props.search}” in this folder.` : 'No files match the current filters.' }}</EmptyDescription>
                                        </EmptyHeader>

                                        <EmptyContent>

                                            <!-- Reset filters -->
                                            <Button type="button" variant="secondary" size="default" title="Reset filters" aria-label="Reset filters" @click.exact="filters.reset()">
                                                <span>Reset filters</span>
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
                                        leave-to-class="opacity-0">

                                        <!-- Library files -->
                                        <Grid v-if="items.loadedItems.length && preferences.viewMode === 'grid'" ref="libraryGrid" key="grid" as="ul" :item-size="`${preferences.gridSize[0]}rem`" class="relative flex-1 content-start select-none" :style="items.grid.state?.containerStyle" tabindex="0">
                                            <GridItem v-for="{item, index, style} in items.grid.visible" :key="item.uid" as="li" class="group/grid-item relative" :style="style" interactive :selected="selection.uids.includes(item.uid) || detailsSidebar.uid === item.uid" :data-library-index="index" data-library-item :data-library-file="item.uid"
                                                      :data-library-folder="item.type === 'folder' ? item.uid : undefined" role="button"
                                                      tabindex="0"
                                                      @dblclick="item.type === 'folder' && !props.isTrash && folderNavigation.open(item.uid)" @focusin="detailsSidebar.uid = item.uid"
                                                      @keydown.enter.self="item.type === 'folder' && !props.isTrash && folderNavigation.open(item.uid)" @pointerenter="animatedThumbnail.play(item, $event)"
                                                      @pointerleave="animatedThumbnail.stop()">

                                                <!-- File preview -->
                                                <GridItemContent>

                                                    <!-- Thumbnail -->
                                                    <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" decoding="async" width="500" height="500"
                                                         class="size-full object-cover" draggable="false" loading="lazy">

                                                    <!-- Thumbnail Animated (if available) -->
                                                    <img
                                                        v-if="!item.thumbnailPending && animatedThumbnail.enabled && animatedThumbnail.uid === item.uid && item.thumbnailAnimatedUrl"
                                                        :key="item.thumbnailAnimatedUrl"
                                                        :src="item.thumbnailAnimatedUrl"
                                                        alt=""
                                                        decoding="async"
                                                        class="pointer-events-none absolute inset-0 size-full object-cover"
                                                        draggable="false"
                                                        @error="animatedThumbnail.stop()">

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
                                                    ]" :model-value="selection.uids.includes(item.uid)" @click.stop @dblclick.stop @update:model-value="selection.engine?.toggle(index)" />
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
                                        <Table v-else-if="items.loadedItems.length && preferences.viewMode === 'table'" key="table">
                                            <TableHeader>
                                                <TableRow>

                                                    <!-- Selection -->
                                                    <TableHead :size="preferences.tableControlSize" class="w-10">

                                                        <!-- Select all -->
                                                        <Checkbox :model-value="selection.uids.length === items.loadedItems.length" @update:model-value="selection.uids.length === items.loadedItems.length ? selection.engine?.clear() : selection.engine?.selectAll()" />
                                                    </TableHead>

                                                    <!-- Name -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sorted="props.sortBy === 'name'" :sort-direction="props.sortDirection" @click.exact="filters.sort('name')">
                                                        Name
                                                    </TableHead>

                                                    <!-- Type -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sorted="props.sortBy === 'type'" :sort-direction="props.sortDirection" @click.exact="filters.sort('type')">
                                                        Type
                                                    </TableHead>

                                                    <!-- Size -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sorted="props.sortBy === 'size'" :sort-direction="props.sortDirection" @click.exact="filters.sort('size')">
                                                        Size
                                                    </TableHead>

                                                    <!-- Created -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sorted="props.sortBy === 'created_at'" :sort-direction="props.sortDirection" @click.exact="filters.sort('created_at')">
                                                        Created
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>

                                            <TableBody ref="libraryTableBody" tabindex="0">

                                                <!-- Files -->
                                                <TableRow v-for="(item, index) in items.loadedItems" :key="item.uid" class="cursor-pointer" :data-state="selection.uids.includes(item.uid) || detailsSidebar.uid === item.uid ? 'selected' : undefined" :data-library-index="index" data-library-item :data-library-file="item.uid"
                                                          :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @dblclick="item.type === 'folder' && !props.isTrash && folderNavigation.open(item.uid)"
                                                          @focusin="detailsSidebar.uid = item.uid"
                                                          @keydown.enter.self="item.type === 'folder' && !props.isTrash && folderNavigation.open(item.uid)">

                                                    <!-- Selection -->
                                                    <TableCell :size="preferences.tableControlSize">

                                                        <!-- Select file -->
                                                        <Checkbox :model-value="selection.uids.includes(item.uid)" @click.stop @dblclick.stop @update:model-value="selection.engine?.toggle(index)" />
                                                    </TableCell>

                                                    <!-- Name -->
                                                    <TableCell :size="preferences.tableControlSize" class="max-w-80">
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
                                                    <TableCell :size="preferences.tableControlSize" class="capitalize">
                                                        {{ item.type }}
                                                    </TableCell>

                                                    <!-- Size -->
                                                    <TableCell :size="preferences.tableControlSize" class="whitespace-nowrap">
                                                        {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
                                                    </TableCell>

                                                    <!-- Created -->
                                                    <TableCell :size="preferences.tableControlSize" class="whitespace-nowrap">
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
                    </PageSectionContent>
                </PageSection>
            </Page>

            <!-- Library status bar -->
            <footer class="relative z-10 flex h-topbar-height-xs shrink-0 items-center justify-end gap-4 px-4">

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
                            {{ items.loadedItems.length }} items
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
                            <Slider v-if="preferences.viewMode === 'grid'" size="sm" class="w-24" v-model="preferences.gridSize" :min="8" :max="20" :step="1" />
                            <Slider v-else size="sm" class="w-24" v-model="preferences.tableSize" :min="0" :max="6" :step="1" />
                        </Badge>
                    </TooltipTrigger>

                    <TooltipContent>Item size</TooltipContent>
                </Tooltip>

                <!-- Floating selection toolbar -->
                <div v-if="selection.uids.length" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group">

                    <!-- Selection count -->
                    <span class="px-2 text-xs font-medium whitespace-nowrap" role="status">
                        {{ selection.uids.length }} of {{ items.loadedItems.length }} selected

                    </span>

                    <!-- Deselect All -->
                    <Button v-if="selection.uids.length === items.loadedItems.length" type="button" variant="secondary" size="sm" title="Deselect All" aria-label="Deselect All" @click.exact="selection.engine?.clear()">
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
                        <Button type="button" variant="secondary" size="sm" :disabled="restoreFiles.processing || purgeFilesAlertDialog.processing" title="Restore" aria-label="Restore" @click.exact="restoreFiles.handleSubmit(selection.uids)">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="sm" :disabled="restoreFiles.processing || purgeFilesAlertDialog.processing" title="Delete permanently" aria-label="Delete permanently" @click.exact="purgeFilesAlertDialog.show({uids: [...selection.uids]})">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Move selected files to Trash -->
                    <ButtonGroup v-else-if="!props.isTrash">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="sm" :disabled="deleteFilesAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash" @click.exact="deleteFilesAlertDialog.show({uids: [...selection.uids]})">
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
                        <Button type="button" variant="ghost" size="icon-sm" title="Close details" aria-label="Close details" @click.exact="detailsSidebar.close()">
                            <X />
                            <span class="sr-only">Close details</span>
                        </Button>
                    </SidebarHeader>

                    <!-- Selected file information -->
                    <SidebarContent class="gap-4 p-4">
                        <template v-if="detailsSidebar.file">

                            <!-- File name -->
                            <div class="flex min-w-0 items-center gap-2">

                                <!-- Editable file name -->
                                <Editable :key="detailsSidebar.file.uid + detailsSidebar.file.name" class="min-w-0 flex-1" :default-value="splitRenameFileName(detailsSidebar.file).name" activation-mode="focus" :disabled="renameFileInline.processing" :readonly="props.isTrash" @submit="renameFileInline.handleSubmit(detailsSidebar.file, $event ?? '')">
                                    <EditableArea>
                                        <EditablePreview class="px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent">

                                            <!-- File name -->
                                            <TruncateMiddle optimize>{{ detailsSidebar.file.name }}</TruncateMiddle>
                                        </EditablePreview>

                                        <EditableInput class="bg-none! px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent!" :maxlength="255 - splitRenameFileName(detailsSidebar.file).suffix.length" />
                                    </EditableArea>
                                </Editable>
                            </div>

                            <!-- File metadata -->
                            <FileMetadata :metadata="detailsSidebar.file.metadata" />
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
                        <span class="shrink-0">Move to Trash&nbsp;</span>
                        <FileName class="min-w-0 max-w-56" optimize>"{{ deleteFileAlertDialog.name }}"?</FileName>
                    </AlertDialogTitle>

                    <AlertDialogDescription>You can restore this item from Trash.</AlertDialogDescription>
                </AlertDialogHeader>

                <AlertDialogFooter>

                    <!-- Move to Trash -->
                    <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="default" :loading="deleteFileAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash">
                            <span>Move to Trash</span>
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
            :open="deleteFilesAlertDialog.isOpen"
            :dismissible="!deleteFilesAlertDialog.processing"
            :processing="deleteFilesAlertDialog.processing"
            @update:open="open => { if (!deleteFilesAlertDialog.processing) {
                deleteFilesAlertDialog.setOpen(open);
            } }">
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Move {{ deleteFilesAlertDialog.uids.length }} selected {{ deleteFilesAlertDialog.uids.length === 1 ? 'item' : 'items' }} to Trash?</AlertDialogTitle>
                    <AlertDialogDescription>You can restore these items from Trash.</AlertDialogDescription>
                </AlertDialogHeader>

                <AlertDialogFooter>

                    <!-- Move to Trash -->
                    <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFilesAlertDialog.handleSubmit()">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="default" :loading="deleteFilesAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash">
                            <Trash2 />
                            <span>Move to Trash</span>
                        </Button>
                    </AlertDialogAction>

                    <!-- Cancel -->
                    <AlertDialogCancel type="button" variant="outline" :disabled="deleteFilesAlertDialog.processing">
                        <X />
                        Cancel
                    </AlertDialogCancel>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <!-- Confirm permanent file deletion -->
        <AlertDialog
            :open="purgeFileAlertDialog.isOpen"
            :dismissible="!purgeFileAlertDialog.processing"
            :processing="purgeFileAlertDialog.processing"
            @update:open="open => { if (!purgeFileAlertDialog.processing) {
                purgeFileAlertDialog.setOpen(open);
            } }">
            <AlertDialogContent>
                <AlertDialogHeader class="min-w-0">
                    <AlertDialogTitle class="flex min-w-0 items-center justify-center">
                        <span class="shrink-0">Delete permanently&nbsp;</span>
                        <FileName class="min-w-0 max-w-56" optimize>"{{ purgeFileAlertDialog.name }}"?</FileName>
                    </AlertDialogTitle>

                    <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>

                <AlertDialogFooter>

                    <!-- Delete permanently -->
                    <AlertDialogAction as-child variant="destructive" @click.prevent="purgeFileAlertDialog.handleSubmit()">

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="default" :loading="purgeFileAlertDialog.processing" title="Delete permanently" aria-label="Delete permanently">
                            <span>Delete permanently</span>
                        </Button>
                    </AlertDialogAction>

                    <!-- Cancel -->
                    <AlertDialogCancel type="button" variant="primary" :disabled="purgeFileAlertDialog.processing">
                        Cancel
                    </AlertDialogCancel>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <!-- Confirm permanent selected file deletion -->
        <AlertDialog
            :open="purgeFilesAlertDialog.isOpen"
            :dismissible="!purgeFilesAlertDialog.processing"
            :processing="purgeFilesAlertDialog.processing"
            @update:open="open => { if (!purgeFilesAlertDialog.processing) {
                purgeFilesAlertDialog.setOpen(open);
            } }">
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Permanently delete {{ purgeFilesAlertDialog.uids.length }} selected {{ purgeFilesAlertDialog.uids.length === 1 ? 'item' : 'items' }}?</AlertDialogTitle>
                    <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>

                <AlertDialogFooter>

                    <!-- Delete permanently -->
                    <AlertDialogAction as-child variant="destructive" @click.prevent="purgeFilesAlertDialog.handleSubmit()">

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="default" :loading="purgeFilesAlertDialog.processing" title="Delete permanently" aria-label="Delete permanently">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </AlertDialogAction>

                    <!-- Cancel -->
                    <AlertDialogCancel type="button" variant="outline" :disabled="purgeFilesAlertDialog.processing">
                        <X />
                        Cancel
                    </AlertDialogCancel>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <!-- Rename -->
        <Dialog
            :open="renameFileDialog.isOpen"
            :dismissible="!renameFileDialog.processing"
            :processing="renameFileDialog.processing"
            @update:open="renameFileDialog.setOpen">
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Rename</DialogTitle>
                </DialogHeader>

                <div>
                    <form id="rename-file-form" @submit.prevent="renameFileDialog.handleSubmit()">
                        <FieldGroup>

                            <!-- File name -->
                            <Field orientation="vertical" :data-invalid="Boolean(renameFileDialog.errors.name)">
                                <FieldLabel for="rename-file-name">File name</FieldLabel>
                                <FieldContent>

                                    <!-- File name -->
                                    <InputGroup>
                                        <InputGroupInput id="rename-file-name" type="text" v-model="renameFileDialog.name" required maxlength="255" :disabled="renameFileDialog.processing" />
                                    </InputGroup>

                                    <FieldError v-if="renameFileDialog.errors.name" :errors="[renameFileDialog.errors.name]" />
                                </FieldContent>
                            </Field>
                        </FieldGroup>
                    </form>
                </div>

                <DialogFooter>

                    <!-- Cancel -->
                    <DialogClose as-child>

                        <!-- Cancel -->
                        <Button type="button" variant="outline" size="default" :disabled="renameFileDialog.processing" title="Cancel" aria-label="Cancel">
                            <span>Cancel</span>
                        </Button>
                    </DialogClose>

                    <!-- Save -->
                    <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameFileDialog.processing" :disabled="renameFileDialog.processing" title="Save" aria-label="Save">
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
    </div>
</template>

<style scoped>
/* Keep this block available to Vite during hot updates. */
</style>
