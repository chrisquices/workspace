<script setup lang="ts">
import {Head, router, usePage, usePoll} from '@inertiajs/vue3';
import {ArrowDownAZ, ArrowUpAZ, ArrowUpDown, Folder, Grid2X2, House, Maximize2, List, Info, RotateCcw, Search, Square, SquareCheck, Trash2, X,} from '@lucide/vue';
import {computed, reactive, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch} from 'vue';
import {toast} from 'vue-sonner';
import {useEventListener, useTimeoutFn} from '@vueuse/core';
import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {createSelection} from 'workspace-packages/ui-engines/selection';
import {sort} from 'workspace-packages/utilities/sort';
import {createDroppable} from 'workspace-packages/ui-engines/droppable';
import type {DroppableState} from 'workspace-packages/ui-engines/droppable';
import type {SelectionRect} from 'workspace-packages/ui-engines/selection';
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from 'workspace-packages/ui/alert-dialog';
import {Badge} from 'workspace-packages/ui/badge';
import {Button} from 'workspace-packages/ui/button';
import {ButtonGroup} from 'workspace-packages/ui/button-group';
import {ContextMenu, ContextMenuContent, ContextMenuTrigger} from 'workspace-packages/ui/context-menu';
import {Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {DotLoader} from 'workspace-packages/ui/dot-loader';
import {DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';
import {Field, FieldContent, FieldError, FieldGroup, FieldLabel} from 'workspace-packages/ui/field';
import {Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from 'workspace-packages/ui/page';
import {InputGroup, InputGroupAddon, InputGroupInput} from 'workspace-packages/ui/input-group';
import {Slider} from 'workspace-packages/ui/slider';
import {Tooltip, TooltipContent, TooltipTrigger} from 'workspace-packages/ui/tooltip';
import FileName from '@/components/FileName.vue';
import EmptyLibrary from '@/pages/Library/partials/EmptyLibrary.vue';
import EmptyNoFilesFound from '@/pages/Library/partials/EmptyNoFilesFound.vue';
import ItemContextMenu from '@/pages/Library/partials/ItemContextMenu.vue';
import ItemGrid from '@/pages/Library/partials/ItemGrid.vue';
import ItemTable from '@/pages/Library/partials/ItemTable.vue';
import FileTypeFilter from '@/pages/Library/partials/FileTypeFilter.vue';
import Breadcrumbs from '@/pages/Library/partials/Breadcrumbs.vue';
import LibrarySidebar from '@/pages/Library/partials/LibrarySidebar.vue';
import LibraryDetailsSidebar from '@/pages/Library/partials/LibraryDetailsSidebar.vue';
import LibraryUploads from '@/pages/Library/partials/LibraryUploads.vue';
import FileController from '@/actions/App/Http/Controllers/FileController';
import {index as libraryIndex, trash as libraryTrash} from '@/actions/App/Http/Controllers/LibraryController';
import {usePreview} from '@/components/Preview';
import {mediaIcons} from '@/lib/media';
import {splitRenameFileName} from '@/lib/file-name';
import {useLocalPreference} from '@/lib/local-preferences';
import type {LibraryFolder, LibraryFolderNode, LibraryItem} from '@/types/library';
import type {BreadcrumbItem as BreadcrumbItemData} from '@/types/navigation';

// region --- Library ----------------------------------------------------------------------------------------------------------------------

const props = defineProps<{
  libraryItems?: LibraryItem[];
  folders: LibraryFolder[];
  currentFolder: string | null;
  isTrash: boolean;
  search: string;
  sortBy: 'name' | 'type' | 'size' | 'created_at';
  sortDirection: 'asc' | 'desc';
  folderPath: LibraryItem[];
  breadcrumbs: BreadcrumbItemData[];
  albumPath?: { label: string; href?: string }[];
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

const librarySidebar = shallowRef<InstanceType<typeof LibrarySidebar> | null>(null);
const libraryUploads = shallowRef<InstanceType<typeof LibraryUploads> | null>(null);

function folderUrl(uid: string): string {
  return libraryIndex.url({
    mergeQuery: {
      folder: uid === '/' ? null : uid,
      ...(props.isTrash ? {search: null} : {}),
    },
  });
}

function openFolder(uid: string): void {
  preview.close();
  detailsUid.value = null;
  selection.value?.clear();

  router.get(folderUrl(uid), {}, {viewTransition: true});
}

function handleLibraryNavigationShortcut(event: KeyboardEvent): void {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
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
    preview.isOpen || contextMenuOpen.value || target.isContentEditable ||
    target.closest('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]') ||
    target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]')
  ) {
    return;
  }

  if (event.key === 'ArrowDown' && target !== selectionElement.value && !target.matches('[data-library-item]')) {
    return;
  }

  event.preventDefault();
  if (event.repeat) return;

  if (event.key === 'ArrowDown') {
    openFocusedItem(selection.value?.getState().focused ?? null);

    return;
  }

  if (props.currentFolder) {
    openFolder(props.folderPath.at(-2)?.uid ?? '/');
  }
}

useEventListener('keydown', handleLibraryNavigationShortcut, {capture: true});

const folderPrefetch = useTimeoutFn(function (uid: string) {
  router.prefetch(folderUrl(uid), {}, {cacheTags: ['library']});
}, 75, {immediate: false});

function folderHoverTarget(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element
    ? target.closest<HTMLElement>('[data-library-folder], [data-library-folder-tree] [data-tree-id]')
    : null;
}

function scheduleFolderPrefetch(event: PointerEvent): void {
  const folder = folderHoverTarget(event.target);
  if (!folder || event.buttons || folder === folderHoverTarget(event.relatedTarget)) return;

  const uid = folder.dataset.treeId ?? (props.isTrash ? undefined : folder.dataset.libraryFolder);
  if (uid) folderPrefetch.start(uid);
}

function cancelFolderPrefetch(event: PointerEvent): void {
  const folder = folderHoverTarget(event.target);
  if (folder && folder !== folderHoverTarget(event.relatedTarget)) folderPrefetch.stop();
}

const page = usePage<{config: {supportedFileFormats: Record<string, string[]>}}>();
const selectedFileTypes = ref<string[] | null>(null);
const libraryItems = computed(function () {
  const items = props.libraryItems ?? [];
  if (selectedFileTypes.value === null) return items;

  const selected = new Set(selectedFileTypes.value);
  return items.filter(function (item) {
    return selected.has(item.type === 'folder' ? 'folder' : `extension:${item.extension.toLowerCase()}`);
  });
});

const sortedLibraryItems = computed(function () {
  const folders = sort(libraryItems.value.filter(function (item) {
    return item.type === 'folder';
  }), {by: function (item) {
 return item.name; 
}, direction: 'asc'});
  const files = sort(libraryItems.value.filter(function (item) {
    return item.type !== 'folder';
  }), {
    by: function (item) {
      return props.sortBy === 'created_at' ? new Date(item.createdAt) : item[props.sortBy];
    },
    direction: props.sortDirection,
  });

  return [...folders, ...files];
});

// region --- Search -----------------------------------------------------------------------------------------------------------------------
let searchActive = true;
const searchFilesForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: true, minimumLoadingDuration: 3000},
  form: {
    search: props.search,

    handleSubmit(): void {
      if (this.processing) return;
      if (this.search.trim() === props.search) return;

      this.transform(function (data) {
        return {search: data.search.trim()};
      });
      this.submit();
    },

    submit(): void {
      const submittedSearch = this.search.trim();

      this.get(libraryRoute.value.url({mergeQuery: {search: null}}), {
        showProgress: false,
        only: ['libraryItems', 'search'],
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
  searchFilesForm.search = '';
}

function focusLibrarySearch(event: KeyboardEvent): void {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'f') {
    return;
  }

  const input = document.getElementById('library-search');
  if (!(input instanceof HTMLInputElement)) return;

  event.preventDefault();
  input.focus();
  input.select();
}

useEventListener('keydown', focusLibrarySearch);

const searchDelay = useTimeoutFn(function () {
  searchFilesForm.handleSubmit();
}, 300, {immediate: false});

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

// region --- Folder Loading ----------------------------------------------------------------------------------------------------------------
const folderLoading = computed(function () {
  return props.libraryItems === undefined;
});

const libraryLoading = computed(function () {
  return folderLoading.value || searchLoading.value;
});

// endregion

// region --- Sorting ----------------------------------------------------------------------------------------------------------------------
function updateSort(sortBy: string, sortDirection: string): void {
  if (!['name', 'type', 'size', 'created_at'].includes(sortBy) || !['asc', 'desc'].includes(sortDirection)) {
    return;
  }

  router.push({
    url: libraryRoute.value.url({mergeQuery: {sortBy: sortBy, sortDirection: sortDirection}}),
    props: function (pageProps) {
      return {...pageProps, sortBy: sortBy, sortDirection: sortDirection};
    },
    preserveState: true,
    preserveScroll: true,
  });
}

function setSortBy(value: unknown): void {
  if (typeof value !== 'string') return;

  updateSort(value, props.sortDirection);
}

function setSortDirection(value: unknown): void {
  if (typeof value !== 'string') return;

  updateSort(props.sortBy, value);
}

// endregion

// region --- Folder Actions ---------------------------------------------------------------------------------------------------------------
function buildFolderNodes(folders: LibraryFolder[]): LibraryFolderNode[] {
  return folders.map(function (folder) {
    return {id: folder.uid, label: folder.name, icon: folder.uid === '/' ? House : Folder, children: buildFolderNodes(folder.children)};
  });
}

// endregion

// region --- Pending Thumbnails -----------------------------------------------------------------------------------------------------------
// TODO Replace entire flow with laravel reverb
const pendingThumbnails = reactive({
  hasPendingThumbnails: computed(function () {
    return sortedLibraryItems.value.some(function (item) {
      return item.thumbnailPending;
    });
  }),
  thumbnailPoll: usePoll(2000, {only: ['libraryItems']}, {autoStart: false}),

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

// region --- Selection --------------------------------------------------------------------------------------------------------------------
const selection = shallowRef<ReturnType<typeof createSelection<string>> | null>(null);
const libraryView = useLocalPreference<'grid' | 'table'>('library.view-mode', 'grid', function (value): value is 'grid' | 'table' {
  return value === 'grid' || value === 'table';
});
const gridSize = useLocalPreference<number[]>('library.grid-size', [10], function (value): value is number[] {
  return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 8 && value[0] <= 20;
});
const tableSizing = reactive({
  steps: ['2xs', 'xs', 'sm', 'default', 'lg', 'xl', '2xl'] as const,
  value: useLocalPreference<number[]>('library.table-size', [3], function (value): value is number[] {
    return Array.isArray(value) && value.length === 1 && Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= 6;
  }),
});
const tableControlSize = computed(function () {
  return tableSizing.steps[tableSizing.value[0]] ?? 'default';
});
const viewSize = computed({
  get: function () {
    return libraryView.value === 'grid' ? gridSize.value : tableSizing.value;
  },
  set: function (value: number[]) {
    if (libraryView.value === 'grid') gridSize.value = value;
    else tableSizing.value = value;
  },
});

const viewPaddingMode = ref(libraryView.value);

function syncViewSpacing(): void {
  viewPaddingMode.value = libraryView.value;
}

watch(libraryView, function () {
  if (!libraryItems.value.length) syncViewSpacing();
});

function setLibraryView(value: unknown): void {
  if (value === 'grid' || value === 'table') {
    libraryView.value = value;
  }
}

const itemGrid = shallowRef<InstanceType<typeof ItemGrid> | null>(null);
const itemTable = shallowRef<InstanceType<typeof ItemTable> | null>(null);

const selectionMarquee = shallowRef<SelectionRect | null>(null);
const selectedUids = ref<string[]>([]);
const detailsUid = ref<string | null>(null);
const detailsSidebar = shallowRef<InstanceType<typeof LibraryDetailsSidebar> | null>(null);

function showFileDetails(index: number): void {
  detailsUid.value = sortedLibraryItems.value[index]?.uid ?? null;
}

const selectedFile = computed(function () {
  return sortedLibraryItems.value.find(function (item) {
    return item.uid === detailsUid.value;
  }) ?? null;
});
const selectedSizeFormatted = computed(function () {
  const selected = new Set(selectedUids.value);
  let size = libraryItems.value.reduce(function (total, item) {
    return total + (selected.has(item.uid) && item.type !== 'folder' ? item.size : 0);
  }, 0);
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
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
  return libraryView.value === 'grid'
    ? itemGrid.value?.element
    : itemTable.value?.element;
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
      count: uids.length,
      getItemKey: function (index) {
        return uids[index];
      },
      mode: 'multi',
      calculateColumnCount: function () {
        return libraryView.value === 'grid' ? itemGrid.value?.columns ?? 1 : 1;
      },
      marqueeEnabled: libraryView.value === 'grid',
      collectIndicesInRect: function (rect) {
        return itemGrid.value?.collectIndicesInRect(rect) ?? [];
      },
      itemSelector: '[data-library-item]',
      getItemIndex: function (element) {
        return Number((element as HTMLElement).dataset.libraryIndex);
      },
      onItemClick: function ({index}) {
        showFileDetails(index);
      },
      onEnter: function ({state}) {
        openFocusedItem(state.focused);
      },
      onFocusRequest: function ({index}) {
        showFileDetails(index);

        if (libraryView.value === 'grid') {
          void itemGrid.value?.focusVirtualGridItem(index);
        }
      },
      onChange: function (state) {
        selectedUids.value = state.selected;
        selectionMarquee.value = state.marquee;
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
watch([function () {
  return sortedLibraryItems.value.map(function (item) {
    return item.uid;
  });
}, selectionElement], function ([uids, container]) {
  mountSelection();
  if (!selection.value) return;

  selection.value.setCollection(uids.length, function (index) {
    return uids[index];
  });
  selection.value.setElement(container ?? null);
  selection.value.config.marqueeEnabled = libraryView.value === 'grid';
}, {flush: 'post'});

watch([selectionElement, libraryLoading], async function ([container, loading], [, wasLoading]) {
  if (!container || loading) return;

  // The loading transition can still have the item area hidden during this watcher.
  await nextTick();

  if (selectionElement.value !== container || libraryLoading.value) {
    return;
  }

  const {activeElement, body} = container.ownerDocument;

  if (activeElement === body || (wasLoading && activeElement?.id === 'library-search')) {
    container.focus({preventScroll: true});
  }
}, {flush: 'post'});

// endregion

// region --- Rename File ------------------------------------------------------------------------------------------------------------------
const renameSuffix = ref('');
const renameDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: true},
  form: {
    uid: '',
    name: '',

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
      this.patch(FileController.update(this.uid).url, {
        invalidateCacheTags: ['library'],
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
  const {name, suffix} = splitRenameFileName(item);
  renameSuffix.value = suffix;
  renameDialog.clearErrors();
  renameDialog.show({uid: item.uid, name: name});
}

async function focusRenameName(event: Event): Promise<void> {
  event.preventDefault();
  await nextTick();
  const input = document.getElementById('rename-file-name');
  if (!(input instanceof HTMLInputElement)) return;

  input.focus();
  input.select();
}

// endregion

// region --- File Actions -----------------------------------------------------------------------------------------------------------------
function activateItem(index: number, event?: MouseEvent): void {
  selection.value?.handleItemClick(index, event);
}

function openFocusedItem(index: number | null): void {
  if (index === null) return;

  const item = sortedLibraryItems.value[index];
  if (item) showPreview(item);
}

// endregion

// region --- Move Files -------------------------------------------------------------------------------------------------------------------
const libraryRoot = ref<HTMLElement | null>(null);
const fileDroppable = shallowRef<ReturnType<typeof createDroppable<string[], string>> | null>(null);
const fileDragState = shallowRef<DroppableState<string[], string> | null>(null);
const dragPreviewState = shallowRef<DroppableState<string[], string> | null>(null);
const draggedPreviews = shallowRef<LibraryItem[]>([]);
const moveFilesForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: false},
  form: {
    uids: [] as string[],
    destinationFolderUid: null as string | null,

    handleSubmit(uids: string[], targetUid: string): void {
      if (this.processing) return;
      if (!canMoveFiles(uids, targetUid)) return;

      this.uids = [...uids];
      this.destinationFolderUid = targetUid === '/' ? null : targetUid;
      this.submit();
    },

    submit(): void {
      const count = this.uids.length;

      this.patch(FileController.move().url, {
        invalidateCacheTags: ['library'],
        only: ['libraryItems', 'folders'],
        showProgress: false,
        preserveState: true,
        preserveScroll: true,
        onSuccess: function () {
          contextMenuOpen.value = false;
          toast.success(count === 1 ? 'File moved.' : 'Files moved.');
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

  if (target.closest('input, button, a, [role="checkbox"], [role="slider"]')) {
    return null;
  }

  const uid = target.closest<HTMLElement>('[data-library-file]')?.dataset.libraryFile;
  if (!uid) return null;

  return selectedUids.value.includes(uid) ? [uid, ...selectedUids.value.filter(function (selectedUid) {
    return selectedUid !== uid;
  })] : [uid];
}

function canMoveFiles(uids: string[], targetUid: string): boolean {
  if (movingFiles.value || targetUid === (props.currentFolder ?? '/') || uids.includes(targetUid)) {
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

function moveContextItems(node: {id: string}): void {
  if (!contextItem.value || movingFiles.value) return;
  const uids = selectedUids.value.length ? [...selectedUids.value] : [contextItem.value.uid];

  if (!canMoveFiles(uids, node.id)) {
    toast.error('Choose a different destination folder.');

    return;
  }

  moveFilesForm.handleSubmit(uids, node.id);
}

function refreshDropTargets(): void {
  dropTargetCleanups.splice(0).forEach(function (cleanup) {
    cleanup();
  });
  if (!libraryRoot.value || !fileDroppable.value) return;

  libraryRoot.value.querySelectorAll<HTMLElement>('[data-library-folder], [data-tree-id]').forEach(function (element) {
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
      onDrop: moveFiles,
      onChange: function (state) {
        if (state.dragging) {
          if (!fileDragState.value?.dragging) {
            draggedPreviews.value = (state.payload ?? []).slice(0, 3).flatMap(function (uid) {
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

        libraryRoot.value?.querySelectorAll<HTMLElement>('[data-library-folder], [data-tree-id]').forEach(function (element) {
          const uid = element.dataset.libraryFolder ?? element.dataset.treeId;
          element.toggleAttribute('data-drop-active', state.dragging && state.canDropHere && uid === state.activeTarget);
        });
      },
      onError: function (error) {
        toast.error(error.message);
      },
    },
  });
  refreshDropTargets();
  folderObserver = new MutationObserver(refreshDropTargets);
  folderObserver.observe(libraryRoot.value, {childList: true, subtree: true});
});

onBeforeUnmount(function () {
  folderObserver?.disconnect();
  dropTargetCleanups.splice(0).forEach(function (cleanup) {
    cleanup();
  });
  fileDroppable.value?.destroy();
  fileDroppable.value = null;
});

// endregion

// region --- Preview ----------------------------------------------------------------------------------------------------------------------
const preview = usePreview();
const contextItem = ref<LibraryItem | null>(null);
const contextMenuOpen = ref(false);

function showContextMenu(item: LibraryItem | null): void {
  contextItem.value = item;
}

function showPreview(item: LibraryItem) {
  if (item.type === 'folder') {
    if (!props.isTrash) openFolder(item.uid);

    return;
  }

  itemGrid.value?.hideAnimatedThumbnail();
  preview.open(function () {
    return sortedLibraryItems.value.filter(function (file): file is LibraryItem & { type: Exclude<LibraryItem['type'], 'folder'> } {
      return file.type !== 'folder';
    });
  }, item.uid);
}

// endregion

// region --- Trash Actions ----------------------------------------------------------------------------------------------------------------
const restoreFilesForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: false},
  form: {
    uids: [] as string[],

    handleSubmit(uids: string[]): void {
      if (this.processing || !uids.length) return;

      this.uids = [...uids];
      this.patch(FileController.restoreMultiple().url, {
        invalidateCacheTags: ['library'],
        only: ['libraryItems', 'folders'],
        showProgress: false,
        preserveScroll: true,
        onError: toastFirstValidationError,
      });
    },
  },
});

const deleteFileActionLabel = computed(function () {
  return props.isTrash ? 'Delete permanently' : 'Move to Trash';
});

const deleteFileAlertDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: false},
  form: {
    uid: '',
    name: '',

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {

      const route = props.isTrash ? FileController.purge : FileController.deleteMethod;

      this.delete(route(this.uid).url, {
        invalidateCacheTags: ['library'],
        only: ['libraryItems', 'folders'],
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

  return libraryItems.value.find(function (item) {
    return item.uid === selectedUids.value[0];
  }) ?? null;
});

const trashActionProcessing = computed(function () {
  return restoreFilesForm.processing || deleteFileAlertDialog.processing || deleteMultipleFilesAlertDialog.processing;
});

// endregion

// region --- Delete Multiple Files --------------------------------------------------------------------------------------------------------
// Keep the confirmation count visible while the form resets during its closing fade.
const deleteMultipleCount = ref(0);
const deleteMultipleFilesAlertDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: false},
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
        invalidateCacheTags: ['library'],
        only: ['libraryItems', 'folders'],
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
  deleteMultipleFilesAlertDialog.show({uids: uids});
}

// endregion

// region --- Download File ----------------------------------------------------------------------------------------------------------------
const downloadFile = reactive({
  submit(item: LibraryItem, format: 'original' | `${LibraryItem['resolutions'][number]['value']}-${'source' | 'png' | 'jpg'}`): void {
    window.location.assign(FileController.download(item.uid, {query: {format: format}}).url);
  },
});

function downloadArchive(uids: string[]): void {
  if (!uids.length) return;

  window.location.assign(FileController.downloadMultiple({query: {uids: uids}}).url);
}

// endregion

// endregion
</script>

<template>
  <div ref="libraryRoot" class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden [&_[data-drop-active]]:ring-2 [&_[data-drop-active]]:ring-primary [&_[data-drop-active]]:ring-inset" @pointerdown.capture="resetDragClick"
       @click.capture="preventDragClick" @dragstart.prevent @pointerover="scheduleFolderPrefetch" @pointerout="cancelFolderPrefetch">
    <Head :title="props.isTrash ? 'Trash' : 'Library'"/>

    <!-- Dragged files -->
    <Transition enter-active-class="transition-[opacity,scale] duration-400 ease-out" enter-from-class="opacity-0 scale-90" enter-to-class="opacity-100 scale-100"
                leave-active-class="transition-[opacity,scale] duration-100 ease-in motion-reduce:transition-none" leave-from-class="opacity-100 scale-100" leave-to-class="opacity-0 scale-95">
      <div v-if="fileDragState?.dragging && dragPreviewState?.point" class="pointer-events-none fixed z-50 w-28 translate-x-5 translate-y-5" :style="{left: `${dragPreviewState.point.x}px`, top: `${dragPreviewState.point.y}px`}">
        <div class="relative size-28">
          <div v-for="(item, index) in draggedPreviews" :key="item.uid" :class="[
              'absolute inset-0 overflow-hidden rounded-xl border border-border bg-surface-muted shadow-xl',
              {'ring-2 ring-primary': index === 0 && dragPreviewState.canDropHere},
          ]" :style="{zIndex: 3 - index, transform: `translate(${index * 7}px, ${index * -6}px) rotate(${index * 6}deg)`}">
            <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" class="size-full object-cover" draggable="false"/>
            <div v-else class="flex size-full items-center justify-center text-foreground-muted">
              <component :is="mediaIcons[item.type]" class="size-10"/>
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
    <LibrarySidebar
      ref="librarySidebar"
      :folder-nodes="folderNodes"
      :initial-expanded-folder-uids="expandedFolderUids"
      :current-folder="props.currentFolder"
      :is-trash="props.isTrash"
      :sort-by="props.sortBy"
      :sort-direction="props.sortDirection"
      :open-folder="openFolder"
      :upload-picker="libraryUploads"/>

    <!-- Library uploads -->
    <LibraryUploads ref="libraryUploads" :current-folder="props.currentFolder" :disabled="props.isTrash"/>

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
                    <Search/>
                  </InputGroupAddon>

                  <InputGroupInput id="library-search" v-model="searchFilesForm.search" type="search" maxlength="255" placeholder="Search files..."/>
                </InputGroup>

                <!-- Details -->
                <Tooltip>
                  <TooltipTrigger as-child>

                    <!-- Details -->
                    <Button type="button" variant="secondary" size="icon-xs" @click="detailsSidebar?.toggle()">
                      <Info/>
                    </Button>
                  </TooltipTrigger>

                  <TooltipContent>Details</TooltipContent>
                </Tooltip>

              </div>

              <!-- Library sorting -->
              <div class="flex w-full basis-full items-center justify-start gap-4">

                <FileTypeFilter v-model="selectedFileTypes" :formats="page.props.config.supportedFileFormats"/>

                <!-- Sort -->
                <Tooltip>
                  <TooltipTrigger as-child>
                  <span class="inline-flex">

                    <!-- Sort -->
                    <DropdownMenu>
                      <DropdownMenuTrigger as-child>

                        <!-- Sort -->
                        <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer">
                          <ArrowUpDown/>
                          Sort by {{ {name: 'Name', type: 'Type', size: 'Size', created_at: 'Created'}[props.sortBy] }}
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
                    <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" @click="setSortDirection(props.sortDirection === 'asc' ? 'desc' : 'asc')">
                      <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>
                      <ArrowUpAZ v-else/>
                      {{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}
                    </Button>
                  </TooltipTrigger>

                  <TooltipContent>Direction</TooltipContent>
                </Tooltip>

                <!-- View mode -->
                <Tooltip>
                  <TooltipTrigger as-child>

                    <!-- View mode -->
                    <Button as="button" type="button" variant="secondary" size="xs" class="cursor-pointer" @click="setLibraryView(libraryView === 'grid' ? 'table' : 'grid')">
                      <Grid2X2 v-if="libraryView === 'grid'"/>
                      <List v-else/>
                      {{ libraryView === 'grid' ? 'Grid' : 'Table' }}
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
                        <DotLoader :label="folderLoading ? 'Loading files' : 'Searching files'" view-box="0 0 780 780" preserveAspectRatio="xMidYMid slice" start-at-edge/>
                      </div>
                    </Transition>

                    <Transition enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none" enter-from-class="opacity-0" enter-to-class="opacity-100"
                                leave-active-class="transition-opacity duration-200 ease-in motion-reduce:transition-none" leave-from-class="opacity-100" leave-to-class="opacity-0">
                      <div v-show="!libraryLoading" :inert="libraryLoading" class="flex min-w-0 flex-1 flex-col">

                        <!-- The Library is empty -->
                        <EmptyLibrary v-if="!libraryItems.length && !props.search && !props.libraryItems?.length"
                                      :is-trash="props.isTrash" :current-folder="props.currentFolder"
                                      :open-new-folder="() => librarySidebar?.openNewFolder()" :open-file-picker="() => libraryUploads?.openFilePicker()"/>

                        <!-- No files found -->
                        <EmptyNoFilesFound v-if="!libraryItems.length && (props.search || props.libraryItems?.length)"
                                           :search="props.search" :has-file-type-filter="selectedFileTypes !== null"
                                           :can-clear-search="Boolean(searchFilesForm.search)" :clear-search="clearSearch"/>

                        <!-- Library view transition -->
                        <Transition
                          mode="out-in"
                          @before-enter="syncViewSpacing"
                          enter-active-class="transition-opacity duration-160 ease-out motion-reduce:transition-none"
                          enter-from-class="opacity-0"
                          enter-to-class="opacity-100"
                          leave-active-class="pointer-events-none transition-opacity duration-120 ease-in motion-reduce:transition-none"
                          leave-from-class="opacity-100"
                          leave-to-class="opacity-0">

                        <!-- Library files -->
                        <ItemGrid v-if="libraryItems.length && libraryView === 'grid'" key="grid" ref="itemGrid"
                                  :items="sortedLibraryItems" :size="gridSize[0]" :selection="selection" :selected-uids="selectedUids" :details-uid="detailsUid"
                                  :activate-item="activateItem" :show-preview="showPreview" :show-context-menu="showContextMenu"/>

                        <!-- Library table -->
                        <ItemTable v-else-if="libraryItems.length && libraryView === 'table'" key="table" ref="itemTable"
                                   :items="sortedLibraryItems" :size="tableControlSize" :selection="selection" :all-selected="allSelected"
                                   :selected-uids="selectedUids" :details-uid="detailsUid" :sort-by="props.sortBy" :sort-direction="props.sortDirection"
                                   :update-sort="updateSort" :activate-item="activateItem" :show-preview="showPreview" :show-context-menu="showContextMenu"/>
                        </Transition>

                        <div v-if="selectionMarquee" class="pointer-events-none absolute z-30 border border-primary bg-primary/15"
                             :style="{left: `${selectionMarquee.x}px`, top: `${selectionMarquee.y}px`, width: `${selectionMarquee.width}px`, height: `${selectionMarquee.height}px`}"/>
                      </div>
                    </Transition>
                  </div>
                </ContextMenuTrigger>

                <ContextMenuContent class="w-56" @close-auto-focus="event => { if (renameDialog.isOpen || deleteFileAlertDialog.isOpen || deleteMultipleFilesAlertDialog.isOpen) event.preventDefault(); }">
                  <ItemContextMenu :context-item="contextItem" :selected-uids="selectedUids" :is-trash="props.isTrash" :current-folder="props.currentFolder"
                                   :moving-files="movingFiles" :move-folder-nodes="moveFolderNodes" :expanded-folder-uids="expandedFolderUids" :move-context-items="moveContextItems"
                                   :show-preview="showPreview" :open-rename-dialog="openRenameDialog" :open-new-folder="() => librarySidebar?.openNewFolder()"
                                   :download-file="(item, format) => downloadFile.submit(item, format)" :download-archive="downloadArchive"
                                   :trash-action-processing="trashActionProcessing" :delete-file-processing="deleteFileAlertDialog.processing"
                                   :delete-multiple-files-processing="deleteMultipleFilesAlertDialog.processing"
                                   :restore-file="uid => restoreFilesForm.handleSubmit([uid])"
                                   :confirm-delete-file="item => deleteFileAlertDialog.show({uid: item.uid, name: item.name})"
                                   :show-delete-multiple-files-alert-dialog="showDeleteMultipleFilesAlertDialog"/>
                </ContextMenuContent>
              </ContextMenu>
          </PageSectionContent>
        </PageSection>
      </Page>

      <!-- Library status bar -->
      <footer class="relative z-10 flex h-topbar-height-xs shrink-0 items-center justify-end gap-4 px-4">

        <!-- Library path -->
        <Breadcrumbs :breadcrumbs="props.breadcrumbs" :sort-by="props.sortBy" :sort-direction="props.sortDirection"/>

        <!-- Items -->
        <Tooltip>
          <TooltipTrigger as-child>

            <!-- Items -->
            <Badge role="status" variant="ghost" size="default" class="ml-auto">
              {{ libraryItems.length }} items
            </Badge>
          </TooltipTrigger>

          <TooltipContent>Items</TooltipContent>
        </Tooltip>

        <!-- Item size -->
        <Tooltip>
          <TooltipTrigger as-child>

            <!-- Item size -->
            <Badge as="div" variant="ghost" size="default" class="gap-2">
              <Maximize2/>

              <!-- Item size slider -->
              <Slider v-model="viewSize" class="w-24" :min="libraryView === 'grid' ? 8 : 0" :max="libraryView === 'grid' ? 20 : tableSizing.steps.length - 1" :step="1" size="sm"/>
            </Badge>
          </TooltipTrigger>

          <TooltipContent>Item size</TooltipContent>
        </Tooltip>

        <!-- Floating selection toolbar -->
        <div v-if="selectedUids.length" role="group" class="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg">

          <!-- Selection count -->
          <span role="status" class="px-2 text-xs font-medium whitespace-nowrap">
            {{ selectedUids.length }} of {{ libraryItems.length }} selected
            <span class="mx-1">·</span>
            {{ selectedSizeFormatted }}
          </span>

          <!-- Deselect All -->
          <Button type="button" v-if="allSelected" variant="secondary" size="sm" @click="selection?.clear()">
            <Square/>
            Deselect All
          </Button>

          <!-- Select All -->
          <Button type="button" v-else variant="secondary" size="sm" @click="selection?.selectAll()">
            <SquareCheck/>
            Select All
          </Button>

          <!-- Selected Media Actions -->
          <ButtonGroup v-if="props.isTrash">
            <Button type="button" variant="secondary" size="sm" :disabled="trashActionProcessing" @click="restoreFilesForm.handleSubmit(selectedUids)">
              <RotateCcw/>
              Restore
            </Button>
            <Button v-if="singleSelectedItem" type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" @click="deleteFileAlertDialog.show({uid: singleSelectedItem.uid, name: singleSelectedItem.name})">
              <Trash2/>
              Delete permanently
            </Button>
            <Button v-else type="button" variant="destructive" size="sm" :disabled="trashActionProcessing" @click="showDeleteMultipleFilesAlertDialog()">
              <Trash2/>
              Delete permanently
            </Button>
          </ButtonGroup>
          <ButtonGroup v-else-if="!props.isTrash">

            <!-- Move to Trash -->
            <Button type="button" variant="destructive" size="sm" :disabled="deleteMultipleFilesAlertDialog.processing" @click="showDeleteMultipleFilesAlertDialog()">
              <Trash2/>
              <span class="sr-only sm:not-sr-only">Move to Trash</span>
            </Button>
          </ButtonGroup>

          <!-- Clear Selection -->
          <Button type="button" variant="ghost" size="icon-sm" @click="selection?.clear()">
            <X/>
          </Button>
        </div>

      </footer>
    </div>

    <!-- File details sidebar -->
    <LibraryDetailsSidebar ref="detailsSidebar" :item="selectedFile" :read-only="props.isTrash"/>
  </div>

  <AlertDialog
    :open="deleteFileAlertDialog.isOpen"
    :dismissible="!deleteFileAlertDialog.processing"
    :processing="deleteFileAlertDialog.processing"
    @update:open="open => { if (!deleteFileAlertDialog.processing) deleteFileAlertDialog.setOpen(open); }">
    <AlertDialogContent>
      <AlertDialogHeader class="min-w-0">
        <AlertDialogTitle class="flex min-w-0 items-center justify-center"><span class="shrink-0">{{ deleteFileActionLabel }}&nbsp;</span>
          <FileName optimize class="min-w-0 max-w-56">"{{ deleteFileAlertDialog.name }}"?</FileName>
        </AlertDialogTitle>
        <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore this item from Trash.' }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>

        <!-- Move to Trash -->
        <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">

          <!-- Move to Trash -->
          <Button size="default" type="button" variant="destructive" :loading="deleteFileAlertDialog.processing">
            {{ deleteFileActionLabel }}
          </Button>
        </AlertDialogAction>

        <!-- Cancel -->
        <AlertDialogCancel type="button" variant="primary" :disabled="deleteFileAlertDialog.processing">
          Cancel
        </AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

  <AlertDialog
    :open="deleteMultipleFilesAlertDialog.isOpen"
    :dismissible="!deleteMultipleFilesAlertDialog.processing"
    :processing="deleteMultipleFilesAlertDialog.processing"
    @update:open="open => { if (!deleteMultipleFilesAlertDialog.processing) deleteMultipleFilesAlertDialog.setOpen(open); }">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ props.isTrash ? 'Permanently delete' : 'Move' }} {{ deleteMultipleCount }} selected {{ deleteMultipleCount === 1 ? 'item' : 'items' }}{{ props.isTrash ? '?' : ' to Trash?' }}
        </AlertDialogTitle>
        <AlertDialogDescription>{{ props.isTrash ? 'This action cannot be undone.' : 'You can restore these items from Trash.' }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>

        <!-- Move to Trash -->
        <AlertDialogAction as-child variant="destructive" @click.prevent="deleteMultipleFilesAlertDialog.handleSubmit()">

          <!-- Move to Trash -->
          <Button size="default" type="button" variant="destructive" :loading="deleteMultipleFilesAlertDialog.processing">
            <Trash2/>
            {{ deleteFileActionLabel }}
          </Button>
        </AlertDialogAction>

        <!-- Cancel -->
        <AlertDialogCancel type="button" variant="outline" :disabled="deleteMultipleFilesAlertDialog.processing">
          <X/>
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
                  <InputGroupInput
                    id="rename-file-name"
                    type="text"
                    v-model="renameDialog.name"
                    required
                    :maxlength="255 - renameSuffix.length"
                    :disabled="renameDialog.processing"/>
                  <InputGroupAddon v-if="renameSuffix" align="inline-end">{{ renameSuffix }}</InputGroupAddon>
                </InputGroup>
                <FieldError v-if="renameDialog.errors.name" :errors="[renameDialog.errors.name]"/>
              </FieldContent>
            </Field>
          </FieldGroup>
        </form>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>

          <!-- Cancel -->
          <Button type="button" variant="outline" size="default" :disabled="renameDialog.processing">
            Cancel
          </Button>
        </DialogClose>

        <!-- Save -->
        <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameDialog.processing" :disabled="renameDialog.processing">
          Save
        </Button>
      </DialogFooter>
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
