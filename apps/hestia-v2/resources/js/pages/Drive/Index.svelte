<script lang="ts">
    import { HardDrive } from 'lucide-svelte';

    void [ChevronRightIcon, DownloadIcon, FileIcon, FileUpIcon, FolderUpIcon, Grid2x2Icon, HardDriveIcon, HouseIcon, ImageIcon, ImagesIcon, ListIcon, PencilIcon, PlusIcon, Trash2Icon, Avatar, ButtonGroup, Card, ContextMenu, Dialog, Empty, Form, Grid, Sidebar, Table];

    import { Link, router } from '@inertiajs/svelte';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import FileIcon from '@lucide/svelte/icons/file';
    import FileUpIcon from '@lucide/svelte/icons/file-up';
    import FolderUpIcon from '@lucide/svelte/icons/folder-up';
    import Grid2x2Icon from '@lucide/svelte/icons/grid-2x2';
    import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
    import HouseIcon from '@lucide/svelte/icons/house';
    import ImageIcon from '@lucide/svelte/icons/image';
    import ImagesIcon from '@lucide/svelte/icons/images';
    import ListIcon from '@lucide/svelte/icons/list';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import { SvelteSet } from 'svelte/reactivity';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';
    import { loading } from '$lib/stores/loading.svelte';
    import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
    import DriveController from '@/actions/App/Http/Controllers/DriveController';
    import FileController from '@/actions/App/Http/Controllers/FileController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import * as Avatar from '@/components/ui/avatar';
    import { Button } from '@/components/ui/button';
    import * as ButtonGroup from '@/components/ui/button-group';
    import * as Card from '@/components/ui/card';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form/';
    import * as Grid from '@/components/ui/grid';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import { preview } from '@/components/ui/preview';
    import { Separator } from '@/components/ui/separator';
    import * as Sidebar from '@/components/ui/sidebar';
    import * as Table from '@/components/ui/table';
    import { droppableFolder } from '@/lib/actions/droppableFolder';
    import { createExternalDrop } from '@/lib/stores/externalDrop';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Category } from '@/lib/types/categories';
    import type { DriveItem } from '@/lib/types/drive';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { isSystemJunkFile } from '@/lib/utils/general';
    import { resolveIcon } from '@/lib/utils/icons';
    import { navigateGridItems, getGridWidth } from '@/lib/utils/navigation';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import BottomBar from '@/components/BottomBar.svelte';
    import { externalDrop } from '@/lib/actions/externalDrop';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import FlameIcon from '@lucide/svelte/icons/flame';
    import AppSidebar from '@/components/AppSidebar.svelte';
    import PageSelector from '@/components/PageSelector.svelte';

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        selectedFolder: DriveItem | null;
        driveItems: DriveItem[];
    }

    let { categories, selectedCategory, selectedFolder, driveItems }: Props = $props();

    let filteredDriveItems = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? driveItems
            : driveItems.filter((item: DriveItem) => item.name.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
    );

    const previewItems = $derived(
        filteredDriveItems.filter((i) => !i.isFolder).map((i) => ({
            src: FileController.stream(i.uid).url,
            title: i.name,
            type: i.type,
            albumArtUrl: i.thumbUrl
        }))
    );

    let selectableItemsUids = $derived(filteredDriveItems.map((i) => i.uid));

    // Drop Overlay
    const {
        handleExternalDragEnter,
        handleExternalDragLeave,
        handleExternalDrop
    } = createExternalDrop(uploadDriveItems);

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let newFolderDialog = createDialog({ name: 'New Folder' });
    let renameDriveItemDialog = createDialog({ name: '', newName: '' });
    let deleteDriveItemDialog = createDialog();
    let deleteMultipleDriveItemsDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function selectDriveItem(item: DriveItem) {
        if (item.isFolder) {
            router.visit(`/drive/${item.uid}`);

            return;
        }

        // Open Preview
        const selectedPreviewItem = previewItems.find((i) => i.src === FileController.stream(item.uid).url);

        if (selectedPreviewItem) {
            preview.open(previewItems, selectedPreviewItem);
        }
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onModArrowDown: () => {
                if ($selected.size === 1 && !preview.open) {
                    const item = filteredDriveItems.find((item: DriveItem) => item.uid === get(lastSelected));

                    if (item) {
                        selectDriveItem(item);
                    }
                }
            },
            onArrowUp: () => {
                if (!preview.open) {
                    const gridWidth = getGridWidth();
                    navigateGridItems(filteredDriveItems, (item) => item.uid, 'up', gridWidth);
                }
            },
            onArrowDown: () => {
                if (!preview.open) {
                    const gridWidth = getGridWidth();
                    navigateGridItems(filteredDriveItems, (item) => item.uid, 'down', gridWidth);
                }
            },
            onArrowLeft: () => {
                if (!preview.open) {
                    const gridWidth = getGridWidth();
                    navigateGridItems(filteredDriveItems, (item) => item.uid, 'left', gridWidth);
                }
            },
            onArrowRight: () => {
                if (!preview.open) {
                    const gridWidth = getGridWidth();
                    navigateGridItems(filteredDriveItems, (item) => item.uid, 'right', gridWidth);
                }
            },
            onEnter: () => {
                if ($selected.size === 1 && !preview.open) {
                    const item = filteredDriveItems.find((item: DriveItem) => item.uid === get(lastSelected));

                    if (item) {
                        selectDriveItem(item);
                    }
                }
            },
            onEscape: () => {
                if (!preview.open) {
                    resetSelection();
                }
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) {
                    deleteMultipleDriveItemsDialog.open();
                }
            },
            onSelectAll: () => {
                selected.set(new Set(filteredDriveItems.map((item: DriveItem) => item.uid)));
            },
            onSave: () => {
                if (newFolderDialog.isOpen) {
                    const form = document.getElementById('NewFolderForm') as HTMLFormElement;
                    form?.requestSubmit();
                } else if (renameDriveItemDialog.isOpen) {
                    const form = document.getElementById('renameDriveItemForm') as HTMLFormElement;
                    form?.requestSubmit();
                }
            },
            allowWhenDialogOpen: {
                onSave: () => {
                    return true;
                }
            },
            allowInInput: {
                onSave: () => {
                    return true;
                }
            }
        });
    });

    // endregion

    // region --- Sidebar Expand ---------------------------------------------------------------------------------------
    function collectAllUids(items: Category[]): string[] {
        return items.flatMap((item) => [item.uid, ...collectAllUids(item.items)]);
    }

    let expandedItems = $derived(new SvelteSet<string>(collectAllUids(selectedCategory.items)));

    function toggleExpanded(uid: string) {
        if (expandedItems.has(uid)) {
            expandedItems.delete(uid);
        } else {
            expandedItems.add(uid);
        }
    }

    // endregion

    // region --- Virtual Scroll ---------------------------------------------------------------------------------------
    let gridContainer = $state<HTMLElement | null>(null);
    let gridVisibleItems = $state<DriveItem[]>([]);
    let gridIndex = $state(0);
    let gridPreviousData: DriveItem[] = [];

    $effect(() => {
        if (filteredDriveItems !== gridPreviousData) {
            gridPreviousData = filteredDriveItems;
            gridVisibleItems = [];
            gridIndex = 0;

            if (filteredDriveItems.length > 0) {
                loadNextGridChunk();
            }
        }
    });

    function loadNextGridChunk() {
        if (gridIndex >= filteredDriveItems.length) {
            return;
        }

        const chunkSize = gridIndex === 0 ? 100 : 500;
        gridVisibleItems = [...gridVisibleItems, ...filteredDriveItems.slice(gridIndex, gridIndex + chunkSize)];
        gridIndex += chunkSize;
    }

    function setupGridSentinel(node: HTMLElement) {
        if (!gridContainer) {
            return {
                destroy: () => {
                }
            };
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadNextGridChunk();
                }
            },
            { root: gridContainer, rootMargin: '200px 0px', threshold: 0 }
        );

        observer.observe(node);

        return { destroy: () => observer.disconnect() };
    }

    // endregion

    // region --- New Folder -------------------------------------------------------------------------------------------
    async function createNewFolder() {
        if (!newFolderDialog.state.name.trim()) {
            toast.error('Name cannot be empty');

            return;
        }

        router.post(
            DriveController.newFolder(),
            {
                categoryUid: selectedCategory.uid,
                parentFolderUid: selectedFolder?.uid || '',
                name: newFolderDialog.state.name
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                },
                onSuccess: () => {
                    resetSelection();
                    newFolderDialog.close();
                },
                onError: (error) => {
                    toast.error(error.message);
                }
            }
        );
    }

    // endregion

    // region --- Upload Drive Item ------------------------------------------------------------------------------------
    let uploadFileInput: HTMLInputElement;
    let uploadFolderInput: HTMLInputElement;

    function triggerUploadFileInput() {
        uploadFileInput.click();
    }

    function triggerUploadFolderInput() {
        uploadFolderInput.click();
    }

    async function handleUploadDriveItems(event: Event) {
        const filesList = (event.target as HTMLInputElement).files;

        if (!filesList || filesList.length === 0) {
            return;
        }

        await uploadDriveItems(Array.from(filesList));
    }

    async function uploadDriveItems(files: globalThis.File[]) {
        if (!files || files.length === 0) {
            return;
        }

        const cleanFiles = files.filter((file) => !isSystemJunkFile(file.name, file.size));

        if (cleanFiles.length === 0) {
            toast.error('No valid files to upload');

            return;
        }

        const hasFolderStructure = cleanFiles.some((f) => {
            return f.webkitRelativePath && f.webkitRelativePath.includes('/');
        });

        if (hasFolderStructure) {
            const rootFolderName = cleanFiles[0].webkitRelativePath.split('/')[0];

            let foldersExists = false;

            await new Promise((resolve) => {
                router.post(
                    DriveController.checkIfFolderExists(),
                    {
                        categoryUid: selectedCategory.uid,
                        parentFolderUid: selectedFolder?.uid ?? null,
                        folderName: rootFolderName
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: () => {
                            foldersExists = true;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });

            if (foldersExists) {
                toast.error('folder already exists');

                return;
            }
        }

        progressDialog.open();
        progressDialog.state.title = 'Uploading items';
        progressDialog.state.itemsProcessed = 0;
        progressDialog.state.itemsTotal = cleanFiles.length;
        progressDialog.state.currentProgressPercentage = 0;

        let failCount = 0;

        for (const file of cleanFiles) {
            const formData = new FormData();

            if (file.webkitRelativePath) {
                formData.append('file', new File([file], file.webkitRelativePath, { type: file.type }));
            } else {
                formData.append('file', file);
            }

            if (selectedCategory?.uid) {
                formData.append('categoryUid', selectedCategory.uid);
            }

            if (selectedFolder?.uid) {
                formData.append('targetFolderUid', selectedFolder.uid);
            }

            await new Promise((resolve) => {
                router.post(DriveController.upload(), formData, {
                    preserveState: true,
                    preserveScroll: true,
                    onError: () => {
                        failCount++;
                    },
                    onFinish: () => {
                        progressDialog.state.itemsProcessed++;

                        progressDialog.state.currentProgressPercentage = Math.round(
                            (progressDialog.state.itemsProcessed / progressDialog.state.itemsTotal) * 100
                        );
                        resolve(null);
                    }
                });
            });
        }

        setTimeout(() => {
            progressDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to upload`);
            }
        }, 1000);
    }

    // endregion

    // region --- Rename Drive Item ------------------------------------------------------------------------------------
    async function renameDriveItem() {
        const driveItemUid = renameDriveItemDialog.target?.uid;

        if (!driveItemUid) {
            return;
        }

        if (!renameDriveItemDialog.state.newName.trim()) {
            toast.error('Name cannot be empty');

            return;
        }

        if (renameDriveItemDialog.state.name === renameDriveItemDialog.state.newName) {
            renameDriveItemDialog.close();

            return;
        }

        router.post(
            DriveController.rename(),
            {
                driveItemUid: driveItemUid,
                newName: renameDriveItemDialog.state.newName
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Renaming items');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => renameDriveItemDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to rename item'));
                }
            }
        );
    }

    // endregion

    // region --- Move Drive Item --------------------------------------------------------------------------------------
    async function moveDriveItem(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) {
            return;
        }

        if (selectedFolder && targetUid === selectedFolder.uid) {
            const allAlreadyHere = uids.every((uid) => {
                const item = driveItems.find((i) => i.uid === uid);

                return item !== undefined;
            });

            if (allAlreadyHere) {
                toast.error('Items are already in this location');

                return;
            }
        }

        if (categories.some((i) => i.uid === targetUid)) {
            const hasNonFolders = uids.some((uid) => {
                const item = driveItems.find((i: DriveItem) => i.uid === uid);

                return item && !item.isFolder;
            });

            if (hasNonFolders) {
                toast.error('Cannot move files into a top-level category');

                return;
            }
        }

        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Moving items';

        for (const itemUid of uids) {
            await new Promise((resolve) => {
                router.post(
                    DriveController.move(),
                    {
                        driveItemUid: itemUid,
                        targetUid: targetUid || ''
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: () => {
                            failCount++;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });
        }

        selected.set(new Set());
        lastSelected.set(null);

        setTimeout(() => {
            progressDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to move`);
            }
        }, 1000);
    }

    // endregion

    // region --- Download Drive Item ----------------------------------------------------------------------------------
    async function downloadDriveItem(driveItem: DriveItem) {
        progressDialog.open();
        progressDialog.state.title = 'Downloading items';

        try {
            fetch(DriveController.download().url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ driveItemUid: driveItem.uid })
            })
                .then((res) => {
                    if (!res.ok) {
                        toast.error('Failed to download item');

                        return;
                    }

                    const contentDisposition = res.headers.get('Content-Disposition');
                    const filenameMatch = contentDisposition?.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
                    const filename = filenameMatch?.[1] ?? 'download';

                    return res.blob().then((blob) => {
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = filename;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                    });
                });
        } catch (error) {
            toast.error((error as Error).message);
        }

        setTimeout(() => {
            progressDialog.close();
        }, 1000);
    }

    // endregion

    // region --- Download Multiple Drive Items ------------------------------------------------------------------------
    async function downloadMultipleDriveItems() {
        let uids = Array.from($selected);

        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Downloading items';

        for (const uid of uids) {
            try {
                fetch(DriveController.download().url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ driveItemUid: uid })
                })
                    .then((res) => {
                        if (!res.ok) {
                            toast.error('Failed to download item');
                            failCount++;

                            return;
                        }

                        const contentDisposition = res.headers.get('Content-Disposition');
                        const filenameMatch = contentDisposition?.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
                        const filename = filenameMatch?.[1] ?? 'download';

                        return res.blob().then((blob) => {
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = filename;
                            document.body.appendChild(a);
                            a.click();
                            a.remove();
                            URL.revokeObjectURL(url);
                        });
                    });

            } catch (error) {
                toast.error((error as Error).message);
                failCount++;
            }
        }

        setTimeout(() => {
            resetSelection();
            progressDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to download`);
            }
        }, 1000);
    }

    // endregion

    // region --- Delete Drive Item ------------------------------------------------------------------------------------
    async function deleteDriveItem(driveItemUid?: string): Promise<void> {
        const uid = driveItemUid ?? deleteDriveItemDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            DriveController.delete(),
            {
                driveItemUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Deleting Item');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => deleteDriveItemDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to delete item'));
                }
            }
        );
    }

    // endregion

    // region --- Delete Multiple Drive Items --------------------------------------------------------------------------
    async function deleteMultipleDriveItems(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        loading.startLoading('Deleting Items');
        loading.hold();

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    DriveController.delete(),
                    {
                        driveItemUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: () => {
                            failCount++;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });
        }

        loading.finishLoading(1000, () => {
            resetSelection();
            deleteMultipleDriveItemsDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to delete`);
            }
        });
    }

    // endregion

    // region --- Update Thumb -----------------------------------------------------------------------------------------
    let updateThumbFileInput: HTMLInputElement;
    let folderThumbBeingChanged: DriveItem | null = null;

    function openUpdateThumbDialog(driveItem: DriveItem) {
        folderThumbBeingChanged = driveItem;
        updateThumbFileInput.click();
    }

    async function handleThumbFileSelect(event: Event) {
        const input = event.target as HTMLInputElement;
        const newThumbFile = input.files?.[0];

        if (!newThumbFile) {
            return;
        }

        if (!newThumbFile.type.startsWith('image/')) {
            toast.error('Please select an image file');

            return false;
        }

        if (!folderThumbBeingChanged) {
            toast.error('No folder selected');
            input.value = '';

            return;
        }

        const formData = new FormData();
        formData.append('driveItemUid', folderThumbBeingChanged.uid);
        formData.append('newThumbFile', newThumbFile);

        router.post(
            DriveController.updateThumb(),
            formData,
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    progressDialog.open();
                    progressDialog.state.title = 'Updating Thumb';
                },
                onError: (error) => {
                    setTimeout(() => {
                        toast.error(error.message);
                    }, 1000);
                },
                onFinish: () => {
                    setTimeout(() => {
                        resetSelection();
                        progressDialog.close();
                    }, 1000);
                }
            }
        );

        input.value = '';
        folderThumbBeingChanged = null;
    }

    // endregion

    // region --- Delete Thumb -----------------------------------------------------------------------------------------
    async function deleteThumb(item: DriveItem) {
        const uid = item.uid;

        if (!uid) {
            return;
        }

        router.post(
            DriveController.deleteThumb(),
            {
                driveItemUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    progressDialog.open();
                    progressDialog.state.title = 'Deleting Thumb';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: (error) => {
                    setTimeout(() => {
                        toast.error(error.message);
                    }, 1000);
                },
                onFinish: () => {
                    setTimeout(() => {
                        progressDialog.close();
                    }, 1000);
                }
            }
        );
    }

    // endregion

    // region --- Update Category View ---------------------------------------------------------------------------------
    async function updateCategoryView(view: string): Promise<void> {
        router.post(
            CategoryController.updateData(),
            {
                categoryUid: selectedCategory.uid,
                key: 'view',
                value: view
            },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                },
                onError: (error) => {
                    toast.error(error.message);
                }
            }
        );
    }

    // endregion
