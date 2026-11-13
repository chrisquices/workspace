<script setup lang="ts">
import { router, usePoll, Link, Head } from "@inertiajs/vue3";
import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Folder, House, Grid2X2, List, Info, RotateCcw, Search, Square, SquareCheck, Trash2, X, Plus, Files, Image, Music, Video, FolderPlus } from "@lucide/vue";
import { computed, onBeforeUnmount, reactive, useTemplateRef, watch } from "vue";
import { toast } from "vue-sonner";
import { useMediaQuery } from "@vueuse/core";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import type { VirtualizerConfig } from "workspace-packages/ui-engines/virtualize";
import type { tableSizes } from "workspace-packages/ui/table";
import FileController, { store } from "@/actions/App/Http/Controllers/FileController";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";
import { mediaIcons } from "@/lib/media";
import { splitRenameFileName } from "@/lib/file-name";
import { useLocalPreference } from "@/lib/local-preferences";
import type { DownloadFormat, LibraryFolder, LibraryFolderNode, LibraryItem } from "@/types/library";
import type { BreadcrumbItem as BreadcrumbItemData } from "@/types/navigation";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Badge } from "workspace-packages/ui/badge";
import { Caption } from "workspace-packages/ui/caption";
import { Button } from "workspace-packages/ui/button";
import { ButtonGroup } from "workspace-packages/ui/button-group";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { DotLoader } from "workspace-packages/ui/dot-loader";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "workspace-packages/ui/dropdown-menu";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from "workspace-packages/ui/page";
import { InputGroup, InputGroupInput } from "workspace-packages/ui/input-group";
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
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from "workspace-packages/ui/grid";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "workspace-packages/ui/breadcrumb";
import FileName from "@/components/FileName.vue";
import { MediaPreview, usePreview } from "@/components/Preview";
import type { PreviewFile } from "@/components/Preview";
import ContextMenuItems from "@/pages/Library/newpartials/ContextMenuItems.vue";
import UploadPanel from "@/pages/Library/newpartials/UploadPanel.vue";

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

    toggleView(): void {
        preferences.viewMode = preferences.viewMode === "grid" ? "table" : "grid";
    },

    tableControlSize: computed(function (): keyof typeof tableSizes {
        const sizes = ["2xs", "xs", "sm", "default", "lg", "xl", "2xl"] as const;

        return sizes[preferences.tableSize[0]] ?? "default";
    }),
});

// endregion

// region --- Virtualizer Engine #PUBLIC -------------------------------------------------------------------------------
const virtualizerEngine = useVirtualizer<LibraryItem>({
    element: function (): HTMLElement | null {
        return items.gridElement?.$el ?? null;
    },

    config: reactive({
        items: {
            data: computed(function () {
                return props.items ?? [];
            }),

            getItemKey: function (item: LibraryItem) {
                return item.uid;
            },
        },

        layout: {
            strategy: "virtual" as const,
        },

        viewport: {
            scrollElement: computed(function (): HTMLElement | undefined {
                const element: HTMLElement | null = items.gridElement?.$el ?? null;

                return element?.closest<HTMLElement>("[data-slot=\"scroll-area-viewport\"]") ?? undefined;
            }),
        },

        events: {
            onError: function (error) {
                toast.error(error.message);
            },
        } satisfies VirtualizerConfig<LibraryItem>["events"],
    }),
});
// endregion

