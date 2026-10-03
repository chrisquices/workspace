<script lang="ts">
    import FolderUpIcon from '@lucide/svelte/icons/folder-up';

    void [BookmarkIcon, RotateCcwIcon, Trash2Icon, Avatar, Card, ContextMenu, Dialog, Empty, Table];

    import { router } from '@inertiajs/svelte';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import { get } from 'svelte/store';
    import { onDestroy, onMount } from 'svelte';
    import { toast } from 'svelte-sonner';
    import { createEcho } from '@/lib/utils/echo';
    import { loading } from '$lib/stores/loading.svelte';
    import BookmarkController from '@/actions/App/Http/Controllers/BookmarkController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import * as Avatar from '@/components/ui/avatar';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Table from '@/components/ui/table';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Bookmarks } from '@/lib/types/bookmarks';
    import type { Category } from '@/lib/types/categories';
    import { Module } from '@/enums';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { isValidUrl } from '@/lib/utils/general';
    import { navigateTableItems } from '@/lib/utils/navigation';
    import BottomBar from '@/components/BottomBar.svelte';
    import Grid2x2Icon from '@lucide/svelte/icons/grid-2x2';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import ListIcon from '@lucide/svelte/icons/list';
    import FileUpIcon from '@lucide/svelte/icons/file-up';

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        bookmarks: Bookmarks[];
    }

    let { categories, selectedCategory, bookmarks }: Props = $props();

    // Local mirror of bookmarks prop — patched in-place by Echo events
    let localBookmarks = $state<Bookmarks[]>([...bookmarks]);

    $effect(() => {
        localBookmarks = [...bookmarks];
    });

    // General
    let filteredBookmarks = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? localBookmarks
            : localBookmarks.filter((item: Bookmarks) => item.title.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
    );
    let selectableItemsUids = $derived(localBookmarks.map((item: Bookmarks) => item.uid));

    // region --- Echo -------------------------------------------------------------------------------------------------
    let echoInstance = $state<ReturnType<typeof createEcho> | null>(null);

    onMount(() => {
        echoInstance = createEcho();
        const channel = echoInstance.channel('bookmarks');

        channel.listen('BookmarkMetadataUpdated', (e: { uid: string; title: string; favicon: string | null }) => {
            const index = localBookmarks.findIndex((b) => b.uid === e.uid);

            if (index !== -1) {
                localBookmarks[index] = { ...localBookmarks[index], title: e.title, favicon: e.favicon };
            }
        });
    });

    onDestroy(() => {
        echoInstance?.leaveChannel('bookmarks');
        echoInstance?.disconnect();
    });

    // endregion

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let deleteBookmarkDialog = createDialog();
    let deleteMultipleBookmarksDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document.querySelector(`[data-item-uid="${uid}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onModEnter: () => {
                filteredBookmarks.filter((b: Bookmarks) => $selected.has(b.uid)).forEach((b: Bookmarks) => window.open(b.url, '_blank'));
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) {
                    deleteMultipleBookmarksDialog.open();
                }
            },
            onArrowUp: () => {
                navigateTableItems(-1, filteredBookmarks, $lastSelected, handleNavigate);
            },
            onArrowDown: () => {
                navigateTableItems(1, filteredBookmarks, $lastSelected, handleNavigate);
            },
            onEscape: () => {
                if (deleteMultipleBookmarksDialog.isOpen) {
                    return;
                }

                resetSelection();
            },
            onSelectAll: () => {
                selected.set(new Set(filteredBookmarks.map((b: Bookmarks) => b.uid)));
            },
            onPaste: () => {
                navigator.clipboard
                    .readText()
                    .then(handlePaste)
                    .catch(() => toast.error('Failed to read clipboard'));
            },
            onCopy: () => {
                const urls = filteredBookmarks
                    .filter((b: Bookmarks) => $selected.has(b.uid))
                    .map((b: Bookmarks) => b.url)
                    .join('\n');
                navigator.clipboard
                    .writeText(urls)
                    .then(() => toast.success('Bookmarks copied to clipboard'))
                    .catch(() => toast.error('Failed to copy bookmarks to clipboard'));
            },
            onUndo: () => restoreLastDeletedBookmarks()
        });
    });

    // endregion

    // region --- Process Pasted URLs ----------------------------------------------------------------------------------
    async function handlePaste(pastedText: string) {
        const lines = pastedText
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0);

        const validationResults = lines.map((line) => ({
            url: line,
            isValid: isValidUrl(line)
        }));

        const allValid = validationResults.every((result) => result.isValid);

        if (!allValid) {
            const invalidUrls = validationResults.filter((r) => !r.isValid).map((r) => r.url);
            console.error('Invalid URLs:', invalidUrls);
            toast.error('Invalid content. Please paste valid URL(s)');

            return;
        }

        progressDialog.open();
        progressDialog.state.title = 'Processing URLs';
        progressDialog.state.itemsProcessed = 0;
        progressDialog.state.itemsTotal = lines.length;

        const categoryUid = selectedCategory?.uid ?? '';
        let failCount = 0;

        for (let i = 0; i < lines.length; i++) {
            const url = lines[i];

            await new Promise((resolve) => {
                router.post(
                    BookmarkController.store(),
                    {
                        categoryUid: categoryUid,
                        url: url
                    },
                    {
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
                    }
                );
            });
        }

        setTimeout(() => {
            progressDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} bookmark${failCount > 1 ? 's' : ''} failed`);
            }
        }, 1000);
    }

    // endregion

    // region --- Move -------------------------------------------------------------------------------------------------
    async function moveBookmark(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) {
            return;
        }

        if (selectedCategory && targetUid === selectedCategory.uid) {
            toast.error('Items are already in this location');

            return;
        }

        let failCount = 0;

        for (const bookmarkUid of uids) {
            await new Promise((resolve) => {
                router.post(
                    BookmarkController.move(),
                    {
                        bookmarkUid: bookmarkUid,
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

        if (failCount > 0) {
            toast.error(`${failCount} bookmark${failCount > 1 ? 's' : ''} failed to move`);
        }
    }

    // endregion

    // region --- Delete Bookmark --------------------------------------------------------------------------------------
    function deleteBookmark(bookmarkUid?: string): void {
        const uid = bookmarkUid ?? deleteBookmarkDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            BookmarkController.delete(),
            {
                bookmarkUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Deleting bookmark');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => deleteBookmarkDialog.close());
                },
                onError: (error) => {
                    loading.finishLoading(1000, () => toast.error(error.message));
                }
            }
        );
    }

    // endregion

    // region --- Delete Multiple Bookmarks ----------------------------------------------------------------------------
    async function deleteMultipleBookmarks(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        loading.startLoading('Deleting bookmarks');
        loading.hold();

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    BookmarkController.delete(),
                    {
                        bookmarkUid: uid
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
            deleteMultipleBookmarksDialog.close();

            if (failCount > 0) {
                toast.error(`${failCount} bookmark${failCount > 1 ? 's' : ''} failed to delete`);
            }
        });
    }

    // endregion

    // region --- Restore Last Deleted Bookmarks -----------------------------------------------------------------------
    function restoreLastDeletedBookmarks(): void {
        router.post(
            BookmarkController.restoreLastDeleted(),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    progressDialog.open();
                    progressDialog.state.title = 'Restoring bookmarks';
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
</script>

<AppLayout>

    <!-- Content -->
    <div
        class="w-full grow min-h-0 flex flex-row"
        role="presentation"
        onclick={resetSelection}
    >
        <!-- List of Bookmarks -->
        <Card.Content class="grow p-6">
            {#if bookmarks.length}
                {#if filteredBookmarks.length}
                    <Table.Root>
                        <Table.Header>
                            <Table.Row>
                                <Table.Head>Bookmark</Table.Head>
                            </Table.Row>
                        </Table.Header>
                        <Table.Body>
                            {#each filteredBookmarks as item (item.uid)}
                                <ContextMenu.Root>
                                    <ContextMenu.Trigger class="contents">
                                        <Table.Row
                                            data-item
                                            data-item-uid={item.uid}
                                            selectableItem={{uid: item.uid, singleClickSelects: true, items: selectableItemsUids}}
                                            isSelected={$selected.has(item.uid)}
                                            draggableItem={item}
                                        >

                                            <!-- Bookmark  -->
                                            <Table.Cell>
                                                <div class="flex items-center gap-4">

                                                    <Avatar.Root mini>
                                                        <Avatar.Image src={item.favicon} alt={item.title} class="p-1.5"/>
                                                        <Avatar.Fallback>
                                                            <BookmarkIcon />
                                                        </Avatar.Fallback>
                                                    </Avatar.Root>

                                                    <p class="truncate text-ellipsis">{item.title}</p>
                                                    <div class="text-muted truncate">
                                                        {item.url || '-'}
                                                    </div>
                                                </div>
                                            </Table.Cell>
                                        </Table.Row>
                                    </ContextMenu.Trigger>

                                    <ContextMenu.Content>

                                        <!-- Bookmark Name -->
                                        <ContextMenu.Item disabled>
                                            <BookmarkIcon />
                                            {item.title}
                                        </ContextMenu.Item>

                                        <!-- Separator -->
                                        <ContextMenu.Separator />

                                        <!-- Delete Bookmark -->
                                        {#if $selected.size === 0 || $selected.size === 1}
                                            <ContextMenu.Item onclick={() => deleteBookmarkDialog.open(item)}>
                                                <Trash2Icon />
                                                Delete
                                            </ContextMenu.Item>
                                        {:else}
                                            <!-- Delete Multiple Bookmarks -->
                                            <ContextMenu.Item
                                                onclick={() => deleteMultipleBookmarksDialog.open()}>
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

                <!-- No bookmarks Yet -->
                <Empty.Root>
                    <Empty.Header>
                        <Empty.Media>
                            <BookmarkIcon />
                        </Empty.Media>
                        <Empty.Title>No Bookmarks Yet</Empty.Title>
                    </Empty.Header>
                </Empty.Root>
            {/if}
        </Card.Content>
    </div>

    <!-- Bottom Bar -->
    <BottomBar>

        <!-- Categories -->
        <CategoriesButtonGroup
            module={Module.Bookmarks}
            categories={categories}
            selectedCategory={selectedCategory}
            onDrop={moveBookmark}
        />

        <!-- Restore Last Deleted -->
        <Button variant="secondary" onclick={() => restoreLastDeletedBookmarks()}>
            <RotateCcwIcon />
        </Button>

        <!-- Items Count -->
        <ItemsCount count={filteredBookmarks.length} selected={$selected.size} />
    </BottomBar>
</AppLayout>

<!-- Progress Dialog -->
<ProgressDialog
    title={progressDialog.state.title}
    isOpen={progressDialog.isOpen}
    itemsProcessed={progressDialog.state.itemsProcessed}
    itemsTotal={progressDialog.state.itemsTotal}
    currentProgressPercentage={progressDialog.state.currentProgressPercentage}
/>

<!-- Delete Bookmark -->
<Dialog.Root bind:open={deleteBookmarkDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete "{deleteBookmarkDialog.target?.title}"?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteBookmark()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Multiple Bookmarks -->
<Dialog.Root bind:open={deleteMultipleBookmarksDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete {$selected.size} Bookmarks?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteMultipleBookmarks()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