</script>

{#snippet renderItems({ category })}
    {#each category.items as driveFolder (`category-${driveFolder.uid}`)}
        <Sidebar.MenuItem>
            <ContextMenu.Root>
                <ContextMenu.Trigger>
                    <Sidebar.MenuButton
                        variant={(selectedFolder?.uid ?? selectedCategory.uid) === driveFolder.uid ? 'default' : 'ghost'}>
                        {#snippet child({ props })}
                            <div use:droppableFolder={{ targetUid: driveFolder.uid, onDrop: moveDriveItem }}>
                                <Link href={driveFolder.url} {...props}>
                                    {@const Icon = resolveIcon(driveFolder.icon)}
                                    <div class="flex items-center  gap-2 w-full">
                                        <Icon class="size-4" />
                                        <span class="truncate">{driveFolder.name}</span>
                                    </div>
                                </Link>
                            </div>
                        {/snippet}
                    </Sidebar.MenuButton>
                </ContextMenu.Trigger>

                <ContextMenu.Content>
                    {@render renderContextMenuItems({ driveItem: driveFolder })}
                </ContextMenu.Content>
            </ContextMenu.Root>

            {#if driveFolder.items.length > 0}
                <Sidebar.MenuAction onclick={() => toggleExpanded(driveFolder.uid)}>
                    <ChevronRightIcon
                        class={expandedItems.has(driveFolder.uid) ? 'rotate-90 transition-transform duration-200' : 'transition-transform duration-200'} />
                </Sidebar.MenuAction>

                {#if expandedItems.has(driveFolder.uid)}
                    <ul class="pl-4 space-y-1">
                        {@render renderItems({ category: driveFolder })}
                    </ul>
                {/if}
            {/if}
        </Sidebar.MenuItem>
    {/each}
{/snippet}

{#snippet renderContextMenuItems({ driveItem })}

    <!-- Drive Item Name -->
    <ContextMenu.Item disabled>
        <ImageIcon />
        {driveItem.name}
    </ContextMenu.Item>

    <!-- Separator -->
    <ContextMenu.Separator />

    <!-- Rename -->
    <ContextMenu.Item
        onclick={() => renameDriveItemDialog.open(driveItem, { name: driveItem.name, newName: driveItem.name})}>
        <PencilIcon />
        Rename
    </ContextMenu.Item>

    <!-- Thumb -->
    {#if categories.length > 1}
        <ContextMenu.Sub>

            <!-- Thumb -->
            <ContextMenu.SubTrigger>
                <ImageIcon />
                Thumb
            </ContextMenu.SubTrigger>

            <ContextMenu.SubContent>

                <!-- Update Thumb -->
                <ContextMenu.Item
                    onclick={() => openUpdateThumbDialog(driveItem)}>
                    <ImageIcon />
                    Update Thumb
                </ContextMenu.Item>

                <!-- Delete Thumb -->
                <ContextMenu.Item onclick={() => deleteThumb(driveItem)}>
                    <Trash2Icon />
                    Delete Thumb
                </ContextMenu.Item>
            </ContextMenu.SubContent>
        </ContextMenu.Sub>
    {/if}

    <!-- Download Drive Item -->
    {#if $selected.size === 0 || $selected.size === 1}
        <ContextMenu.Item
            onclick={() => downloadDriveItem(driveItem)}>
            <DownloadIcon />
            Download
        </ContextMenu.Item>
    {:else}
        <!-- Download Multiple Drive Items -->
        <ContextMenu.Item
            onclick={() => downloadMultipleDriveItems()}>
            <DownloadIcon />
            Download ({$selected.size})
        </ContextMenu.Item>
    {/if}

    <!-- Delete Drive Item -->
    {#if $selected.size === 0 || $selected.size === 1}
        <ContextMenu.Item
            onclick={() => deleteDriveItemDialog.open(driveItem)}>
            <Trash2Icon />
            Delete
        </ContextMenu.Item>
    {:else}
        <!-- Delete Multiple Drive Items -->
        <ContextMenu.Item
            onclick={() => deleteMultipleDriveItemsDialog.open()}>
            <Trash2Icon />
            Delete ({$selected.size})
        </ContextMenu.Item>
    {/if}
{/snippet}

<AppLayout>

    <!-- Content -->
    <div
        class="w-full grow min-h-0 flex flex-row h-full gap-4"
        role="presentation"
        onclick={resetSelection}
        use:externalDrop={{
            onDragEnter: handleExternalDragEnter,
            onDragLeave: handleExternalDragLeave,
            onDrop: handleExternalDrop,
        }}
    >

        <div class="flex flex-col gap-4 w-[16rem] shrink-0 h-full">

            <!-- Page Selector -->
            <PageSelector />

            <!-- Sidebar -->
            <Sidebar.Content class="bg-card flex-1 min-h-0">
                <Sidebar.Group>

                    <!-- Category -->
                    <Sidebar.Menu>
                        <Sidebar.MenuItem>
                            <ContextMenu.Root>
                                <ContextMenu.Trigger>
                                    <Sidebar.MenuButton
                                        variant={selectedFolder === null ? 'default' : 'ghost'}>
                                        {#snippet child({ props })}
                                            <div
                                                use:droppableFolder={{ targetUid: selectedCategory.uid, onDrop: moveDriveItem }}>
                                                <Link href={DriveController.show(selectedCategory.uid).url}
                                                      {...props}>
                                                    <HouseIcon class="size-4" />
                                                    Home
                                                </Link>
                                            </div>
                                        {/snippet}
                                    </Sidebar.MenuButton>
                                </ContextMenu.Trigger>

                                <ContextMenu.Content>
                                </ContextMenu.Content>
                            </ContextMenu.Root>
                        </Sidebar.MenuItem>

                        {@render renderItems({ category: selectedCategory })}

                    </Sidebar.Menu>

                </Sidebar.Group>
            </Sidebar.Content>
        </div>

        <div class="flex flex-col items-center gap-4 grow min-w-0">

            <!-- Bottom Bar -->
            <BottomBar>

                <!-- Categories -->
                <CategoriesButtonGroup
                    module="drive"
                    categories={categories}
                    selectedCategory={selectedCategory}
                    onDrop={moveDriveItem}
                />

                <!-- Update View-->
                <ButtonGroup.Root class="ml-auto">

                    <!-- List -->
                    <Button variant={( selectedCategory.data?.view ?? 'list') === 'list' ? 'secondary' : 'ghost'}
                            onclick={() => updateCategoryView('list')}>
                        <ListIcon />
                    </Button>

                    <!-- Grid -->
                    <Button variant={(selectedCategory.data?.view ?? 'list') === 'grid' ? 'secondary' : 'ghost'}
                            onclick={() => updateCategoryView('grid')}>
                        <Grid2x2Icon />
                    </Button>
                </ButtonGroup.Root>

                <!-- New Folder -->
                <Button variant="ghost" onclick={() => newFolderDialog.open()}>
                    <PlusIcon />
                </Button>

                <!-- Upload Folder -->
                <Button variant="ghost" onclick={() => triggerUploadFileInput()}>
                    <FileUpIcon />
                </Button>

                <!-- Upload Photo or Video -->
                <Button variant="ghost" onclick={() => triggerUploadFolderInput()}>
                    <FolderUpIcon />
                </Button>

                <!-- Items Count -->
                <ItemsCount count={filteredDriveItems.length} selected={$selected.size} />

            </BottomBar>

            <Separator class="my-1" />

            <!-- Content: Drive Items -->
            <Card.Content class="p-0 gap-4" bind:ref={gridContainer}>
                {#if driveItems.length}
                    {#if filteredDriveItems.length}
                        {#if (selectedCategory.data?.view ?? 'list') === 'list'}
                            <Table.Root>
                                <Table.Header>
                                    <Table.Row>
                                        <Table.Head>File</Table.Head>
                                        <Table.Head class="w-1 xl:w-56">Extension</Table.Head>
                                        <Table.Head class="w-1 xl:w-56">Size</Table.Head>
                                        <Table.Head class="w-1 xl:w-56">Last Update</Table.Head>
                                    </Table.Row>
                                </Table.Header>
                                <Table.Body>
                                    {#each filteredDriveItems as driveItem (driveItem.uid)}
                                        <ContextMenu.Root>
                                            <ContextMenu.Trigger class="contents">
                                                <Table.Row
                                                    data-item
                                                    data-item-uid={driveItem.uid}
                                                    selectableItem={{uid: driveItem.uid, items: selectableItemsUids}}
                                                    isSelected={$selected.has(driveItem.uid)}
                                                    draggableItem={driveItem}
                                                    onclick={() => selectDriveItem(driveItem)}
                                                >

                                                    <!-- Name  -->
                                                    <Table.Cell>
                                                        <div class="flex items-center gap-4">

                                                            <Avatar.Root mini>
                                                                <Avatar.Image src={driveItem.thumbUrl}
                                                                              alt={driveItem.name} />
                                                                <Avatar.Fallback>
                                                                    <FileIcon />
                                                                </Avatar.Fallback>
                                                            </Avatar.Root>

                                                            <p class="truncate text-ellipsis">{driveItem.name}</p>
                                                        </div>
                                                    </Table.Cell>

                                                    <!-- Extension -->
                                                    <Table.Cell>
                                                        {driveItem.extensionFormatted}
                                                    </Table.Cell>

                                                    <!-- Size -->
                                                    <Table.Cell>
                                                        {driveItem.sizeFormatted}
                                                    </Table.Cell>

                                                    <!-- Last Updated -->
                                                    <Table.Cell>
                                                        {driveItem.updatedAtFormatted}
                                                    </Table.Cell>
                                                </Table.Row>
                                            </ContextMenu.Trigger>

                                            <ContextMenu.Content>
                                                {@render renderContextMenuItems({ driveItem: driveItem })}
                                            </ContextMenu.Content>
                                        </ContextMenu.Root>
                                    {/each}
                                </Table.Body>
                            </Table.Root>

                        {:else}
                            {@const sections = [
                                { label: 'Folders', items: gridVisibleItems.filter((i) => i.isFolder) },
                                {
                                    label: 'Photos',
                                    items: gridVisibleItems.filter((i) => !i.isFolder && i.type === 'image')
                                },
                                {
                                    label: 'Videos',
                                    items: gridVisibleItems.filter((i) => !i.isFolder && i.type === 'video')
                                },
                            ]}

                            {#each sections as section (section.label)}

                                {#if section.items.length > 0}
                                    <div class="space-y-2">
                                        <div class="flex items-center gap-4">
                                            <span class="text-muted whitespace-nowrap">{section.label}</span>
                                        </div>

                                        <Grid.Root>
                                            {#each section.items as driveItem (driveItem.uid)}
                                                <ContextMenu.Root>
                                                    <ContextMenu.Trigger>
                                                        <Grid.Item
                                                            uid={driveItem.uid}
                                                            isSelected={$selected.has(driveItem.uid)}
                                                            aspectRatio={driveItem.isFolder ? 'aspect-[3/4]' : 'aspect-square'}
                                                            selectableItem={{ uid: driveItem.uid, items: selectableItemsUids }}
                                                            draggableItem={driveItem}
                                                            droppableFolder={driveItem.isFolder ? { targetUid: driveItem.uid, onDrop: moveDriveItem } : undefined}
                                                            onclick={() => selectDriveItem(driveItem)}
                                                        >
                                                            <Grid.Image
                                                                src={driveItem.thumbUrl}
                                                                alt={driveItem.name}
                                                                isFolder={driveItem.isFolder}
                                                                isVideo={driveItem.type === 'video'}
                                                            />
                                                            <Grid.Overlay selected={$selected.has(driveItem.uid)} />
                                                            <Grid.Label>{driveItem.name}</Grid.Label>
                                                        </Grid.Item>
                                                    </ContextMenu.Trigger>

                                                    <ContextMenu.Content>
                                                        {@render renderContextMenuItems({ driveItem: driveItem })}
                                                    </ContextMenu.Content>
                                                </ContextMenu.Root>
                                            {/each}
                                        </Grid.Root>
                                    </div>
                                {/if}
                            {/each}

                            <div use:setupGridSentinel class="h-1 w-full"></div>
                        {/if}
                    {:else}

                        <!-- No results found -->
                        <NoResultsFound />
                    {/if}
                {:else}

                    <!-- No Items Yet -->
                    <Empty.Root>
                        <Empty.Header>
                            <Empty.Media>
                                <ImagesIcon />
                            </Empty.Media>
                            <Empty.Title>No Items Yet</Empty.Title>
                        </Empty.Header>
                    </Empty.Root>
                {/if}
            </Card.Content>
        </div>
    </div>


</AppLayout>

<!-- Progress Dialog -->
<ProgressDialog
    title={progressDialog.state.title}
    isOpen={progressDialog.isOpen}
    itemsProcessed={progressDialog.state.itemsProcessed}
    itemsTotal={progressDialog.state.itemsTotal}
    currentProgressPercentage={progressDialog.state.currentProgressPercentage}
/>

<!-- New Folder Dialog -->
<Dialog.Root bind:open={newFolderDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>New Folder</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Name -->
            <Form.InputBlock>
                <Label for="name">Name</Label>
                <Input
                    bind:value={newFolderDialog.state.name}
                    id="name"
                    name="name"
                    required
                    placeholder="Enter folder name"
                    autofocus
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => e.key === 'Enter' && createNewFolder()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Create -->
            <Button onclick={() => createNewFolder()}>Create</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Rename Drive Item Dialog -->
<Dialog.Root bind:open={renameDriveItemDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Rename "{renameDriveItemDialog.target?.name || ''}"</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Name -->
            <Form.InputBlock>
                <Label for="name">Name</Label>
                <Input
                    bind:value={renameDriveItemDialog.state.newName}
                    id="name"
                    name="name"
                    required
                    placeholder="Enter name"
                    autofocus
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => e.key === 'Enter' && renameDriveItem()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => renameDriveItem()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Drive Item Dialog -->
<Dialog.Root bind:open={deleteDriveItemDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete "{deleteDriveItemDialog.target?.name}"?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" autofocus onclick={() => deleteDriveItem()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Multiple Drive Items Dialog -->
<Dialog.Root bind:open={deleteMultipleDriveItemsDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete {$selected.size} Files</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" autofocus onclick={() => deleteMultipleDriveItems()}>
                Delete {$selected.size} Files
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Hidden Inputs -->
<div class="hidden">
    <!-- Upload Folder / Photo / Video -->
    <input type="file" multiple accept="image/*,video/*" bind:this={uploadFileInput}
           onchange={handleUploadDriveItems} />

    <!-- Upload Folder -->
    <input
        type="file"
        multiple
        bind:this={uploadFolderInput}
        onchange={handleUploadDriveItems}
        webkitdirectory
    />

    <!-- Update Thumb -->
    <input type="file" accept="image/*" bind:this={updateThumbFileInput} onchange={handleThumbFileSelect} />
</div>
