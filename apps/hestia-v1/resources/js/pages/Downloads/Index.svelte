<script lang="ts">
    void [BanIcon, CheckIcon, ClockIcon, HourglassIcon, XIcon, ContextMenu, Dialog, Form, Table, View];

    import { router } from '@inertiajs/svelte';
    import BanIcon from '@lucide/svelte/icons/ban';
    import CheckIcon from '@lucide/svelte/icons/check';
    import ClockIcon from '@lucide/svelte/icons/clock';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import HourglassIcon from '@lucide/svelte/icons/hourglass';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import XIcon from '@lucide/svelte/icons/x';
    import { onDestroy, onMount } from 'svelte';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';

    import DownloadController from '@/actions/App/Http/Controllers/DownloadController';
    import Content from '@/components/Content.svelte';
    import Empty from '@/components/Empty.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import * as Table from '@/components/ui/table';
    import * as View from '@/components/ui/view';
    import AppLayout from '@/layouts/AppLayout.svelte';
    import { createEcho } from '@/lib/echo';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Downloads } from '@/lib/types/downloads';
    import { isValidUrl } from '@/lib/utils';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { navigateTableItems } from '@/lib/utils/navigation';

    // Props
    interface Props {
        downloads: Downloads[];
        isDemo: boolean;
    }

    let { downloads, isDemo }: Props = $props();

    let filteredDownloads = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? downloads
            : downloads.filter(
                (item: Downloads) =>
                    item.title?.toLowerCase().includes($searchStore.query.toLowerCase().trim()) ||
                    item.url.toLowerCase().includes($searchStore.query.toLowerCase().trim())
            )
    );

    let selectableItemsUids = $derived(downloads.map((item: Downloads) => item.uid));

    let downloadProgress = $state<Record<string, number>>({});
    let echoInstance: ReturnType<typeof createEcho> | null = null;

    onMount(() => {
        echoInstance = createEcho();
        const channel = echoInstance.channel('downloads');

        channel.listen('DownloadProgressUpdated', (e: { uid: string; percentage: number }) => {
            downloadProgress = { ...downloadProgress, [e.uid]: e.percentage };
        });

        channel.listen('DownloadStatusUpdated', () => {
            router.reload({ only: ['downloads'] });
        });
    });

    onDestroy(() => {
        echoInstance?.leaveChannel('downloads');
        echoInstance?.disconnect();
    });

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
                const downloadsToOpen = filteredDownloads.filter((download: Downloads) => $selected.has(download.uid));
                downloadsToOpen.forEach((download: Downloads) => {
                    window.open(download.url, '_blank');
                });
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size === 1) {
                    const download = filteredDownloads.find((download: Downloads) => download.uid === Array.from($selected)[0]);
                    if (download) deleteDownloadDialog.open(download);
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
                if (deleteMultipleDownloadsDialog.isOpen) return;
                resetSelection();
            },
            onSelectAll: () => {
                selected.set(new Set(filteredDownloads.map((download: Downloads) => download.uid)));
            },
            onPaste: () => {
                navigator.clipboard
                    .readText()
                    .then((text) => {
                        handlePaste(text);
                    })
                    .catch((err) => {
                        console.error('Failed to read clipboard', err);
                        toast.error('Failed to read clipboard');
                    });
            },
            onCopy: () => {
                const downloadsToCopy = filteredDownloads.filter((download: Downloads) => $selected.has(download.uid));
                const urls = downloadsToCopy.map((download: Downloads) => download.url).join('\n');
                navigator.clipboard
                    .writeText(urls)
                    .then(() => {
                        toast.success('Downloads copied to clipboard');
                    })
                    .catch((err) => {
                        console.error('Failed to copy downloads to clipboard', err);
                        toast.error('Failed to copy downloads to clipboard');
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

        if (containsYouTubeUrl(lines)) {
            pendingUrls = lines;
            youtubeFormatDialog.open();
            return;
        }

        await processUrls(lines, null);
    }

    async function processUrls(urls: string[], format: 'mp4' | 'mp3' | 'default' | null) {
        if (isDemo) return;

        progressDialog.open();
        progressDialog.state.title = 'Processing URLs';
        progressDialog.state.itemsProcessed = 0;
        progressDialog.state.itemsTotal = urls.length;

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];

            await new Promise((resolve) => {
                router.post(DownloadController.queue(),
                    {
                        url: url,
                        format: format ?? null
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
                    });
            });
        }

        setTimeout(() => {
            progressDialog.close();


            // if (successCount > 0) toast.success(`${successCount} download${successCount > 1 ? 's' : ''} added`);
            // if (failCount > 0) toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed`);
        }, 1000);
    }

    // endregion

    // region --- Cancel Download --------------------------------------------------------------------------------------
    function cancelDownload(item) {
        const uid = item.uid ?? cancelDownloadDialog.target?.uid;
        if (!uid) return;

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
                onError: () => {
                    toast.error('Failed to cancel download');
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
        if (uids.length === 0) return;

        let successCount = 0;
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

            if (successCount > 0) toast.success(`${successCount} download${successCount > 1 ? 's' : ''} cancelled successfully`);
            if (failCount > 0) toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed to cancel`);
        }, 1000);
    }

    // endregion

    // region --- Restart Download -------------------------------------------------------------------------------------
    function restartDownload(item) {
        const uid = item.uid ?? cancelDownloadDialog.target?.uid;
        if (!uid) return;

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
                onError: () => {
                    toast.error('Failed to restart download');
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
        if (uids.length === 0) return;

        let successCount = 0;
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

            if (successCount > 0) toast.success(`${successCount} download${successCount > 1 ? 's' : ''} restarted successfully`);
            if (failCount > 0) toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed to restart`);
        }, 1000);
    }

    // endregion

    // region --- Delete Download --------------------------------------------------------------------------------------
    function deleteDownload() {
        const uid = deleteDownloadDialog.target?.uid;
        if (!uid) return;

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
                onError: () => {
                    toast.error('Failed to delete download');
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
        if (uids.length === 0) return;

        let successCount = 0;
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

            if (successCount > 0) toast.success(`${successCount} download${successCount > 1 ? 's' : ''} deleted successfully`);
            if (failCount > 0) toast.error(`${failCount} download${failCount > 1 ? 's' : ''} failed to delete`);
        }, 1000);
    }

    // endregion
