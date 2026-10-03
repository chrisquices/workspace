<script lang="ts">
    void [RotateCcwIcon, ContextMenu, Dialog, Table, View];

    import { router } from '@inertiajs/svelte';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';

    import BookmarkController from '@/actions/App/Http/Controllers/BookmarkController';
    import Content from '@/components/Content.svelte';
    import Empty from '@/components/Empty.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import Sidebar from '@/components/Sidebar.svelte';
    import SidebarItemAlt from '@/components/SidebarItemAlt.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Table from '@/components/ui/table';
    import * as View from '@/components/ui/view';
    import AppLayout from '@/layouts/AppLayout.svelte';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Bookmarks } from '@/lib/types/bookmarks';
    import type { SidebarItem } from '@/lib/types/files';
    import { isValidUrl } from '@/lib/utils';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { navigateTableItems } from '@/lib/utils/navigation';

    // Props
    interface Props {
        sidebarItems: SidebarItem[];
        selectedCategory: SidebarItem | null;
        bookmarks: Bookmarks[];
    }

    let { sidebarItems, selectedCategory, bookmarks }: Props = $props();

    // General
    let filteredBookmarks = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? bookmarks
            : bookmarks.filter((item: Bookmarks) => item.title.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
    );
    let selectableItemsUids = $derived(bookmarks.map((item: Bookmarks) => item.uid));

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let deleteBookmarkDialog = createDialog<Bookmarks>();
    let deleteMultipleBookmarksDialog = createDialog<Bookmarks[]>();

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
                if (deleteMultipleBookmarksDialog.isOpen) return;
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
        let successCount = 0;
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
                    }
                );
            });
        }

        setTimeout(() => {
            progressDialog.close();

            if (successCount > 0) toast.success(`${successCount} bookmark${successCount > 1 ? 's' : ''} added`);
            if (failCount > 0) toast.error(`${failCount} bookmark${failCount > 1 ? 's' : ''} failed`);
        }, 1000);
    }

    // endregion

    // region --- Move -------------------------------------------------------------------------------------------------
    async function moveBookmark(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) return;

        if (selectedCategory && targetUid === selectedCategory.uid) {
            toast.error('Items are already in this location');
            return;
        }

        let successCount = 0;
        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Moving bookmarks';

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

            if (successCount > 0) toast.success(`${successCount} bookmark${successCount > 1 ? 's' : ''} moved successfully`);
            if (failCount > 0) toast.error(`${failCount} bookmark${failCount > 1 ? 's' : ''} failed to move`);
        }, 1000);
    }

    // endregion

    // region --- Delete Bookmark --------------------------------------------------------------------------------------
    function deleteBookmark(bookmarkUid?: string): void {
        const uid = bookmarkUid ?? deleteBookmarkDialog.target?.uid;
        if (!uid) return;

        router.post(
            BookmarkController.delete(),
            {
                bookmarkUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    deleteBookmarkDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Deleting bookmark';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to delete bookmark');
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

    // region --- Delete Multiple Bookmarks ----------------------------------------------------------------------------
    async function deleteMultipleBookmarks(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) return;

        let successCount = 0;
        let failCount = 0;

        deleteMultipleBookmarksDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Deleting bookmarks';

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

            if (successCount > 0) toast.success(`${successCount} bookmark${successCount > 1 ? 's' : ''} deleted successfully`);
            if (failCount > 0) toast.error(`${failCount} bookmark${failCount > 1 ? 's' : ''} failed to delete`);
        }, 1000);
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
                },
                onSuccess: () => {
                    toast.success('Restored bookmarks');
                },
                onError: () => {
                    toast.error('Failed to restore bookmarks');
                },
                onFinish: () => {
                }
            }
        );
    }

    // endregion
</script>

<AppLayout>

    <!-- Items Count -->
    <ItemsCount count={filteredBookmarks.length} selected={$selected.size} />

    <!-- Sidebar -->
    <Sidebar
        title="Bookmarks"
        module="bookmarks"
        direction="left"
        items={sidebarItems}
        selectedUid={selectedCategory?.uid}
    >
        {#each sidebarItems as sidebarItem (sidebarItem.uid)}
            <SidebarItemAlt
                item={sidebarItem}
                selectedUid={selectedCategory?.uid}
                isSelected={sidebarItem.uid === selectedCategory?.uid}
                onDrop={moveBookmark}
                onDelete={(item) => deleteBookmarkDialog.open(item)}
            />
        {/each}
    </Sidebar>

    <!-- Content -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">
            <Content class="overflow-y-auto flex-grow min-h-0">

                <!-- Bookmarks -->
                {#if bookmarks.length}
                    {#if filteredBookmarks.length}
                        {#if bookmarks.length > 0}
                            <View.Divider title="Bookmarks" count={bookmarks.length} class="px-6" />
                        {/if}

                        <View.Container mode="table">
                            {#each bookmarks as item (item.uid)}
                                <View.Item
                                    mode="table"
                                    uid={item.uid}
                                    name={item.title}
                                    itemsSelectedCount={$selected.size}
                                    selectableItem={{ uid: item.uid, items: selectableItemsUids }}
                                    draggableItem={item}
                                    isSelected={$selected.has(item.uid)}
                                    onDelete={() => deleteBookmarkDialog.open(item)}
                                    onDeleteMultiple={() => deleteMultipleBookmarksDialog.open()}
                                >

                                    <!-- Bookmark  -->
                                    <Table.Cell>
                                        <div
                                            class="flex gap-4 truncate items-center flex-grow w-full min-w-0 cursor-pointer">
                                            <div class="relative h-8 w-8 flex-shrink-0">
                                                <div
                                                    class="absolute inset-0 aspect-square rounded-xl bg-primary/10 flex items-center justify-center"
                                                >
                                                    <BookmarkIcon size={16} class="text-text-muted" />
                                                </div>
                                                {#if item.favicon}
                                                    <img
                                                        src={item.favicon}
                                                        alt={item.title}
                                                        class="absolute inset-0 w-full h-full object-cover rounded-xl"
                                                    />
                                                {/if}
                                            </div>

                                            <p class="truncate text-ellipsis">{item.title}</p>
                                            <div class="text-text-muted text-xs truncate">
                                                {item.url || '-'}
                                            </div>
                                        </div>
                                    </Table.Cell>
                                </View.Item>
                            {/each}
                        </View.Container>
                    {:else}

                        <!-- No results found -->
                        <NoResultsFound />
                    {/if}
                {:else}

                    <!-- No Bookmarks Yet -->
                    <Empty icon={BookmarkIcon} title="No Bookmarks Yet" description="The beauty of zero bookmarks" />
                {/if}
            </Content>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- Bookmarks -->
                <ContextMenu.Item disabled>
                    <BookmarkIcon size={16} />
                    Bookmarks
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- Restore Last Deleted Bookmarks -->
                <ContextMenu.Item onclick={() => restoreLastDeletedBookmarks()}>
                    <RotateCcwIcon size={16} />
                    Restore Last Deleted Bookmarks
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

    <!-- Delete Bookmark -->
    <Dialog.Root bind:open={deleteBookmarkDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete Bookmark?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteBookmarkDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deleteBookmark()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Multiple Bookmarks -->
    <Dialog.Root bind:open={deleteMultipleBookmarksDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {$selected.size} Bookmarks?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteMultipleBookmarksDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deleteMultipleBookmarks()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>