// region --- Selection Engine #PUBLIC ---------------------------------------------------------------------------------
const selectionEngine = useSelection<string>({
    element: computed(function (): HTMLElement | null {
        if (preferences.viewMode === "grid") {
            return items.gridElement?.$el ?? null;
        }

        return items.tableElement?.$el ?? null;
    }),
    config: reactive({
        items: {
            count: computed(function () {
                return items.loadedItems.length;
            }),
            getItemKey: computed(function () {
                const loadedItems = items.loadedItems;

                return function (index: number) {
                    return loadedItems[index].uid;
                };
            }),
            selector: "[data-library-item]",

            getItemIndex: function (element: Element) {
                return Number((element as HTMLElement).dataset.libraryIndex);
            },

            calculateColumnCount: function () {
                return preferences.viewMode === "grid" ? virtualizerEngine.state.value?.columns ?? 1 : 1;
            },
        },

        mode: "multi" as const,

        click: {
            delegate: true,
        },

        marquee: {
            enabled: computed(function () {
                return preferences.viewMode === "grid";
            }),

            collectIndicesInRect: function (rect: SelectionRect) {
                return virtualizerEngine.engine.value?.getIndicesInRect(rect) ?? [];
            },
        },
    }),
});
// endregion

// region --- Items #PUBLIC --------------------------------------------------------------------------------------------
const items = reactive({
    isLoading: computed(function () {
        return props.items === undefined;
    }),

    loadedItems: computed(function () {
        return props.items ?? [];
    }),

    gridElement: useTemplateRef<InstanceType<typeof Grid>>("libraryGrid"),
    tableElement: useTemplateRef<InstanceType<typeof TableBody>>("libraryTableBody"),
});

// endregion

