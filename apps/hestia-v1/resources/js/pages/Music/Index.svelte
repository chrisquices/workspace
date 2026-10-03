<script lang="ts">
    import { Badge } from '@/components/ui/badge';

    void [ArrowUpToLineIcon, ListMusicIcon, ContextMenu, Dialog, Form, Table, View];

    import { router } from '@inertiajs/svelte';
    import ArrowUpToLineIcon from '@lucide/svelte/icons/arrow-up-to-line';
    import ListMusicIcon from '@lucide/svelte/icons/list-music';
    import MusicIcon from '@lucide/svelte/icons/music';
    import { onMount } from 'svelte';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';

    import MusicController from '@/actions/App/Http/Controllers/MusicController';
    import Content from '@/components/Content.svelte';
    import DropOverlay from '@/components/DropOverlay.svelte';
    import Empty from '@/components/Empty.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import Player from '@/components/Player.svelte';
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
    import type { SidebarItem } from '@/lib/types/files';
    import type { MusicItem, MusicPreferences } from '@/lib/types/music';
    import { isSystemJunkFile } from '@/lib/utils';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { navigateTableItems } from '@/lib/utils/navigation';

    // Props
    interface Props {
        sidebarItems: SidebarItem[];
        selectedCategory: SidebarItem;
        musicItems: MusicItem[];
        musicPreferences: MusicPreferences;
    }

    let { sidebarItems, selectedCategory, musicItems, musicPreferences }: Props = $props();

    let filteredMusicItems = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? musicItems
            : musicItems.filter((item: MusicItem) => item.name.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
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
    let deleteMusicItemDialog = createDialog<MusicItem>();
    let deleteMultipleMusicItemsDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document.querySelector(`[data-item-uid="${uid}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    function selectMusicItem(song: MusicItem) {
        playerComponent.loadSong(song);
        playerComponent.playSong();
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
                    if (item) selectMusicItem(item);
                }
            },
            onEscape: () => {
                resetSelection();
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) deleteMultipleMusicItemsDialog.open();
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
        if (!filesList || filesList.length === 0) return;

        await uploadMusicItems(Array.from(filesList));
    }

    async function uploadMusicItems(files: globalThis.File[]) {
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
            toast.error('Folder uploads are not supported. Please select individual files only.');
            return;
        }

        progressDialog.open();
        progressDialog.state.title = 'Uploading songs';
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

            await new Promise((resolve) => {
                router.post(MusicController.upload(), formData, {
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

    // region --- Update Music Item Metadata ---------------------------------------------------------------------------
    async function updateMusicItemMetadata() {
        const uid = editMusicItemMetadataDialog.target?.uid;
        if (!uid) return;

        const photoInput = document.getElementById('editMetadataPhoto') as HTMLInputElement;
        const file = photoInput?.files?.[0];

        const formData = new FormData();
        formData.append('uid', uid);
        formData.append('title', editMusicItemMetadataDialog.state.title);
        formData.append('artist', editMusicItemMetadataDialog.state.artist);
        formData.append('album', editMusicItemMetadataDialog.state.album);
        formData.append('year', editMusicItemMetadataDialog.state.year);
        formData.append('trackNumber', editMusicItemMetadataDialog.state.trackNumber);
        formData.append('genre', editMusicItemMetadataDialog.state.genre);
        formData.append('comment', editMusicItemMetadataDialog.state.comment);
        if (file) formData.append('albumArt', file);

        router.post(MusicController.updateMetadata(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
                editMusicItemMetadataDialog.close();
                editMusicItemMetadataDialog.state.albumArt = '';

                progressDialog.open();
                progressDialog.state.title = 'Updating metadata';
            },
            onSuccess: () => {
                const imgs = document.querySelectorAll(`img[src*="${uid}"]`);
                imgs.forEach((img) => {
                    const src = img.getAttribute('src');
                    if (src) img.setAttribute('src', src.split('?')[0] + '?t=' + Date.now());
                });

                resetSelection();

                toast.success('Metadata updated successfully');
            },
            onError: () => {
                toast.error('Failed to update metadata');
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
        if (!uid) return;

        router.post(
            MusicController.delete(),
            {
                musicItemUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    deleteMusicItemDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Deleting song';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to delete song');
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

    // region --- Delete Multiple Music Items --------------------------------------------------------------------------
    async function deleteMultipleMusicItems(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) return;

        let successCount = 0;
        let failCount = 0;

        deleteMultipleMusicItemsDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Deleting songs';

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

        setTimeout(() => {
            resetSelection();

            progressDialog.close();

            if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} deleted successfully`);
            if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to delete`);
        }, 1000);
    }

    // endregion

    // region --- Add To Playlist --------------------------------------------------------------------------------------
    async function addToPlaylist(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) return;

        let successCount = 0;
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

            if (successCount > 0) toast.success(`${successCount} song${successCount > 1 ? 's' : ''} copied successfully`);
            if (failCount > 0) toast.error(`${failCount} song${failCount > 1 ? 's' : ''} failed to copy`);
        }, 1000);
    }

    // endregion

    // region --- Music Player -----------------------------------------------------------------------------------------
    let playerComponent: {
        loadSong: (song: MusicItem) => Promise<void>;
        playSong: () => Promise<void>;
        unloadSongIfCurrentlyPlaying: (songUid?: string) => Promise<void>;
    };

    onMount(() => {
        if (musicPreferences?.musicLastPlayingSongUid) {
            const lastPlayedSong = musicItems.find((song: MusicItem) => song.uid === musicPreferences.musicLastPlayingSongUid);

            if (lastPlayedSong) playerComponent.loadSong(lastPlayedSong);
        }
    });
    // endregion
</script>

<!-- Drop Overlay -->
<DropOverlay visible={$isExternalDragging} />

<AppLayout>

    <!-- Items Count -->
    <ItemsCount count={filteredMusicItems.length} selected={$selected.size} />

    <!-- Sidebar -->
    <Sidebar
        title="Music"
        module="music"
        direction="left"
        items={sidebarItems}
        selectedUid={selectedCategory?.uid}
    >
        {#each sidebarItems as sidebarItem (sidebarItem.uid)}
            <SidebarItemAlt
                item={sidebarItem}
                selectedUid={selectedCategory?.uid}
                isSelected={sidebarItem.uid === selectedCategory?.uid}
                onDrop={(songUid) => addToPlaylist(songUid, sidebarItem.uid)}
            />
        {/each}
    </Sidebar>

    <!-- Content -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative flex flex-col">
            <Content
                class="overflow-y-auto flex-grow min-h-0"
                externalDrop={{
                    onDragEnter: handleExternalDragEnter,
                    onDragLeave: handleExternalDragLeave,
                    onDrop: handleExternalDrop,
                }}
            >

                <!-- Music Items -->
                {#if musicItems.length}
                    {#if filteredMusicItems.length}
                        {@const sections = [{ label: 'Songs', items: filteredMusicItems }]}

                        {#each sections as section}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} class="px-6" />
                            {/if}

                            <View.Container mode="table">
                                {#each section.items as item}
                                    <View.Item
                                        mode="table"
                                        uid={item.uid}
                                        name={item.name}
                                        itemsSelectedCount={$selected.size}
                                        selectableItem={{ uid: item.uid, items: selectableItemsUids }}
                                        draggableItem={item}
                                        onclick={() => selectMusicItem(item)}
                                        isSelected={$selected.has(item.uid)}
                                        onMetadataEdit={() =>
                                            editMusicItemMetadataDialog.open(item, {
                                                title: item.metadata?.title || item.name,
                                                duration: item.metadata?.duration?.toString() || '',
                                                artist: item.metadata?.artist || '',
                                                album: item.metadata?.album || '',
                                                year: item.metadata?.year?.toString() || '',
                                                trackNumber: item.metadata?.trackNumber?.toString() || '',
                                                genre: item.metadata?.genre || '',
                                                comment: item.metadata?.comment || '',
                                            })}
                                        onDelete={() => deleteMusicItemDialog.open(item)}
                                        onDeleteMultiple={() => deleteMultipleMusicItemsDialog.open()}
                                    >

                                        <!-- Song  -->
                                        <Table.Cell class="{musicPreferences?.musicLastPlayingSongUid === item.uid ? 'bg-primary/20' : null }">
                                            <div
                                                class="flex gap-4 truncate items-center flex-grow w-full min-w-0 cursor-pointer relative">
                                                <div class="relative h-8 w-8 flex-shrink-0">
                                                    <div
                                                        class="absolute inset-0 aspect-square rounded-xl bg-primary/10 flex items-center justify-center"
                                                    >
                                                        <MusicIcon size={16} class="text-text-muted" />
                                                    </div>
                                                    {#if item.thumbUrl}
                                                        <img
                                                            src={item.thumbUrl}
                                                            alt={item.name}
                                                            class="absolute inset-0 w-full h-full object-cover rounded-xl"
                                                        />
                                                    {/if}
                                                </div>

                                                <p class="truncate text-ellipsis">{item.name}</p>
                                                <div class="text-text-muted text-xs truncate">
                                                    {item.metadata?.artist || 'Unknown'}
                                                </div>
                                            </div>

                                            <!-- Playing Now  -->
                                            {#if musicPreferences?.musicLastPlayingSongUid === item.uid}
                                                <div class="absolute right-6 top-4 justify-end">
                                                    <Badge class="animate-bounce duration-700 flex items-center gap-2">
                                                        <MusicIcon size={16} />
                                                        Playing Now
                                                    </Badge>
                                                </div>
                                            {/if}
                                        </Table.Cell>
                                    </View.Item>
                                {/each}
                            </View.Container>
                        {/each}
                    {:else}

                        <!-- No results found -->
                        <NoResultsFound />
                    {/if}
                {:else}

                    <!-- No Songs Yet -->
                    <Empty icon={MusicIcon} title="No Songs Yet" description="The vibes are off" />
                {/if}
            </Content>

            <!-- Player -->
            <div class="flex-shrink-0">
                <Player bind:this={playerComponent} songs={filteredMusicItems} musicPreferences={musicPreferences} />
            </div>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- Playlist Name -->
                <ContextMenu.Item disabled>
                    <ListMusicIcon size={16} />
                    {selectedCategory?.name}
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- Upload Song -->
                <ContextMenu.Item onclick={() => triggerUploadFileInput()}>
                    <ArrowUpToLineIcon size={16} />
                    Upload Song
                </ContextMenu.Item>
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

    <!-- Edit Metadata Dialog -->
    <Dialog.Root bind:open={editMusicItemMetadataDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Edit Metadata</Dialog.Title>
            </Dialog.Header>

            <Form.Container>

                <!-- Photo Upload -->
                <div class="flex justify-center">
                    <div class="flex flex-col items-center gap-4">
                        <div class="relative w-32 h-32 flex-shrink-0">
                            <div
                                class="absolute inset-0 aspect-square rounded-xl bg-primary/10 flex items-center justify-center">
                                <MusicIcon size={40} class="text-text-muted" />
                            </div>
                            {#if editMusicItemMetadataDialog.state.albumArt}
                                <img
                                    src={editMusicItemMetadataDialog.state.albumArt}
                                    alt="preview"
                                    class="absolute inset-0 aspect-square w-32 h-32 rounded-xl object-cover"
                                />
                            {:else if editMusicItemMetadataDialog.target?.thumbUrl}
                                <img
                                    src={editMusicItemMetadataDialog.target.thumbUrl}
                                    alt="current"
                                    class="absolute inset-0 aspect-square w-32 h-32 rounded-xl object-cover"
                                />
                            {/if}
                        </div>
                        <input
                            type="file"
                            id="editMetadataPhoto"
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

                        <!-- Change Photo -->
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onclick={() => document.getElementById('editMetadataPhoto')?.click()}
                        >
                            Change Photo
                        </Button>
                    </div>
                </div>

                <!-- Title -->
                <Form.InputBlock>
                    <Label for="title">Title</Label>
                    <Input
                        bind:value={editMusicItemMetadataDialog.state.title}
                        id="title"
                        placeholder="Song title"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updateMusicItemMetadata();
                        }}
                    />
                </Form.InputBlock>

                <!-- Artist -->
                <Form.InputBlock>
                    <Label for="artist">Artist</Label>
                    <Input
                        bind:value={editMusicItemMetadataDialog.state.artist}
                        id="artist"
                        placeholder="Artist name"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updateMusicItemMetadata();
                        }}
                    />
                </Form.InputBlock>

                <!-- Album -->
                <Form.InputBlock>
                    <Label for="album">Album</Label>
                    <Input
                        bind:value={editMusicItemMetadataDialog.state.album}
                        id="album"
                        placeholder="Album name"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updateMusicItemMetadata();
                        }}
                    />
                </Form.InputBlock>

                <Form.InputBlock class="grid-cols-2">

                    <!-- Year -->
                    <Form.InputBlock>
                        <Label for="year">Year</Label>
                        <Input
                            bind:value={editMusicItemMetadataDialog.state.year}
                            id="year"
                            type="number"
                            placeholder="2024"
                            onkeydown={(e) => {
                                if (e.key === 'Enter') updateMusicItemMetadata();
                            }}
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
                            onkeydown={(e) => {
                                if (e.key === 'Enter') updateMusicItemMetadata();
                            }}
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
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updateMusicItemMetadata();
                        }}
                    />
                </Form.InputBlock>

                <!-- Comment -->
                <Form.InputBlock>
                    <Label for="comment">Comment</Label>
                    <Input
                        bind:value={editMusicItemMetadataDialog.state.comment}
                        id="comment"
                        placeholder="Additional notes"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updateMusicItemMetadata();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => editMusicItemMetadataDialog.close()}>Cancel</Button>

                <!-- Save -->
                <Button onclick={() => updateMusicItemMetadata()}>Save</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Music Item Dialog -->
    <Dialog.Root bind:open={deleteMusicItemDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {deleteMusicItemDialog.target?.name}</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteMusicItemDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" autofocus onclick={() => deleteMusicItem()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Multiple Music Items Dialog -->
    <Dialog.Root bind:open={deleteMultipleMusicItemsDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {$selected.size} Songs?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteMultipleMusicItemsDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" autofocus onclick={() => deleteMultipleMusicItems()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>

<div class="hidden">

    <!-- Upload Music Item -->
    <input type="file" multiple accept=".mp3" bind:this={uploadFileInput} onchange={handleUploadMusicItems} />
</div>
