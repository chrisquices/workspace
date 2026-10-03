<script lang="ts">
    void [ArrowUpToLineIcon, FileTextIcon, FileUpIcon, FolderUpIcon, ImageIcon, PlusIcon, VideoIcon, ContextMenu, Dialog, Form, Table, View];

    import { router } from '@inertiajs/svelte';
    import ArrowUpToLineIcon from '@lucide/svelte/icons/arrow-up-to-line';
    import FileTextIcon from '@lucide/svelte/icons/file-text';
    import FileUpIcon from '@lucide/svelte/icons/file-up';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import FolderUpIcon from '@lucide/svelte/icons/folder-up';
    import ImageIcon from '@lucide/svelte/icons/image';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import VideoIcon from '@lucide/svelte/icons/video';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';

    import DriveController from '@/actions/App/Http/Controllers/DriveController';
    import Content from '@/components/Content.svelte';
    import DropOverlay from '@/components/DropOverlay.svelte';
    import Empty from '@/components/Empty.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import { isPreviewOpen, openPreview } from '@/components/preview/previewStore';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import Sidebar from '@/components/Sidebar.svelte';
    import SidebarItemAlt from '@/components/SidebarItemAlt.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import * as Table from '@/components/ui/table';
    import * as View from '@/components/ui/view';
    import AppLayout from '@/layouts/AppLayout.svelte';
    import { createExternalDrop, isExternalDragging } from '@/lib/stores/externalDrop';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Categories } from '@/lib/types/categories';
    import type { DriveItem } from '@/lib/types/drive';
    import type { SidebarItem } from '@/lib/types/files';
    import { isSystemJunkFile } from '@/lib/utils';
    import { navigateTableItems } from '@/lib/utils/navigation';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { isImage, isVideo } from '@/lib/utils/mime';
    import { downloadFile, updateFileThumb, deleteFileThumb } from '@/lib/utils/files';

    // Props
    interface Props {
        sidebarItems: SidebarItem[];
        selectedCategory: Categories;
        selectedFolder: DriveItem | null;
        driveItems: DriveItem[];
    }

    let { sidebarItems, selectedCategory, selectedFolder, driveItems }: Props = $props();

    let filteredDriveItems = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? driveItems
            : driveItems.filter((item: DriveItem) => item.name.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
    );

    let selectableItemsUids = $derived(driveItems.map((item: DriveItem) => item.uid));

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
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document.querySelector(`[data-item-uid="${uid}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    function selectDriveItem(item: DriveItem) {
        if (!item.mimeType) {
            router.visit(`/drive/${item.uid}`);
        } else {
            const uids: string[] = driveItems.filter((entry: DriveItem) => entry.mimeType).map((entry: DriveItem) => entry.uid);
            openPreview(uids, item.uid);
        }
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onModArrowDown: () => {
                if ($selected.size === 1 && !isPreviewOpen()) {
                    const item = filteredDriveItems.find((item: DriveItem) => item.uid === get(lastSelected));
                    if (item) selectDriveItem(item);
                }
            },
            onArrowUp: () => {
                navigateTableItems(-1, filteredDriveItems, $lastSelected, handleNavigate);
            },
            onArrowDown: () => {
                navigateTableItems(1, filteredDriveItems, $lastSelected, handleNavigate);
            },
            onEnter: () => {
                if ($selected.size === 1 && !isPreviewOpen()) {
                    const item = filteredDriveItems.find((item: DriveItem) => item.uid === get(lastSelected));
                    if (item) selectDriveItem(item);
                }
            },
            onEscape: () => {
                if (!isPreviewOpen()) {
                    resetSelection();
                }
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) deleteMultipleDriveItemsDialog.open();
            },
            onSelectAll: () => {
                selected.set(new Set(filteredDriveItems.map((item: DriveItem) => item.uid)));
            },
            onSave: () => {
                if (newFolderDialog.isOpen) {
                    const form = document.getElementById('newFolderForm') as HTMLFormElement;
                    form?.requestSubmit();
                }

                if (renameDriveItemDialog.isOpen) {
                    const form = document.getElementById('renameDriveItemForm') as HTMLFormElement;
                    form?.requestSubmit();
                }
            },
            allowWhenDialogOpen: {
                onSave: () => {
                    return newFolderDialog.isOpen || renameDriveItemDialog.isOpen;
                }
            },
            allowInInput: {
                onSave: () => {
                    return newFolderDialog.isOpen || renameDriveItemDialog.isOpen;
                }
            }
        });
    });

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
        if (gridIndex >= filteredDriveItems.length) return;
        const chunkSize = gridIndex === 0 ? 100 : 500;
        gridVisibleItems = [...gridVisibleItems, ...filteredDriveItems.slice(gridIndex, gridIndex + chunkSize)];
        gridIndex += chunkSize;
    }

    function setupGridSentinel(node: HTMLElement) {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) loadNextGridChunk();
            },
            { root: gridContainer, rootMargin: '200px 0px', threshold: 0 }
        );

        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    }

    // endregion

    // region --- New Folder -------------------------------------------------------------------------------------------
    function createNewFolder(): void {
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
                    newFolderDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Creating folder';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to create folder');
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
        if (!filesList || filesList.length === 0) return;

        await uploadDriveItems(Array.from(filesList));
    }

    async function uploadDriveItems(files: globalThis.File[]) {
        if (!files || files.length === 0) return;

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

            let folderExists = false;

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
                        onStart: () => {
                        },
                        onSuccess: () => {
                            successCount++;
                        },
                        onError: () => {
                            folderExists = true;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });

            if (folderExists) {
                toast.error('Folder already exists');
                return;
            }
        }

        progressDialog.open();
        progressDialog.state.title = 'Uploading items';
        progressDialog.state.itemsProcessed = 0;
        progressDialog.state.itemsTotal = cleanFiles.length;
        progressDialog.state.currentProgressPercentage = 0;

        let successCount = 0;
        let failCount = 0;

        for (const file of cleanFiles) {
            const formData = new FormData();

            if (file.webkitRelativePath) {
                formData.append('file', new File([file], file.webkitRelativePath, { type: file.type }));
            } else {
                formData.append('file', file);
            }

            if (selectedCategory?.uid) formData.append('categoryUid', selectedCategory.uid);
            if (selectedFolder?.uid) formData.append('targetFolderUid', selectedFolder.uid);

            await new Promise((resolve) => {
                router.post(DriveController.upload(), formData, {
                    preserveState: true,
                    preserveScroll: true,
                    onStart: () => {
                    },
                    onSuccess: () => {
                        successCount++;
                    },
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

            if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} uploaded successfully`);
            if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to upload`);
        }, 1000);
    }

    // endregion

    // region --- Rename Drive Item ------------------------------------------------------------------------------------
    function renameDriveItem(): void {
        const driveItemUid = renameDriveItemDialog.target?.uid;
        if (!driveItemUid) return;

        if (renameDriveItemDialog.state.newName.trim() === '') {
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
                    renameDriveItemDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Renaming items';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error(`Failed to rename`);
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

    // region --- Move Drive Item --------------------------------------------------------------------------------------
    async function moveDriveItem(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) return;

        if (selectedFolder && targetUid === selectedFolder.uid) {
            const allAlreadyHere = uids.every((uid) => {
                const item = driveItems.find((i: DriveItem) => i.uid === uid);
                return item !== undefined;
            });

            if (allAlreadyHere) {
                toast.error('Items are already in this location');
                return;
            }
        }

        if (sidebarItems.some((i) => i.isCategory && i.uid === targetUid)) {
            const hasNonFolders = uids.some((uid) => {
                const item = driveItems.find((i: DriveItem) => i.uid === uid);
                return item && !item.isFolder;
            });

            if (hasNonFolders) {
                toast.error('Cannot move files into a top-level category');
                return;
            }
        }

        let successCount = 0;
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
                        onStart: () => {
                        },
                        onSuccess: () => {
                            successCount++;
                        },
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

            if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} moved successfully`);
            if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to move`);
        }, 1000);
    }

    // endregion

    // region --- Download Drive Item ----------------------------------------------------------------------------------
    async function downloadDriveItem(uid: string) {
        progressDialog.open();
        progressDialog.state.title = 'Downloading items';

        try {
            await downloadFile(uid);

        } catch (error) {
            toast.error('Failed to download item');
        }

        setTimeout(() => {
            progressDialog.close();
        }, 1000);
    }

    // endregion

    // region --- Download Multiple Drive Items ------------------------------------------------------------------------
    async function downloadMultipleDriveItems() {
        let uids = Array.from($selected);

        let successCount = 0;
        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Downloading items';

        for (const uid of uids) {
            try {
                await downloadFile(uid);

                successCount++;
            } catch (error) {
                console.error('Download error:', error);
                toast.error('Failed to download item');
                failCount++;
            }
        }

        setTimeout(() => {
            resetSelection();

            progressDialog.close();

            if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} downloaded successfully`);
            if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to download`);
        }, 1000);
    }

    // endregion

    // region --- Delete Drive Item ------------------------------------------------------------------------------------
    async function deleteDriveItem(driveItemUid?: string): Promise<void> {
        const uid = driveItemUid ?? deleteDriveItemDialog.target?.uid;
        if (!uid) return;

        router.post(
            DriveController.delete(),
            {
                driveItemUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    deleteDriveItemDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Deleting item';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to delete item');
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

    // region --- Delete Multiple Drive Items --------------------------------------------------------------------------
    async function deleteMultipleDriveItems(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) return;

        let successCount = 0;
        let failCount = 0;

        deleteMultipleDriveItemsDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Deleting items';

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
                        onStart: () => {
                        },
                        onSuccess: () => {
                            successCount++;
                        },
                        onError: () => {
                            failCount++;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });


            setTimeout(() => {
                resetSelection();

                progressDialog.close();

                if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} deleted successfully`);
                if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to delete`);
            }, 1000);
        }
    }

    // endregion

    // region --- Update Thumb -----------------------------------------------------------------------------------------
    let updateThumbFileInput: HTMLInputElement;
    let albumThumbBeingChanged: DriveItem | null = null;

    function openUpdateThumbDialog(galleryItem: DriveItem) {
        albumThumbBeingChanged = galleryItem;
        updateThumbFileInput.click();
    }

    async function handleThumbFileSelect(event: Event) {
        const input = event.target as HTMLInputElement;
        const newThumbFile = input.files?.[0];

        if (!newThumbFile) return;

        if (!albumThumbBeingChanged) {
            toast.error('No album selected');
            input.value = '';
            return;
        }

        const targetUid = albumThumbBeingChanged.uid;

        await updateFileThumb(targetUid, newThumbFile);

        input.value = '';
        albumThumbBeingChanged = null;
    }

    // endregion

    // region --- Delete Thumb -----------------------------------------------------------------------------------------
    async function deleteThumb(item: DriveItem) {
        await deleteFileThumb(item.uid);
    }

    // endregion
</script>

<!-- Drop Overlay -->
<DropOverlay visible={$isExternalDragging} />

<AppLayout>

    <!-- Items Count -->
    <ItemsCount count={filteredDriveItems.length} selected={$selected.size} />

    <!-- Sidebar -->
    <Sidebar
        title="Drive"
        module="drive"
        direction="left"
        items={sidebarItems}
        selectedUid={selectedFolder?.uid ?? selectedCategory?.uid}
    >
        {#each sidebarItems as sidebarItem (sidebarItem.uid)}
            <SidebarItemAlt
                item={sidebarItem}
                selectedUid={selectedFolder?.uid ?? selectedCategory?.uid}
                isSelected={sidebarItem.uid === (selectedFolder?.uid ?? selectedCategory?.uid)}
                onDrop={moveDriveItem}
                onRename={(item) => renameDriveItemDialog.open(item, { name: item.name, newName: item.name })}
                onDelete={(item) => deleteDriveItemDialog.open(item)}
            />
        {/each}
    </Sidebar>

    <!-- Content -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">
            <Content
                class="overflow-y-auto flex-grow min-h-0 {selectedCategory?.data?.view === 'grid' ? 'px-6' : ''}"
                externalDrop={{
                    onDragEnter: handleExternalDragEnter,
                    onDragLeave: handleExternalDragLeave,
                    onDrop: handleExternalDrop,
                }}
            >

                <!-- Drive Items -->
                {#if driveItems.length}
                    {#if filteredDriveItems.length}
                        {@const sections = [
                            { label: 'Folders', items: filteredDriveItems.filter((i) => i.isFolder) },
                            { label: 'Files', items: filteredDriveItems.filter((i) => !i.isFolder) },
                        ]}

                        {#each sections as section}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} class="{selectedCategory?.data?.view === 'grid' ? '' : 'px-6'}" />
                            {/if}

                            <View.Container mode={selectedCategory?.data?.view === 'grid' ? 'grid-media' : 'table'}>
                                {#each section.items as item}
                                    <View.Item
                                        mode={selectedCategory?.data?.view === 'grid' ? 'grid-media' : 'table'}
                                        uid={item.uid}
                                        name={item.name}
                                        thumbUrl={item.thumbUrl}
                                        aspectRatio={item.isFolder ? 'aspect-[3/4]' : 'aspect-square'}
                                        itemsSelectedCount={$selected.size}
                                        selectableItem={{ uid: item.uid, items: selectableItemsUids }}
                                        draggableItem={item}
                                        droppableFolder={{ targetUid: item.uid, onDrop: moveDriveItem }}
                                        onclick={() => selectDriveItem(item)}
                                        isSelected={$selected.has(item.uid)}
                                        isVideo={isVideo(item.mimeType)}
                                        onRename={() => renameDriveItemDialog.open(item, { name: item.name, newName: item.name })}
                                        onDownload={() => downloadDriveItem(item.uid)}
                                        onDownloadMultiple={() => downloadMultipleDriveItems()}
                                        onDelete={() => deleteDriveItemDialog.open(item)}
                                        onDeleteMultiple={() => deleteMultipleDriveItemsDialog.open()}
                                        onThumbUpdate={() => openUpdateThumbDialog(item)}
                                        onThumbDelete={() => deleteThumb(item)}
                                    >

                                        <!-- Name -->
                                        <Table.Cell>
                                            <div class="flex items-center gap-2">
                                                {#if !item.mimeType}
                                                    <FolderIcon size={16} class="flex-shrink-0" />
                                                {:else if isImage(item.mimeType)}
                                                    <ImageIcon size={16} class="flex-shrink-0" />
                                                {:else if isVideo(item.mimeType)}
                                                    <VideoIcon size={16} class="flex-shrink-0" />
                                                {:else}
                                                    <FileTextIcon size={16} class="flex-shrink-0" />
                                                {/if}
                                                <span class="truncate">{item.name}</span>
                                            </div>
                                        </Table.Cell>

                                        <!-- Extension -->
                                        <Table.Cell class=" text-right">
                                            {item.extensionFormatted}
                                        </Table.Cell>

                                        <!-- Size -->
                                        <Table.Cell class=" text-right">
                                            {item.sizeFormatted}
                                        </Table.Cell>

                                        <!-- Updated At -->
                                        <Table.Cell class=" text-right">
                                            {item.updatedAtFormatted}
                                        </Table.Cell>
                                    </View.Item>
                                {/each}
                            </View.Container>
                        {/each}

                        <!-- Sentinel -->
                        <div use:setupGridSentinel class="h-1 w-full"></div>

                    {:else}

                        <!-- No results found -->
                        <NoResultsFound />
                    {/if}
                {:else}

                    <!-- No Files Yet -->
                    <Empty icon={FolderIcon} title="No Files Yet" description="This folder feels lonely. Feed it!" />
                {/if}
            </Content>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- Folder Name -->
                <ContextMenu.Item disabled>
                    <FolderIcon size={16} />
                    {selectedFolder?.name || selectedCategory?.name || 'Home'}
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- New Folder -->
                <ContextMenu.Item onclick={() => newFolderDialog.open()}>
                    <PlusIcon size={16} />
                    New Folder
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- Upload -->
                <ContextMenu.Sub>

                    <!-- Upload -->
                    <ContextMenu.SubTrigger>
                        <ArrowUpToLineIcon size={16} />
                        Upload
                    </ContextMenu.SubTrigger>

                    <!-- Sub Content -->
                    <ContextMenu.SubContent>

                        <!-- Upload Folder -->
                        <ContextMenu.Item onclick={() => triggerUploadFolderInput()}>
                            <FolderUpIcon size={16} />
                            Folder
                        </ContextMenu.Item>

                        <!-- Upload File -->
                        <ContextMenu.Item onclick={() => triggerUploadFileInput()}>
                            <FileUpIcon size={16} />
                            File
                        </ContextMenu.Item>
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
            </ContextMenu.Group>
        </ContextMenu.Content>
    </ContextMenu.Root>

    <!-- Progress Dialog -->
    <ProgressDialog
        title={progressDialog.state.title}
        isOpen={progressDialog.isOpen}
        itemsProcessed={progressDialog.state.itemsProcessed}
        itemsTotal={progressDialog.state.itemsTotal}
        currentProgressPercentage={progressDialog.state.currentProgressPercentage}
    />

    <!-- New Folder -->
    <Dialog.Root bind:open={newFolderDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>New Folder</Dialog.Title>
            </Dialog.Header>

            <Form.Container>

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
                        onkeydown={(e) => {
                            if (e.key === 'Enter') createNewFolder();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => newFolderDialog.close()}>Cancel</Button>

                <!-- Create -->
                <Button onclick={() => createNewFolder()}>Create</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Rename Drive Item Dialog -->
    <Dialog.Root bind:open={renameDriveItemDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Rename {renameDriveItemDialog.target?.name || ''}</Dialog.Title>
            </Dialog.Header>

            <Form.Container>

                <!-- Name -->
                <Form.InputBlock>
                    <Label for="rename">Name</Label>
                    <Input
                        bind:value={renameDriveItemDialog.state.newName}
                        id="rename"
                        name="name"
                        required
                        placeholder="Enter name"
                        autofocus
                        onfocus={(e) => e.currentTarget.select()}
                        onkeydown={(e) => {
                            if (e.key === 'Enter') renameDriveItem();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => renameDriveItemDialog.close()}>Cancel</Button>

                <!-- Save -->
                <Button onclick={() => renameDriveItem()}>Save</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Drive Item -->
    <Dialog.Root bind:open={deleteDriveItemDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {deleteDriveItemDialog.target?.name}</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteDriveItemDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" autofocus onclick={() => deleteDriveItem()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Multiple Drive Items -->
    <Dialog.Root bind:open={deleteMultipleDriveItemsDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {$selected.size} Files</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteMultipleDriveItemsDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" autofocus onclick={() => deleteMultipleDriveItems()}>
                    Delete {$selected.size} Files
                </Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>

<!-- Hidden Inputs -->
<div class="hidden">

    <!-- Upload File -->
    <input type="file" multiple bind:this={uploadFileInput} onchange={handleUploadDriveItems} />

    <!-- Upload Folder -->
    <input type="file" webkitdirectory multiple bind:this={uploadFolderInput} onchange={handleUploadDriveItems} />

    <!-- Update Thumb -->
    <input type="file" accept="image/*" bind:this={updateThumbFileInput} onchange={handleThumbFileSelect} />
</div>