// region --- Search Items ---------------------------------------------------------------------------------------------
const searchItems = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        searchQuery: props.search,

        handleSubmit(searchQuery: string = this.searchQuery): void {
            if (this.processing) return;

            this.searchQuery = searchQuery.trim();

            this.transform(function (data) {
                return {
                    search: data.searchQuery,
                };
            });
            this.submit();
        },

        submit(): void {
            const route = props.isTrash ? libraryTrash : libraryIndex;

            this.get(route.url({
                mergeQuery: {
                    search: null,
                },
            }), {
                only: ["items", "search"],
                preserveState: true,
                replace: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

watch(
    function () {
        return props.search;
    },
    function (search) {
        searchItems.searchQuery = search;
    },
);

// endregion

// region --- Sort Items -----------------------------------------------------------------------------------------------
const sorting = reactive({
    labels: {
        name: "Name",
        type: "Type",
        size: "Size",
        created_at: "Created",
    },

    apply(sortBy: typeof props.sortBy, sortDirection?: typeof props.sortDirection): void {
        let direction = sortDirection ?? props.sortDirection;

        if (sortDirection === undefined && sortBy === props.sortBy) {
            direction = direction === "asc" ? "desc" : "asc";
        }

        const route = props.isTrash ? libraryTrash : libraryIndex;

        router.get(route.url({
            mergeQuery: {
                sortBy: sortBy,
                sortDirection: direction,
            },
        }), {}, {
            only: ["items", "sortBy", "sortDirection"],
            preserveState: true,
            preserveScroll: true,
            replace: true,

            onError: function (errors) {
                toastFirstValidationError(errors);
            },
        });
    },

});
// endregion

// region --- Animated Thumbnails --------------------------------------------------------------------------------------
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

watch(
    function () {
        return animatedThumbnail.enabled;
    },
    function (enabled) {
        if (!enabled) animatedThumbnail.stop();
    },
);
// endregion

// region --- Refresh Item Thumbnail -----------------------------------------------------------------------------------
usePoll(2000, {
    only: ["items"],

    onBefore: function () {
        return props.items?.some(function (item) {
            return item.thumbnailPending;
        }) ?? false;
    },
});

// endregion

// region --- Folder Navigation (Right Sidebar) ------------------------------------------------------------------------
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

    expandedNodeUids: useLocalPreference("library.expanded-folder-uids"),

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

// region --- File Preview ---------------------------------------------------------------------------------------------
const filePreview = reactive({
    viewer: usePreview(),

    open(uid: string): void {
        this.viewer.open(function () {
            return (props.items ?? []).filter(function (item): item is LibraryItem & PreviewFile {
                return item.type !== "folder";
            });
        }, uid);
    },
});

onBeforeUnmount(function () {
    filePreview.viewer.close();
});
// endregion

// region --- Details Sidebar (Right Sidebar) --------------------------------------------------------------------------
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

// region --- Rename File (Inline) -------------------------------------------------------------------------------------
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

</script>

<template>
    <Head :title="props.isTrash ? 'Trash' : 'Library'" />

    <div class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">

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
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarHeader>

            <!-- Library uploads -->
            <UploadPanel :selected-folder="props.selectedFolder" :disabled="props.isTrash" />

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

        <div class="relative flex min-h-0 min-w-0 flex-1 flex-col">

            <!-- Library browser -->
            <Page class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

                <!-- Library -->
                <PageSection class="min-h-0 flex-1 gap-0 mb-0 overflow-hidden sm:gap-0 sm:mb-0">
                    <PageSectionHeading class="relative shrink-0 px-4 py-4 pb-4 sm:flex-wrap h-auto!">
                        <PageSectionHeadingTitle as="div" class="h-auto min-w-0">{{ props.breadcrumbs.at(-1)?.title }}</PageSectionHeadingTitle>
                        <PageSectionHeadingActions class="contents">
                            <div class="flex flex-wrap items-center justify-end gap-2">

                                <!-- Search items -->
                                <form class="flex items-center gap-2" @submit.prevent="searchItems.handleSubmit()">
                                    <Input
                                        id="library-search"
                                        type="search"
                                        v-model="searchItems.searchQuery"
                                        placeholder="Search items..."
                                        :disabled="searchItems.processing"
                                        aria-label="Search items"
                                        @keydown.esc.prevent="searchItems.handleSubmit('')" />

                                    <!-- Clear search -->
                                    <Button v-if="searchItems.searchQuery || props.search" type="button" variant="ghost" size="icon-xs" :disabled="searchItems.processing" title="Clear search" aria-label="Clear search" @click.exact="searchItems.handleSubmit('')">
                                        <X />
                                        <span class="sr-only">Clear search</span>
                                    </Button>
                                </form>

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
                            <div class="flex w-full basis-full flex-wrap items-center justify-start gap-2">
                                <!-- Sort by -->
                                <DropdownMenu>
                                    <DropdownMenuTrigger as-child>
                                        <!-- Sort by -->
                                        <Badge as-child variant="secondary" size="default">
                                            <!-- Sort by -->
                                            <Button type="button" variant="secondary" size="xs" class="rounded-full">
                                                <ArrowUpDown />
                                                <span>Sort by</span>
                                                <span>{{ sorting.labels[props.sortBy] }}</span>
                                            </Button>
                                        </Badge>
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent align="end">
                                        <DropdownMenuRadioGroup :model-value="props.sortBy">
                                            <!-- Name -->
                                            <DropdownMenuRadioItem value="name" @select="sorting.apply('name', props.sortDirection)">
                                                <span>Name</span>
                                            </DropdownMenuRadioItem>
                                            <!-- Type -->
                                            <DropdownMenuRadioItem value="type" @select="sorting.apply('type', props.sortDirection)">
                                                <span>Type</span>
                                            </DropdownMenuRadioItem>
                                            <!-- Size -->
                                            <DropdownMenuRadioItem value="size" @select="sorting.apply('size', props.sortDirection)">
                                                <span>Size</span>
                                            </DropdownMenuRadioItem>
                                            <!-- Created -->
                                            <DropdownMenuRadioItem value="created_at" @select="sorting.apply('created_at', props.sortDirection)">
                                                <span>Created</span>
                                            </DropdownMenuRadioItem>
                                        </DropdownMenuRadioGroup>
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <!-- Sort direction -->
                                <Badge as-child variant="secondary" size="default">
                                    <!-- Sort direction -->
                                    <Button type="button" variant="secondary" size="xs" class="rounded-full" @click="sorting.apply(props.sortBy)">
                                        <ArrowDownAZ v-if="props.sortDirection === 'asc'" />
                                        <ArrowUpAZ v-else />
                                        <span class="sr-only">Sort direction</span>
                                        <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
                                    </Button>
                                </Badge>
                            </div>
                        </PageSectionHeadingActions>
                    </PageSectionHeading>

                    <PageSectionContent class="library-view-content flex-1 gap-0 overflow-hidden" :content-class="['pt-[2px] pb-2', {'px-4': preferences.viewMode === 'grid'}]">

                        <!-- Library items -->
                        <div class="relative flex flex-1 flex-col">

                            <!-- Library loading -->
                            <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                        leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                                <div v-if="(items.isLoading || searchItems.processing)" class="pointer-events-none absolute inset-0 z-10 overflow-hidden">

                                    <!-- Dot loader -->
                                    <DotLoader view-box="0 0 780 780" preserveAspectRatio="xMidYMid slice" :label="items.isLoading ? 'Loading files' : 'Searching files'" start-at-edge />
                                </div>
                            </Transition>

                            <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                        leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                                <div v-show="!(items.isLoading || searchItems.processing)" class="flex min-w-0 flex-1 flex-col" :inert="(items.isLoading || searchItems.processing)">

                                    <!-- The Library is empty -->
                                    <Empty v-if="!items.loadedItems.length && !props.search">
                                        <EmptyHeader>
                                            <EmptyMedia>
                                                <Trash2 v-if="props.isTrash" class="size-10" />
                                                <Image v-else class="size-10" />
                                            </EmptyMedia>

                                            <EmptyTitle v-if="props.isTrash">Trash is empty</EmptyTitle>
                                            <EmptyTitle v-else-if="props.selectedFolder.length">The folder is empty</EmptyTitle>
                                            <EmptyTitle v-else>The library is empty</EmptyTitle>
                                        </EmptyHeader>

                                        <EmptyContent v-if="!props.isTrash" class="max-w-none flex-row justify-center">

                                            <!-- New Folder -->
                                            <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="newFolderDialog.show()">
                                                <Plus />
                                                <span>New Folder</span>
                                            </Button>
                                        </EmptyContent>
                                    </Empty>

                                    <!-- No files found -->
                                    <Empty v-if="!items.loadedItems.length && props.search">
                                        <EmptyHeader>
                                            <EmptyMedia>
                                                <Search class="size-10" />
                                            </EmptyMedia>

                                            <EmptyTitle>No files found</EmptyTitle>
                                            <EmptyDescription>Nothing matches “{{ props.search }}” in this folder.</EmptyDescription>
                                        </EmptyHeader>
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
                                        <Grid
                                            v-if="items.loadedItems.length && preferences.viewMode === 'grid'"
                                            ref="libraryGrid"
                                            key="grid"
                                            as="ul"
                                            :item-size="`${preferences.gridSize[0]}rem`"
                                            class="relative flex-1 content-start select-none"
                                            :style="virtualizerEngine.state.value?.containerStyle"
                                            tabindex="0">

                                            <!-- File context menu -->
                                            <ContextMenu v-for="{item, index, style} in virtualizerEngine.state.value?.items ?? []" :key="item.uid">
                                                <ContextMenuTrigger as-child>
                                                    <GridItem
                                                        as="li"
                                                        class="group/grid-item relative"
                                                        :style="style"
                                                        interactive
                                                        :selected="selectionEngine.selected.value.includes(item.uid) || detailsSidebar.uid === item.uid"
                                                        :data-library-index="index"
                                                        data-library-item
                                                        :data-library-file="item.uid"
                                                        :data-library-folder="item.type === 'folder' ? item.uid : undefined"
                                                        role="button"
                                                        tabindex="0"
                                                        @dblclick="item.type === 'folder' ? !props.isTrash && folderNavigation.open(item.uid) : filePreview.open(item.uid)"
                                                        @focusin="detailsSidebar.uid = item.uid"
                                                        @keydown.enter.self="item.type === 'folder' ? !props.isTrash && folderNavigation.open(item.uid) : filePreview.open(item.uid)"
                                                        @pointerenter="animatedThumbnail.play(item, $event)"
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
                                                                {'opacity-75': selectionEngine.selected.value.length > 0},
                                                                {'opacity-0 group-hover/grid-item:opacity-75 transition-opacity': !selectionEngine.selected.value.length},
                                                            ]" :model-value="selectionEngine.selected.value.includes(item.uid)" @click.stop @dblclick.stop @update:model-value="selectionEngine.engine.value?.toggle(index)" />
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
                                                </ContextMenuTrigger>

                                                <ContextMenuItems
                                                    :processing="{
                                                        rename: renameFileDialog.processing,
                                                        deleteFile: deleteFileAlertDialog.processing,
                                                        deleteFiles: deleteFilesAlertDialog.processing,
                                                        restore: restoreFiles.processing,
                                                        purgeFile: purgeFileAlertDialog.processing,
                                                        purgeFiles: purgeFilesAlertDialog.processing,
                                                    }"
                                                    @close-auto-focus="event => { if (filePreview.viewer.isOpen || renameFileDialog.isOpen || deleteFileAlertDialog.isOpen || deleteFilesAlertDialog.isOpen || purgeFileAlertDialog.isOpen || purgeFilesAlertDialog.isOpen) {
                                                        event.preventDefault();
                                                    } }"
                                                    :item="item"
                                                    :selected-uids="selectionEngine.selected.value"
                                                    :is-trash="props.isTrash"
                                                    @preview="filePreview.open($event)"
                                                    @rename="renameFileDialog.show($event)"
                                                    @download="downloadFile.submit($event.uid, $event.format)"
                                                    @download-zip="downloadFiles.submit($event)"
                                                    @delete-file="deleteFileAlertDialog.show($event)"
                                                    @delete-files="deleteFilesAlertDialog.show($event)"
                                                    @restore="restoreFiles.handleSubmit($event)"
                                                    @purge-file="purgeFileAlertDialog.show($event)"
                                                    @purge-files="purgeFilesAlertDialog.show($event)" />
                                            </ContextMenu>
                                        </Grid>

                                        <!-- Library table -->
                                        <Table v-else-if="items.loadedItems.length && preferences.viewMode === 'table'" key="table">
                                            <TableHeader>
                                                <TableRow>

                                                    <!-- Selection -->
                                                    <TableHead :size="preferences.tableControlSize" class="w-10">

                                                        <!-- Select all -->
                                                        <Checkbox :model-value="selectionEngine.selected.value.length === items.loadedItems.length"
                                                                  @update:model-value="selectionEngine.selected.value.length === items.loadedItems.length ? selectionEngine.engine.value?.clear() : selectionEngine.engine.value?.selectAll()" />
                                                    </TableHead>

                                                    <!-- Name -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'name'" @click="sorting.apply('name')">
                                                        <!-- Name -->
                                                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                                            <span>Name</span>
                                                        </Button>
                                                    </TableHead>

                                                    <!-- Type -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'type'" @click="sorting.apply('type')">
                                                        <!-- Type -->
                                                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                                            <span>Type</span>
                                                        </Button>
                                                    </TableHead>

                                                    <!-- Size -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'size'" @click="sorting.apply('size')">
                                                        <!-- Size -->
                                                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                                            <span>Size</span>
                                                        </Button>
                                                    </TableHead>

                                                    <!-- Created -->
                                                    <TableHead :size="preferences.tableControlSize" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'created_at'" @click="sorting.apply('created_at')">
                                                        <!-- Created -->
                                                        <Button type="button" variant="ghost" size="xs" class="-mx-2 uppercase">
                                                            <span>Created</span>
                                                        </Button>
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>

                                            <TableBody ref="libraryTableBody" tabindex="0">

                                                <!-- Files -->
                                                <!-- File context menu -->
                                                <ContextMenu v-for="(item, index) in items.loadedItems" :key="item.uid">
                                                    <ContextMenuTrigger as-child>
                                                        <TableRow class="cursor-pointer" :data-state="selectionEngine.selected.value.includes(item.uid) || detailsSidebar.uid === item.uid ? 'selected' : undefined"
                                                                  :data-library-index="index" data-library-item :data-library-file="item.uid"
                                                                  :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0" @dblclick="item.type === 'folder' ? !props.isTrash && folderNavigation.open(item.uid) : filePreview.open(item.uid)"
                                                                  @focusin="detailsSidebar.uid = item.uid"
                                                                  @keydown.enter.self="item.type === 'folder' ? !props.isTrash && folderNavigation.open(item.uid) : filePreview.open(item.uid)">

                                                            <!-- Selection -->
                                                            <TableCell :size="preferences.tableControlSize">

                                                                <!-- Select file -->
                                                                <Checkbox :model-value="selectionEngine.selected.value.includes(item.uid)" @click.stop @dblclick.stop @update:model-value="selectionEngine.engine.value?.toggle(index)" />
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
                                                    </ContextMenuTrigger>

                                                    <ContextMenuItems
                                                        :processing="{
                                                            rename: renameFileDialog.processing,
                                                            deleteFile: deleteFileAlertDialog.processing,
                                                            deleteFiles: deleteFilesAlertDialog.processing,
                                                            restore: restoreFiles.processing,
                                                            purgeFile: purgeFileAlertDialog.processing,
                                                            purgeFiles: purgeFilesAlertDialog.processing,
                                                        }"
                                                        @close-auto-focus="event => { if (filePreview.viewer.isOpen || renameFileDialog.isOpen || deleteFileAlertDialog.isOpen || deleteFilesAlertDialog.isOpen || purgeFileAlertDialog.isOpen || purgeFilesAlertDialog.isOpen) {
                                                            event.preventDefault();
                                                        } }"
                                                        :item="item"
                                                        :selected-uids="selectionEngine.selected.value"
                                                        :is-trash="props.isTrash"
                                                        @preview="filePreview.open($event)"
                                                        @rename="renameFileDialog.show($event)"
                                                        @download="downloadFile.submit($event.uid, $event.format)"
                                                        @download-zip="downloadFiles.submit($event)"
                                                        @delete-file="deleteFileAlertDialog.show($event)"
                                                        @delete-files="deleteFilesAlertDialog.show($event)"
                                                        @restore="restoreFiles.handleSubmit($event)"
                                                        @purge-file="purgeFileAlertDialog.show($event)"
                                                        @purge-files="purgeFilesAlertDialog.show($event)" />
                                                </ContextMenu>
                                            </TableBody>
                                        </Table>
                                    </Transition>

                                    <div v-if="selectionEngine.marquee.value" class="pointer-events-none absolute z-30 border border-primary bg-primary/15" :style="{left: `${selectionEngine.marquee.value.x}px`, top: `${selectionEngine.marquee.value.y}px`, width: `${selectionEngine.marquee.value.width}px`, height: `${selectionEngine.marquee.value.height}px`}" />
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

                <div class="ml-auto" />

                <!-- Items -->
                <Tooltip>
                    <TooltipTrigger as-child>
                        <Caption class="text-foreground">{{ items.loadedItems.length }} items</Caption>
                    </TooltipTrigger>

                    <TooltipContent>Items</TooltipContent>
                </Tooltip>

                <div class="flex items-center gap-2">

                    <!-- Toggle view mode -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button type="button" variant="ghost" size="xs" class="rounded-full" title="Toggle view mode" aria-label="Toggle view mode" @click.exact="preferences.toggleView()">
                                <Grid2X2 v-if="preferences.viewMode === 'grid'" />
                                <List v-else />
                                <span>Toggle view mode</span>
                            </Button>
                        </TooltipTrigger>

                        <TooltipContent>Toggle view mode</TooltipContent>
                    </Tooltip>

                    <!-- Item size -->
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Slider v-if="preferences.viewMode === 'grid'" size="sm" class="w-20" v-model="preferences.gridSize" :min="8" :max="20" :step="1" />
                            <Slider v-else size="sm" class="w-20" v-model="preferences.tableSize" :min="0" :max="6" :step="1" />
                        </TooltipTrigger>

                        <TooltipContent>Item size</TooltipContent>
                    </Tooltip>
                </div>

                <!-- Floating selection toolbar -->
                <div v-if="selectionEngine.selected.value.length" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group">

                    <!-- Selection count -->
                    <span class="px-2 text-xs font-medium whitespace-nowrap" role="status">
                        {{ selectionEngine.selected.value.length }} of {{ items.loadedItems.length }} selected
                    </span>

                    <!-- Deselect All -->
                    <Button v-if="selectionEngine.selected.value.length === items.loadedItems.length" type="button" variant="secondary" size="sm" title="Deselect All" aria-label="Deselect All" @click.exact="selectionEngine.engine.value?.clear()">
                        <Square />
                        <span>Deselect All</span>
                    </Button>

                    <!-- Select All -->
                    <Button v-else type="button" variant="secondary" size="sm" title="Select All" aria-label="Select All" @click.exact="selectionEngine.engine.value?.selectAll()">
                        <SquareCheck />
                        <span>Select All</span>
                    </Button>

                    <!-- Selected Media Actions -->
                    <ButtonGroup v-if="props.isTrash">

                        <!-- Restore -->
                        <Button type="button" variant="secondary" size="sm" :disabled="restoreFiles.processing || purgeFilesAlertDialog.processing" title="Restore" aria-label="Restore" @click.exact="restoreFiles.handleSubmit(selectionEngine.selected.value)">
                            <RotateCcw />
                            <span>Restore</span>
                        </Button>

                        <!-- Delete permanently -->
                        <Button type="button" variant="destructive" size="sm" :disabled="restoreFiles.processing || purgeFilesAlertDialog.processing" title="Delete permanently" aria-label="Delete permanently" @click.exact="purgeFilesAlertDialog.show({uids: [...selectionEngine.selected.value]})">
                            <Trash2 />
                            <span>Delete permanently</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Move selected files to Trash -->
                    <ButtonGroup v-else-if="!props.isTrash">

                        <!-- Move to Trash -->
                        <Button type="button" variant="destructive" size="sm" :disabled="deleteFilesAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash" @click.exact="deleteFilesAlertDialog.show({uids: [...selectionEngine.selected.value]})">
                            <Trash2 />
                            <span class="sm:not-sr-only">Move to Trash</span>
                        </Button>
                    </ButtonGroup>

                    <!-- Clear Selection -->
                    <Button type="button" variant="ghost" size="icon-sm" title="Clear Selection" aria-label="Clear Selection" @click.exact="selectionEngine.engine.value?.clear()">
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

                            <!-- Media preview -->
                            <MediaPreview
                                :key="detailsSidebar.file.uid"
                                :file="detailsSidebar.file"
                                :source="detailsSidebar.file.type === 'folder' ? '' : FileController.show(detailsSidebar.file.uid).url"
                                :player-id="`sidebar-${detailsSidebar.file.uid}`"
                                :interactive="false"
                                :autoplay="false"
                                class="aspect-[2/3] h-auto shrink-0 overflow-hidden rounded-lg" />

                            <!-- File name -->
                            <div class="flex min-w-0 items-center gap-2">

                                <!-- Editable file name -->
                                <Editable :key="detailsSidebar.file.uid + detailsSidebar.file.name" class="min-w-0 flex-1" :default-value="splitRenameFileName(detailsSidebar.file).name" activation-mode="focus" :disabled="renameFileInline.processing"
                                          :readonly="props.isTrash" @submit="renameFileInline.handleSubmit(detailsSidebar.file, $event ?? '')">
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
            :processing="purgeFilesAlertDialog.processing">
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