</script>

<AppLayout>

    <!-- Items Count -->
    <ItemsCount count={filteredDownloads.length} selected={$selected.size} />

    <!-- Downloads -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">
            <Content class="overflow-y-auto flex-grow min-h-0 p-0 2xl:max-w-8xl mx-auto">

                {#if isDemo}
                    <div class="flex h-full items-center justify-center">
                        <p class="text-center">This feature is not available in demo mode.</p>
                    </div>
                {:else}
                    <!-- Downloads -->
                    {#if downloads.length}
                        {#if filteredDownloads.length}
                            {@const sections = [
                                { label: 'Downloading', items: filteredDownloads.filter((i) => (i.status === 'downloading' || i.status === 'queued')) },
                                { label: 'Failed', items: filteredDownloads.filter((i) => i.status === 'failed') },
                                { label: 'Cancelled', items: filteredDownloads.filter((i) => i.status === 'cancelled') },
                                { label: 'Completed', items: filteredDownloads.filter((i) => i.status === 'completed') },
                            ]}

                            {#each sections as section}
                                {#if section.items.length > 0}
                                    <View.Divider title={section.label} count={section.items.length} class="px-4"/>
                                {/if}

                                <View.Container mode="table">
                                    {#each section.items as item (item.uid)}
                                        <View.Item
                                            mode="table"
                                            uid={item.uid}
                                            name={item.filename || item.url}
                                            itemsSelectedCount={$selected.size}
                                            selectableItem={{ uid: item.uid, items: selectableItemsUids }}
                                            isSelected={$selected.has(item.uid)}
                                            onCancel={['queued', 'downloading'].includes(item.status) ? () => cancelDownload(item) : undefined}
                                            onCancelMultiple={['queued', 'downloading'].includes(item.status) ? () => cancelMultipleDownloads() : undefined}
                                            onRestart={['failed'].includes(item.status) ? () => restartDownload(item) : undefined}
                                            onRestartMultiple={['failed'].includes(item.status) ? () => restartMultipleDownloads() : undefined}
                                            onDelete={() => deleteDownloadDialog.open(item)}
                                            onDeleteMultiple={() => deleteMultipleDownloadsDialog.open()}
                                        >

                                            <!-- Name -->
                                            <Table.Cell class="w-full">
                                                <div class="flex items-center gap-2">
                                                    <DownloadIcon size={16} />
                                                    <span class="truncate">{item.filename || item.url}</span>
                                                    {#if item.filename && item.url}
                                                        <span class="text-text-muted truncate">
                                                            {item.url}
                                                        </span>
                                                    {/if}
                                                </div>
                                            </Table.Cell>

                                            <!-- Progress -->
                                            <Table.Cell class="w-56">
                                                {#if item.status === 'downloading'}
                                                    <div class="flex items-center justify-end gap-1.5 animate-pulse">
                                                        <Loader2Icon size={14} class="animate-spin shrink-0" />
                                                        <span>Downloading {Math.round(downloadProgress[item.uid] ?? 0)}%</span>
                                                    </div>
                                                {:else if item.status === 'caching'}
                                                    <div class="flex items-center justify-end gap-1.5 animate-pulse">
                                                        <Loader2Icon size={14} class="animate-spin shrink-0" />
                                                        <span>Caching {Math.round(downloadProgress[item.uid] ?? 0)}%</span>
                                                    </div>
                                                {:else if item.status === 'queued'}
                                                    <div class="flex items-center justify-end gap-1.5 opacity-50">
                                                        <HourglassIcon size={14} class="shrink-0" />
                                                        <span>Queued</span>
                                                    </div>
                                                {:else if item.status === 'completed'}
                                                    <div class="flex items-center justify-end gap-1.5 opacity-50">
                                                        <CheckIcon size={14} class="shrink-0" />
                                                        <span>Complete</span>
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

                        <!-- No Downloads Yet -->
                        <Empty icon={DownloadIcon} title="No Downloads Yet"
                               description="Data's not going to hoard itself" />
                    {/if}
                {/if}

            </Content>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- Downloads -->
                <ContextMenu.Item disabled>
                    <DownloadIcon size={16} />
                    Downloads
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

            </ContextMenu.Group>
        </ContextMenu.Content>
    </ContextMenu.Root>

    <!-- Delete Download -->
    <Dialog.Root bind:open={deleteDownloadDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete Download?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteDownloadDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deleteDownload()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Multiple Downloads -->
    <Dialog.Root bind:open={deleteMultipleDownloadsDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {$selected.size} Downloads?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteMultipleDownloadsDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deleteMultipleDownloads()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- YouTube Format Selection -->
    <Dialog.Root bind:open={youtubeFormatDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Select Format</Dialog.Title>
                <Dialog.Description>Choose download format for YouTube video(s)</Dialog.Description>
            </Dialog.Header>

            <Form.Container>

                <!-- Default -->
                <button
                    onclick={async () => {
                        youtubeFormatDialog.close();
                        await processUrls(pendingUrls, 'default');
                    }}
                    class="flex items-center justify-center w-32 h-32 border-2 border-border/25 rounded-lg hover:bg-accent transition-colors cursor-pointer"
                >
                    <span class="text-xl font-semibold">Default</span>
                </button>

                <!-- MP4 -->
                <button
                    onclick={async () => {
                        youtubeFormatDialog.close();
                        await processUrls(pendingUrls, 'mp4');
                    }}
                    class="flex items-center justify-center w-32 h-32 border-2 border-border/25 rounded-lg hover:bg-accent transition-colors cursor-pointer"
                >
                    <span class="text-xl font-semibold">MP4</span>
                </button>

                <!-- MP3 -->
                <button
                    onclick={async () => {
                        youtubeFormatDialog.close();
                        await processUrls(pendingUrls, 'mp3');
                    }}
                    class="flex items-center justify-center w-32 h-32 border-2 border-border/25 rounded-lg hover:bg-accent transition-colors cursor-pointer"
                >
                    <span class="text-xl font-semibold">MP3</span>
                </button>
            </Form.Container>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>
