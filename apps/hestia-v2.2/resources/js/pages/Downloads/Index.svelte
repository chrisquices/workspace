<script lang="ts">
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';

    void [CheckIcon, CopyIcon, DownloadIcon, DownloadIcon2, HourglassIcon, RotateCcwIcon, Trash2Icon, XIcon, Card, ContextMenu, Dialog, Empty, Table];

    import { router } from '@inertiajs/svelte';
    import { usePage } from '@inertiajs/svelte';
    import CheckIcon from '@lucide/svelte/icons/check';
    import CopyIcon from '@lucide/svelte/icons/copy';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import DownloadIcon2 from '@lucide/svelte/icons/hard-drive-download';
    import HourglassIcon from '@lucide/svelte/icons/hourglass';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import XIcon from '@lucide/svelte/icons/x';
    import { onDestroy, onMount } from 'svelte';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';
    import type { Category } from '$lib/types/categories';
    import DownloadController from '@/actions/App/Http/Controllers/DownloadController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import { Badge } from '@/components/ui/badge';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Table from '@/components/ui/table';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Download } from '@/lib/types/downloads';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { createEcho } from '@/lib/utils/echo';
    import { isValidUrl } from '@/lib/utils/general';
    import { navigateTableItems } from '@/lib/utils/navigation';
    import { createRealDebridPoller, pullDownload } from '@/lib/utils/real-debrid';
    import { Module } from '@/enums';
    import BottomBar from '@/components/BottomBar.svelte';

    const page = usePage();

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        downloads: Download[];
    }

    let { categories, selectedCategory, downloads }: Props = $props();

    let filteredDownloads = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? downloads
            : downloads.filter(
                (item: Download) =>
                    item.title?.toLowerCase().includes($searchStore.query.toLowerCase().trim()) ||
                    item.url.toLowerCase().includes($searchStore.query.toLowerCase().trim())
            )
    );

    let selectableItemsUids = $derived(downloads.map((item: Download) => item.uid));

    let downloadProgress = $state<Record<string, number>>({});
    let echoInstance: ReturnType<typeof createEcho> | null = null;

    // region --- Echo & Polling ---------------------------------------------------------------------------------------
    const realDebridPoller = createRealDebridPoller();

    onMount(() => {
        echoInstance = createEcho();
        const channel = echoInstance.channel('downloads');

        channel.listen('DownloadProgressUpdated', (e: { uid: string; percentage: number }) => {
            downloadProgress = { ...downloadProgress, [e.uid]: e.percentage };
        });

        channel.listen('DownloadStatusUpdated', () => {
            router.reload({ only: ['downloads'] });
        });

        if (selectedCategory.uid === 'real-debrid') {
            realDebridPoller.start();
        }
    });

    onDestroy(() => {
        echoInstance?.leaveChannel('downloads');
        echoInstance?.disconnect();
        realDebridPoller.stop();
    });

    $effect(() => {
        if (selectedCategory.uid === 'real-debrid') {
            realDebridPoller.start();
        } else {
            realDebridPoller.stop();
        }
    });

    // endregion

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let restartDownloadDialog = createDialog();
    let restartMultipleDownloadsDialog = createDialog();
    let cancelDownloadDialog = createDialog();
    let cancelMultipleDownloadsDialog = createDialog();
    let deleteDownloadDialog = createDialog();
    let deleteMultipleDownloadsDialog = createDialog();
    let youtubeFormatDialog = createDialog();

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
                const downloadsToOpen = filteredDownloads.filter((download: Download) => $selected.has(download.uid));
                downloadsToOpen.forEach((download: Download) => {
                    window.open(download.url, '_blank');
                });
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size === 1) {
                    const download = filteredDownloads.find((download: Download) => download.uid === Array.from($selected)[0]);

                    if (download) {
                        deleteDownloadDialog.open(download);
                    }
                } else {
                    deleteMultipleDownloadsDialog.open();
                }
            },
            onArrowUp: () => {
                navigateTableItems(-1, filteredDownloads, $lastSelected, handleNavigate);
            },
            onArrowDown: () => {
                navigateTableItems(1, filteredDownloads, $lastSelected, handleNavigate);
            },
            onEscape: () => {
                if (deleteMultipleDownloadsDialog.isOpen) {
                    return;
                }

                resetSelection();
            },
            onSelectAll: () => {
                selected.set(new Set(filteredDownloads.map((download: Download) => download.uid)));
            },
            onPaste: () => {
                navigator.clipboard
                    .readText()
                    .then((text) => {
                        handlePaste(text);
                    })
                    .catch((error) => {
                        toast.error(error.message);
                    });
            },
            onCopy: () => {
                const downloadsToCopy = filteredDownloads.filter((download: Download) => $selected.has(download.uid));
                const urls = downloadsToCopy.map((download: Download) => download.url).join('\n');
                navigator.clipboard
                    .writeText(urls)
                    .then(() => {
                        toast.success('Downloads copied to clipboard');
                    })
                    .catch((error) => {
                        toast.error(error.message);
                    });
            }
        });
    });

    // endregion

    // region --- Process Pasted URLs ----------------------------------------------------------------------------------
    let pendingUrls = $state<string[]>([]);

    function containsYouTubeUrl(urls: string[]): boolean {
        return urls.some((url) => url.includes('youtube.com') || url.includes('youtu.be'));
    }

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

        if (selectedCategory.uid === 'general' && containsYouTubeUrl(lines)) {
            pendingUrls = lines;
            youtubeFormatDialog.open();

            return;
        }

        await processUrls(lines, null);
    }

    async function processUrls(urls: string[], variant: 'mp4' | 'mp3' | 'default' | null) {
        if (page.props.isDemo) {
            return;
        }

        progressDialog.open();
        progressDialog.state.title = 'Processing URLs';
        progressDialog.state.itemsProcessed = 0;
        progressDialog.state.itemsTotal = urls.length;

        let failCount = 0;

        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];

            await new Promise((resolve) => {
                router.post(DownloadController.queue(),
                    {
                        categoryUid: selectedCategory.uid,
                        url: url,
                        variant: variant ?? null
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: (errors) => {
                            failCount++;
                            toast.error(errors.message);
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

            if (failCount > 1) {
                toast.error(`${failCount} downloads failed to process`);
            }
        }, 1000);
    }

    // endregion

    // region --- Copy URL ---------------------------------------------------------------------------------------------
    function copyUrl(item: Download) {
        navigator.clipboard
            .writeText(item.url)
            .then(() => toast.success('URL copied to clipboard'))
            .catch(() => toast.error('Failed to copy URL'));
    }

    // endregion

    // region --- Cancel Download --------------------------------------------------------------------------------------
    function cancelDownload(item: Download) {
        const uid = item.uid ?? cancelDownloadDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            DownloadController.cancel(),
            {
                downloadUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    cancelDownloadDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Cancelling download';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: (error) => {
                    toast.error(error.message);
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

    // region --- Cancel Multiple Downloads ----------------------------------------------------------------------------
    async function cancelMultipleDownloads() {
        const uids = Array.from(get(selected));

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        cancelMultipleDownloadsDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Cancelling downloads';

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    DownloadController.cancel(),
                    {
                        downloadUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: (error) => {
                            failCount++;
                            toast.error(error.message);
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

            if (failCount > 0) {
                toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed to cancel`);
            }
        }, 1000);
    }

    // endregion

    // region --- Restart Download -------------------------------------------------------------------------------------
    function restartDownload(item: Download) {
        const uid = item.uid ?? cancelDownloadDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            DownloadController.restart(),
            {
                downloadUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    restartDownloadDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Restarting download';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: (error) => {
                    toast.error(error.message);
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

    // region --- Restart Multiple Downloads ---------------------------------------------------------------------------
    async function restartMultipleDownloads() {
        const uids = Array.from(get(selected));

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        restartMultipleDownloadsDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Restarting downloads';

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    DownloadController.restart(),
                    {
                        downloadUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: (error) => {
                            failCount++;
                            toast.error(error.message);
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

            if (failCount > 0) {
                toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed to restart`);
            }
        }, 1000);
    }

    // endregion

    // region --- Pull Multiple Downloads ------------------------------------------------------------------------------
    function pullMultipleDownloads() {
        Array.from($selected).forEach((uid) => {
            const download = filteredDownloads.find((i: Download) => i.uid === uid);

            if (download) {
                pullDownload(download);
            }
        });
    }

    // endregion

    // region --- Delete Download --------------------------------------------------------------------------------------
    function deleteDownload() {
        const uid = deleteDownloadDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            DownloadController.delete(),
            {
                downloadUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    deleteDownloadDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Deleting download';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: (error) => {
                    toast.error(error.message);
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

    // region --- Delete Multiple Downloads ----------------------------------------------------------------------------
    async function deleteMultipleDownloads() {
        const uids = Array.from(get(selected));

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        deleteMultipleDownloadsDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Deleting downloads';

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    DownloadController.delete(),
                    {
                        downloadUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: (error) => {
                            failCount++;
                            toast.error(error.message);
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

            if (failCount > 0) {
                toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed to delete`);
            }
        }, 1000);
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
        <!-- List of Downloads -->
        <Card.Content class="grow p-6">
            {#if downloads.length}
                {#if filteredDownloads.length}

                    {@const sections = [
                        {
                            label: 'Downloading',
                            items: filteredDownloads.filter((i) => (i.status === 'downloading' || i.status === 'queued'))
                        },
                        { label: 'Failed', items: filteredDownloads.filter((i) => i.status === 'failed') },
                        {
                            label: 'Cancelled',
                            items: filteredDownloads.filter((i) => i.status === 'cancelled')
                        },
                        {
                            label: 'Completed',
                            items: filteredDownloads.filter((i) => i.status === 'completed')
                        },
                    ]}

                    <Table.Root>
                        <Table.Header>
                            <Table.Row>
                                <Table.Head>Name</Table.Head>
                                <Table.Head>URL</Table.Head>
                                <Table.Head>Status</Table.Head>
                            </Table.Row>
                        </Table.Header>
                        {#if downloads.length}
                            <Table.Body>
                                {#each sections as section (section.label)}
                                    {#each section.items as item (item.uid)}
                                        <ContextMenu.Root>
                                            <ContextMenu.Trigger class="contents">
                                                <Table.Row
                                                    data-item
                                                    data-item-uid={item.uid}
                                                    selectableItem={{uid: item.uid, items: selectableItemsUids}}
                                                    isSelected={$selected.has(item.uid)}
                                                    draggableItem={item}
                                                >

                                                    <!-- Name  -->
                                                    <Table.Cell>
                                                        <div class="flex items-center gap-4">
                                                            <p class="truncate text-ellipsis">{item.filename}</p>
                                                        </div>
                                                    </Table.Cell>

                                                    <!-- URL -->
                                                    <Table.Cell>
                                                        {item.url || 'Unknown'}
                                                    </Table.Cell>

                                                    <!-- Status -->
                                                    <Table.Cell class="text-muted w-56">
                                                        {#if item.status === 'downloading'}
                                                            <Badge variant="secondary" class="w-full animate-pulse">
                                                                <Loader2Icon size={14} class="animate-spin shrink-0" />
                                                                Downloading {Math.round(downloadProgress[item.uid] ?? 0)}%
                                                            </Badge>
                                                        {:else if item.status === 'queued'}
                                                            <Badge variant="secondary" class="w-full animate-pulse">
                                                                <HourglassIcon size={14} class="shrink-0" />
                                                                Queued
                                                            </Badge>
                                                        {:else if item.status === 'completed'}
                                                            <Badge variant="success" class="w-full">
                                                                <CheckIcon size={14} class="shrink-0" />
                                                                Complete
                                                            </Badge>
                                                        {:else if item.status === 'failed'}
                                                            <Badge variant="destructive" class="w-full">
                                                                <XIcon size={14} class="shrink-0" />
                                                                Failed
                                                            </Badge>
                                                        {/if}
                                                    </Table.Cell>

                                                </Table.Row>
                                            </ContextMenu.Trigger>

                                            <ContextMenu.Content>

                                                <!-- Download Name -->
                                                <ContextMenu.Item disabled>
                                                    <DownloadIcon />
                                                    {item.filename}
                                                </ContextMenu.Item>

                                                <!-- Separator -->
                                                <ContextMenu.Separator />

                                                <!-- Copy URL -->
                                                <ContextMenu.Item onclick={() => copyUrl(item)}>
                                                    <CopyIcon />
                                                    Copy URL
                                                </ContextMenu.Item>

                                                {#if selectedCategory.uid === 'general'}
                                                    <!-- Cancel Download -->
                                                    {#if ['queued', 'downloading'].includes(item.status)}
                                                        {#if $selected.size === 0 || $selected.size === 1}
                                                            <ContextMenu.Item onclick={() => cancelDownload(item)}>
                                                                <XIcon />
                                                                Cancel
                                                            </ContextMenu.Item>
                                                        {:else}
                                                            <ContextMenu.Item onclick={() => cancelMultipleDownloads()}>
                                                                <XIcon />
                                                                Cancel ({$selected.size})
                                                            </ContextMenu.Item>
                                                        {/if}
                                                    {/if}

                                                    <!-- Restart Download -->
                                                    {#if ['failed', 'cancelled'].includes(item.status)}
                                                        {#if $selected.size === 0 || $selected.size === 1}
                                                            <ContextMenu.Item onclick={() => restartDownload(item)}>
                                                                <RotateCcwIcon />
                                                                Restart
                                                            </ContextMenu.Item>
                                                        {:else}
                                                            <ContextMenu.Item onclick={() => restartMultipleDownloads()}>
                                                                <RotateCcwIcon />
                                                                Restart ({$selected.size})
                                                            </ContextMenu.Item>
                                                        {/if}
                                                    {/if}
                                                {/if}

                                                <!-- Download -->
                                                {#if selectedCategory.uid === 'real-debrid'}
                                                    {#if $selected.size === 0 || $selected.size === 1}
                                                        <ContextMenu.Item onclick={() => pullDownload(item)}>
                                                            <DownloadIcon2 />
                                                            Download
                                                        </ContextMenu.Item>
                                                    {:else}
                                                        <ContextMenu.Item onclick={() => pullMultipleDownloads()}>
                                                            <DownloadIcon2 />
                                                            Download ({$selected.size})
                                                        </ContextMenu.Item>
                                                    {/if}
                                                {/if}

                                                <!-- Delete Download -->
                                                {#if $selected.size === 0 || $selected.size === 1}
                                                    <ContextMenu.Item onclick={() => deleteDownloadDialog.open(item)}>
                                                        <Trash2Icon />
                                                        Delete
                                                    </ContextMenu.Item>
                                                {:else}
                                                    <ContextMenu.Item onclick={() => deleteMultipleDownloadsDialog.open()}>
                                                        <Trash2Icon />
                                                        Delete ({$selected.size})
                                                    </ContextMenu.Item>
                                                {/if}
                                            </ContextMenu.Content>
                                        </ContextMenu.Root>
                                    {/each}
                                {/each}
                            </Table.Body>
                        {:else}
                            <!-- No downloads Yet -->
                            <Empty.Root>
                                <Empty.Header>
                                    <Empty.Media>
                                        <DownloadIcon />
                                    </Empty.Media>
                                    <Empty.Title>No Downloads Yet</Empty.Title>
                                </Empty.Header>
                            </Empty.Root>
                        {/if}
                    </Table.Root>

                {:else}
                    <!-- No results found -->
                    <NoResultsFound />
                {/if}
            {:else}

                <!-- No Downloads Yet -->
                <Empty.Root>
                    <Empty.Header>
                        <Empty.Media>
                            <DownloadIcon />
                        </Empty.Media>
                        <Empty.Title>No Downloads Yet</Empty.Title>
                    </Empty.Header>
                </Empty.Root>
            {/if}
        </Card.Content>
    </div>

    <!-- Bottom Bar -->
    <BottomBar>

        <!-- Categories -->
        <CategoriesButtonGroup
            module={Module.Downloads}
            categories={categories}
            selectedCategory={selectedCategory}
        />

        <!-- Items Count -->
        <ItemsCount count={filteredDownloads.length} selected={$selected.size} />
    </BottomBar>
</AppLayout>

<!-- Delete Download -->
<Dialog.Root bind:open={deleteDownloadDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete Download?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteDownload()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Multiple Downloads -->
<Dialog.Root bind:open={deleteMultipleDownloadsDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete {$selected.size} Downloads?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteMultipleDownloads()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- YouTube Format Selection -->
<Dialog.Root bind:open={youtubeFormatDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>YouTube Download Format</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body class="grid grid-cols-3 gap-6">

            <!-- Default -->
            <Button variant="secondary" size="lg"
                    onclick={async () => {
                        youtubeFormatDialog.close();
                        await processUrls(pendingUrls, 'default');
                    }}
            >
                Auto
            </Button>

            <!-- MP4 -->
            <Button variant="secondary" size="lg"
                    onclick={async () => {
                        youtubeFormatDialog.close();
                        await processUrls(pendingUrls, 'mp4');
                    }}
            >
                MP4
            </Button>

            <!-- MP3 -->
            <Button variant="secondary" size="lg"
                    onclick={async () => {
                        youtubeFormatDialog.close();
                        await processUrls(pendingUrls, 'mp3');
                    }}
            >
                MP3
            </Button>
        </Dialog.Body>
    </Dialog.Content>
</Dialog.Root>
