<script lang="ts">
    import FolderUpIcon from '@lucide/svelte/icons/folder-up';

    void [MusicIcon, PencilIcon, Trash2Icon, UploadIcon, Avatar, Card, ContextMenu, Dialog, Empty, Form, Table];

    import { router } from '@inertiajs/svelte';
    import MusicIcon from '@lucide/svelte/icons/music';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import UploadIcon from '@lucide/svelte/icons/upload';
    import { onMount } from 'svelte';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';
    import { loading } from '$lib/stores/loading.svelte';
    import MusicController from '@/actions/App/Http/Controllers/MusicController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import DropOverlay from '@/components/DropOverlay.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import * as Avatar from '@/components/ui/avatar';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import * as Table from '@/components/ui/table';
    import { createExternalDrop, isExternalDragging } from '@/lib/stores/externalDrop';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Category } from '@/lib/types/categories';
    import type { MusicItem, MusicSettings } from '@/lib/types/music';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { isSystemJunkFile } from '@/lib/utils/general';
    import { navigateTableItems } from '@/lib/utils/navigation';
    import MusicPlayer from './MusicPlayer.svelte';
    import BottomBar from '@/components/BottomBar.svelte';
    import Grid2x2Icon from '@lucide/svelte/icons/grid-2x2';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import ListIcon from '@lucide/svelte/icons/list';
    import FileUpIcon from '@lucide/svelte/icons/file-up';
    import * as Sidebar from '@/components/ui/sidebar';
    import { externalDrop } from '@/lib/actions/externalDrop';
    import ItemsCount from '@/components/ItemsCount.svelte';

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        musicItems: MusicItem[];
        musicSettings: MusicSettings;
    }

    let { categories, selectedCategory, musicItems, musicSettings }: Props = $props();

    let filteredMusicItems = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? musicItems
            : musicItems.filter((item: MusicItem) => item.title.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
    );

    let selectableItemsUids = $derived(musicItems.map((item: MusicItem) => item.uid));

    // Drop Overlay
    const {
        handleExternalDragEnter,
        handleExternalDragLeave,
        handleExternalDrop
    } = createExternalDrop(uploadMusicItems);

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let editMusicItemMetadataDialog = createDialog({
        name: '',
        title: '',
        duration: '',
        artist: '',
        album: '',
        year: '',
        trackNumber: '',
        genre: '',
        comment: '',
        albumArt: ''
    });
    let deleteMusicItemDialog = createDialog();
    let deleteMultipleMusicItemsDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document.querySelector(`[data-item-uid="${uid}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onArrowUp: () => {
                navigateTableItems(-1, filteredMusicItems, $lastSelected, handleNavigate);
            },
            onArrowDown: () => {
                navigateTableItems(1, filteredMusicItems, $lastSelected, handleNavigate);
            },
            onEnter: () => {
                if ($selected.size === 1) {
                    const item = filteredMusicItems.find((item: MusicItem) => item.uid === get(lastSelected));

                    if (item) {
                        selectMusicItem(item);
                    }
                }
            },
            onEscape: () => {
                resetSelection();
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) {
                    deleteMultipleMusicItemsDialog.open();
                }
            },
            onSelectAll: () => {
                selected.set(new Set(filteredMusicItems.map((item: MusicItem) => item.uid)));
            },
            onSave: () => {
                if (editMusicItemMetadataDialog.isOpen) {
                    const form = document.getElementById('editMetadataForm') as HTMLFormElement;
                    form?.requestSubmit();
                }
            },
            allowWhenDialogOpen: {
                onSave: () => {
                    return editMusicItemMetadataDialog.isOpen;
                }
            },
            allowInInput: {
                onSave: () => {
                    return editMusicItemMetadataDialog.isOpen;
                }
            }
        });
    });

    // endregion

    // region --- Upload Music Item ------------------------------------------------------------------------------------
    let uploadFileInput: HTMLInputElement;

    function triggerUploadFileInput() {
        uploadFileInput.click();
    }

    async function handleUploadMusicItems(event: Event) {
        const filesList = (event.target as HTMLInputElement).files;

        if (!filesList || filesList.length === 0) {
            return;
        }

        await uploadMusicItems(Array.from(filesList));
    }

    async function uploadMusicItems(files: globalThis.File[]) {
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
            toast.error('Folder uploads are not supported. Please select individual files only.');

            return;
        }

        progressDialog.open();
        progressDialog.state.title = 'Uploading songs';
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

            await new Promise((resolve) => {
                router.post(MusicController.upload(), formData, {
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

    // region --- Update Music Item Metadata ---------------------------------------------------------------------------
    async function updateMusicItemMetadata() {
        const uid = editMusicItemMetadataDialog.target?.uid;

        if (!uid) {
            return;
        }

        const photoInput = document.getElementById('editMetadataAlbumCover') as HTMLInputElement;
        const file = photoInput?.files?.[0];

        const formData = new FormData();
        formData.append('musicItemUid', uid);
        formData.append('title', editMusicItemMetadataDialog.state.title);
        formData.append('artist', editMusicItemMetadataDialog.state.artist);
        formData.append('album', editMusicItemMetadataDialog.state.album);
        formData.append('year', editMusicItemMetadataDialog.state.year);
        formData.append('trackNumber', editMusicItemMetadataDialog.state.trackNumber);
        formData.append('genre', editMusicItemMetadataDialog.state.genre);
        formData.append('comment', editMusicItemMetadataDialog.state.comment);

        if (file) {
            formData.append('albumArt', file);
        }

        router.post(MusicController.updateMetadata(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
                loading.startLoading('Updating metadata');
                editMusicItemMetadataDialog.state.albumArt = '';
            },
            onSuccess: () => {
                const imgs = document.querySelectorAll(`img[src*="${uid}"]`);
                imgs.forEach((img) => {
                    const src = img.getAttribute('src');

                    if (src) {
                        img.setAttribute('src', src.split('?')[0] + '?t=' + Date.now());
                    }
                });

                resetSelection();
                loading.finishLoading(1000, () => editMusicItemMetadataDialog.close());
            },
            onError: () => {
                loading.finishLoading(1000, () => toast.error('Failed to update metadata'));
            },
            onFinish: () => {
                setTimeout(() => {
                    progressDialog.close();
                }, 1000);
            }
        });
    }

    // endregion

    // region --- Delete Music Item ------------------------------------------------------------------------------------
    async function deleteMusicItem(musicItemUid?: string): Promise<void> {
        const uid = musicItemUid ?? deleteMusicItemDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            MusicController.delete(),
            {
                musicItemUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Deleting song');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => deleteMusicItemDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to delete song'));
                }
            }
        );
    }

    // endregion

    // region --- Delete Multiple Music Items --------------------------------------------------------------------------
    async function deleteMultipleMusicItems(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        loading.startLoading('Deleting songs');

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    MusicController.delete(),
                    {
                        musicItemUid: uid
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
            deleteMultipleMusicItemsDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} song${failCount > 1 ? 's' : ''} failed to delete`);
            }
        });
    }

    // endregion

    // region --- Add To Playlist --------------------------------------------------------------------------------------
    async function addToPlaylist(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Adding songs to playlist';

        for (const songUid of uids) {
            await new Promise((resolve) => {
                router.post(
                    MusicController.addToPlaylist(),
                    {
                        musicItemUid: songUid,
                        targetPlaylistUid: targetUid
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
                toast.error(`${failCount} song${failCount > 1 ? 's' : ''} failed to copy`);
            }
        }, 1000);
    }

    // endregion

    // region --- Music Player -----------------------------------------------------------------------------------------
    let playerComponent!: {
        loadSong: (song: MusicItem) => Promise<void>;
        playSong: () => Promise<void>;
        unloadSongIfCurrentlyPlaying: (songUid?: string) => Promise<void>;
    };

    onMount(() => {
        if (musicSettings?.lastPlayingSongUid) {
            const lastPlayedSong = musicItems.find((song: MusicItem) => song.uid === musicSettings.lastPlayingSongUid);

            if (lastPlayedSong) {
                playerComponent.loadSong(lastPlayedSong);
            }
        }
    });

    function selectMusicItem(song: MusicItem) {
        playerComponent.loadSong(song);
        playerComponent.playSong();
    }

    // endregion
</script>

<AppLayout>

    <!-- Bottom Bar -->
    <BottomBar>

        <!-- Categories -->
        <CategoriesButtonGroup
            module="music"
            categories={categories}
            selectedCategory={selectedCategory}
            onDrop={addToPlaylist}
        />

        <!-- Upload Song -->
        <Button variant="secondary" onclick={() => triggerUploadFileInput()}>
            <UploadIcon />
        </Button>

        <!-- Items Count -->
        <ItemsCount count={filteredMusicItems.length} selected={$selected.size} />
    </BottomBar>

    <!-- Content -->
    <div
        class="w-full grow min-h-0 flex flex-row"
        role="presentation"
        onclick={resetSelection}
        use:externalDrop={{
            onDragEnter: handleExternalDragEnter,
            onDragLeave: handleExternalDragLeave,
            onDrop: handleExternalDrop,
        }}
    >

        <!-- Content: List of Music Items -->
        <Card.Content class="grow p-6">

            <!-- Songs -->
            {#if musicItems.length}
                {#if filteredMusicItems.length}
                    <Table.Root>
                        <Table.Header>
                            <Table.Row>
                                <Table.Head>Song</Table.Head>
                                <Table.Head>Artist</Table.Head>
                                <Table.Head>Duration</Table.Head>
                            </Table.Row>
                        </Table.Header>
                        <Table.Body>
                            {#each filteredMusicItems as item (item.uid)}
                                <ContextMenu.Root>
                                    <ContextMenu.Trigger class="contents">
                                        <Table.Row
                                            data-item
                                            data-item-uid={item.uid}
                                            selectableItem={{uid: item.uid, items: selectableItemsUids}}
                                            isSelected={$selected.has(item.uid)}
                                            draggableItem={item}
                                            onclick={() => selectMusicItem(item)}
                                        >

                                            <!-- Song  -->
                                            <Table.Cell>
                                                <div class="flex items-center gap-4">

                                                    <Avatar.Root mini>
                                                        <Avatar.Image src={item.thumbUrl} alt={item.title} />
                                                        <Avatar.Fallback>
                                                            <MusicIcon />
                                                        </Avatar.Fallback>
                                                    </Avatar.Root>

                                                    <p class="truncate text-ellipsis">{item.title}</p>
                                                </div>
                                            </Table.Cell>

                                            <!-- Artist -->
                                            <Table.Cell class="text-muted">
                                                {item.artist || 'Unknown'}
                                            </Table.Cell>

                                            <!-- Duration -->
                                            <Table.Cell class="text-muted">
                                                {item.durationFormatted || 'Unknown'}
                                            </Table.Cell>
                                        </Table.Row>
                                    </ContextMenu.Trigger>

                                    <ContextMenu.Content>

                                        <!-- Song Name -->
                                        <ContextMenu.Item disabled>
                                            <MusicIcon />
                                            {item.title}
                                        </ContextMenu.Item>

                                        <!-- Separator -->
                                        <ContextMenu.Separator />

                                        <!-- Edit Metadata -->
                                        <ContextMenu.Item onclick={() =>
                                            editMusicItemMetadataDialog.open(item, {
                                                title: item.metadata?.title,
                                                duration: item.metadata?.duration?.toString() || '',
                                                artist: item.metadata?.artist || '',
                                                album: item.metadata?.album || '',
                                                year: item.metadata?.year?.toString() || '',
                                                trackNumber: item.metadata?.trackNumber?.toString() || '',
                                                genre: item.metadata?.genre || '',
                                                comment: item.metadata?.comment || '',
                                            })}>
                                            <PencilIcon />
                                            Edit Metadata
                                        </ContextMenu.Item>

                                        <!-- Delete Song -->
                                        {#if $selected.size === 0 || $selected.size === 1}
                                            <ContextMenu.Item onclick={() => deleteMusicItemDialog.open(item)}>
                                                <Trash2Icon />
                                                Delete
                                            </ContextMenu.Item>
                                        {:else}
                                            <!-- Delete Multiple Songs -->
                                            <ContextMenu.Item
                                                onclick={() => deleteMultipleMusicItemsDialog.open()}>
                                                <Trash2Icon />
                                                Delete ({$selected.size})
                                            </ContextMenu.Item>
                                        {/if}
                                    </ContextMenu.Content>
                                </ContextMenu.Root>
                            {/each}
                        </Table.Body>
                    </Table.Root>
                {:else}

                    <!-- No results found -->
                    <NoResultsFound />
                {/if}
            {:else}

                <!-- No songs Yet -->
                <Empty.Root>
                    <Empty.Header>
                        <Empty.Media>
                            <MusicIcon />
                        </Empty.Media>
                        <Empty.Title>No Songs Yet</Empty.Title>
                    </Empty.Header>
                </Empty.Root>
            {/if}
        </Card.Content>

        <!-- Sidebar: Music Player -->
        <Sidebar.Content class="border-l">
            <MusicPlayer
                bind:this={playerComponent}
                songs={filteredMusicItems}
                musicSettings={musicSettings}
            />
        </Sidebar.Content>
    </div>

</AppLayout>

<!-- Drop Overlay -->
<DropOverlay visible={$isExternalDragging} />

<!-- Progress Dialog -->
<ProgressDialog
    title={progressDialog.state.title}
    isOpen={progressDialog.isOpen}
    itemsProcessed={progressDialog.state.itemsProcessed}
    itemsTotal={progressDialog.state.itemsTotal}
    currentProgressPercentage={progressDialog.state.currentProgressPercentage}
/>

<!-- Edit Metadata Dialog -->
<Dialog.Root bind:open={editMusicItemMetadataDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Edit Metadata</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Album Cover Upload -->
            <div class="flex flex-col items-center gap-4">
                {#if editMusicItemMetadataDialog.state.albumArt}
                    <Avatar.Root class="size-48">
                        <Avatar.Image src={editMusicItemMetadataDialog.state.albumArt} alt="Album Cover"
                                      class="rounded-md" />
                        <Avatar.Fallback class="rounded-md">
                            <MusicIcon />
                        </Avatar.Fallback>
                    </Avatar.Root>
                {:else if editMusicItemMetadataDialog.target?.thumbUrl}
                    <Avatar.Root class="size-48">
                        <Avatar.Image src={editMusicItemMetadataDialog.target.thumbUrl} alt="Album Cover"
                                      class="rounded-md" />
                        <Avatar.Fallback class="rounded-md">
                            <MusicIcon />
                        </Avatar.Fallback>
                    </Avatar.Root>
                {/if}

                <!-- Change Album Cover -->
                <Button
                    type="button"
                    variant="default"
                    onclick={() => document.getElementById('editMetadataAlbumCover')?.click()}
                >
                    Change Album Cover
                </Button>
            </div>

            <!-- Title -->
            <Form.InputBlock>
                <Label for="title">Title</Label>
                <Input
                    bind:value={editMusicItemMetadataDialog.state.title}
                    id="title"
                    placeholder="Song title"
                    onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                />
            </Form.InputBlock>

            <!-- Artist -->
            <Form.InputBlock>
                <Label for="artist">Artist</Label>
                <Input
                    bind:value={editMusicItemMetadataDialog.state.artist}
                    id="artist"
                    placeholder="Artist name"
                    onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                />
            </Form.InputBlock>

            <!-- Album -->
            <Form.InputBlock>
                <Label for="album">Album</Label>
                <Input
                    bind:value={editMusicItemMetadataDialog.state.album}
                    id="album"
                    placeholder="Album name"
                    onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                />
            </Form.InputBlock>

            <Form.InputBlock class="grid grid-cols-2 gap-4">

                <!-- Year -->
                <Form.InputBlock>
                    <Label for="year">Year</Label>
                    <Input
                        bind:value={editMusicItemMetadataDialog.state.year}
                        id="year"
                        type="number"
                        placeholder="2024"
                        onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                    />
                </Form.InputBlock>

                <!-- Track Number -->
                <Form.InputBlock>
                    <Label for="trackNumber">Track #</Label>
                    <Input
                        bind:value={editMusicItemMetadataDialog.state.trackNumber}
                        id="trackNumber"
                        type="number"
                        placeholder="1"
                        onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                    />
                </Form.InputBlock>
            </Form.InputBlock>

            <!-- Genre -->
            <Form.InputBlock>
                <Label for="genre">Genre</Label>
                <Input
                    bind:value={editMusicItemMetadataDialog.state.genre}
                    id="genre"
                    placeholder="Rock, Pop, etc."
                    onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                />
            </Form.InputBlock>

            <!-- Comment -->
            <Form.InputBlock>
                <Label for="comment">Comment</Label>
                <Input
                    bind:value={editMusicItemMetadataDialog.state.comment}
                    id="comment"
                    placeholder="Additional notes"
                    onkeydown={(e) => e.key === 'Enter' && updateMusicItemMetadata()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => updateMusicItemMetadata()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Music Item Dialog -->
<Dialog.Root bind:open={deleteMusicItemDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete "{deleteMusicItemDialog.target?.title}"?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" autofocus onclick={() => deleteMusicItem()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Multiple Music Items Dialog -->
<Dialog.Root bind:open={deleteMultipleMusicItemsDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete {$selected.size} Songs?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" autofocus onclick={() => deleteMultipleMusicItems()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Hidden Inputs -->
<div class="hidden">

    <!-- Upload Music Item -->
    <input type="file" multiple accept=".mp3" bind:this={uploadFileInput} onchange={handleUploadMusicItems} />

    <!-- Edit Music Metadata Album Cover Preview -->
    <input
        type="file"
        id="editMetadataAlbumCover"
        accept="image/*"
        class="hidden"
        onchange={(e) => {
            const file = e.currentTarget.files?.[0];

            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const result = e.target?.result;

                    if (typeof result === 'string') {
                        editMusicItemMetadataDialog.state.albumArt = result;
                    }
                };
                reader.readAsDataURL(file);
            }
        }}
    />
</div>
