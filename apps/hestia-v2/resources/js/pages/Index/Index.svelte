<script lang="ts">
    import FolderUpIcon from '@lucide/svelte/icons/folder-up';

    void [ArchiveIcon, ArrowDownToLineIcon, Grid3x3Icon, ImageIcon, ImagesIcon, LinkIcon, PlusIcon, Settings2Icon, Trash2Icon, Card, ContextMenu, Dialog, Empty, Form, Grid];

    import { router } from '@inertiajs/svelte';
    import { usePage } from '@inertiajs/svelte';
    import ArchiveIcon from '@lucide/svelte/icons/archive';
    import ArrowDownToLineIcon from '@lucide/svelte/icons/arrow-down-to-line';
    import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
    import ImageIcon from '@lucide/svelte/icons/image';
    import ImagesIcon from '@lucide/svelte/icons/images';
    import LinkIcon from '@lucide/svelte/icons/link';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Settings2Icon from '@lucide/svelte/icons/settings-2';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import { onDestroy, onMount } from 'svelte';
    import { SvelteMap } from 'svelte/reactivity';
    import { toast } from 'svelte-sonner';
    import { loading } from '$lib/stores/loading.svelte';
    import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
    import IndexController from '@/actions/App/Http/Controllers/IndexController';
    import SettingController from '@/actions/App/Http/Controllers/SettingController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form';
    import * as Grid from '@/components/ui/grid';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import { Separator } from '@/components/ui/separator';
    import { Textarea } from '@/components/ui/textarea';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { selected, resetSelection } from '@/lib/stores/selection';
    import type { IndexItem, IndexSettings } from '@/lib/types';
    import type { Category } from '@/lib/types/categories';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { createEcho } from '@/lib/utils/echo';
    import BottomBar from '@/components/BottomBar.svelte';
    import Grid2x2Icon from '@lucide/svelte/icons/grid-2x2';
    import ListIcon from '@lucide/svelte/icons/list';
    import FileUpIcon from '@lucide/svelte/icons/file-up';

    const page = usePage();

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        indexItems: IndexItem[];
        isIndexPullingData: string | null;
        indexSettings: IndexSettings;
    }

    let {
        categories,
        selectedCategory,
        indexItems,
        indexSettings,
        isIndexPullingData
    }: Props = $props();

    let selectableItemsUids = $derived(indexItems.map((i) => i.uid));

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });
    let editIndexSettingsDialog = createDialog({ bannedKeywords: '', favoriteKeywords: '' });
    let editDataUrlsDialog = createDialog({});

    $effect(() => {
        editIndexSettingsDialog.state.bannedKeywords = parseKeywords(indexSettings.bannedKeywords);
        editIndexSettingsDialog.state.favoriteKeywords = parseKeywords(indexSettings.favoriteKeywords);
    });

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    $effect(() => {
        return setupKeyboardNavigation({
            onSave: async () => {
                if (editIndexSettingsDialog.isOpen) {
                    updateIndexSettings();
                }

                if (editDataUrlsDialog.isOpen) {
                    updateUrls();
                }
            },
            allowWhenDialogOpen: {
                onSave: () => true
            },
            allowInInput: {
                onSave: () => true
            }
        });
    });

    // endregion

    // region --- Select Index Item ------------------------------------------------------------------------------------
    function selectIndexItem(item: IndexItem) {
        window.open(item.url, '_blank');
    }

    // endregion

    // region --- Category Data URLs -----------------------------------------------------------------------------------
    let urls = $state<string[]>([]);
    let newUrl = $state('');

    function removeUrl(index: number) {
        urls = urls.filter((_, i) => i !== index);
    }

    function addUrl() {
        if (!newUrl.trim()) {
            return;
        }

        urls = [...urls, newUrl.trim()];
        newUrl = '';
    }

    function updateUrls() {
        router.post(
            CategoryController.updateData(),
            {
                categoryUid: selectedCategory.uid,
                key: 'urls',
                value: urls.filter((u) => u.trim())
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Updating URLs');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => editDataUrlsDialog.close());
                },
                onError: (error) => {
                    loading.finishLoading(1000, () => toast.error(error.message));
                },
            }
        );
    }

    // endregion

    // region --- Update Index Settings --------------------------------------------------------------------------------
    function updateIndexSettings() {
        const favorite = parseKeywords(editIndexSettingsDialog.state.favoriteKeywords)
            .split(/[\n,]/)
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0);

        const banned = parseKeywords(editIndexSettingsDialog.state.bannedKeywords)
            .split(/[\n,]/)
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0);

        loading.startLoading('Saving settings');

        router.post(
            SettingController.updateMultiple().url,
            {
                updates: [
                    {
                        group: 'index',
                        key: 'banned_keywords',
                        value: banned,
                    },
                    {
                        group: 'index',
                        key: 'favorite_keywords',
                        value: favorite,
                    },
                ]
            },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    loading.finishLoading(1000, () => {
                        resetSelection();
                        editIndexSettingsDialog.close();
                    });
                },
                onError: () => {
                    loading.finishLoading(0);
                },
            }
        );
    }

    function parseKeywords(value: string | string[]): string {
        if (Array.isArray(value)) {
            return value.join(', ');
        }

        try {
            return JSON.parse(value ?? '[]').join(', ');
        } catch {
            return value ?? '';
        }
    }

    // endregion

    // region --- Pull Data --------------------------------------------------------------------------------------------
    let echoInstance = $state<ReturnType<typeof createEcho> | null>(null);
    let scrapingUid = $state<string | null>(null);

    $effect(() => {
        scrapingUid = isIndexPullingData;
    });

    onMount(() => {
        echoInstance = createEcho();
        const channel = echoInstance.channel('index-puller');

        channel.listen('IndexScrapeStatusUpdated', (e: { status: string }) => {
            scrapingUid = e.status === 'idle' ? null : e.status;
        });

        channel.listen('IndexItemCreated', () => {
            router.reload({ only: ['indexItems'] });
        });
    });

    onDestroy(() => {
        echoInstance?.leaveChannel('index-puller');
        echoInstance?.disconnect();
    });

    async function pullData() {
        if (!selectedCategory) {
            return;
        }

        if (scrapingUid) {
            return;
        }

        scrapingUid = selectedCategory.uid;

        router.post(
            IndexController.pullData(),
            {
                categoryUid: selectedCategory.uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onError: (error) => {
                    toast.error(error.message);
                    scrapingUid = null;
                },
            }
        );
    }

    // endregion

    // region --- Pull Twitch Data -------------------------------------------------------------------------------------
    let twitchChannels = $state<IndexItem[]>([]);

    async function loadTwitchChannels() {
        if (!selectedCategory) {
            return;
        }

        scrapingUid = selectedCategory.uid;
        twitchChannels = [];

        try {
            const usernames: string[] = [];
            const urlMap = new SvelteMap<string, string>();

            for (const channel of (selectedCategory.data?.urls ?? [])) {
                const urlMatch = channel.match(/twitch\.tv\/([^/?]+)/);

                if (urlMatch) {
                    const username = urlMatch[1];
                    usernames.push(username);
                    urlMap.set(username.toLowerCase(), channel);
                }
            }

            if (usernames.length > 0) {
                const response = await fetch(`https://api.ivr.fi/v2/twitch/user?login=${usernames.join(',')}`);

                if (response.ok) {
                    const data = await response.json();

                    if (Array.isArray(data)) {
                        twitchChannels = data
                            .map((channelData) => ({
                                uid: channelData.id,
                                title: channelData.stream?.title || null,
                                url: urlMap.get(channelData.login.toLowerCase()) || '',
                                isFavorite: false,
                                createdAt: 'live',
                                thumbUrl: channelData.stream
                                    ? `https://static-cdn.jtvnw.net/previews-ttv/live_user_${channelData.login}-440x248.jpg`
                                    : channelData.logo,
                                metadata: {
                                    streamerName: channelData.displayName,
                                    profilePicture: channelData.logo,
                                    isLive: channelData.stream !== null
                                }
                            }));
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load channels:', error);
        }

        scrapingUid = null;
    }

    $effect(() => {
        if (selectedCategory.uid === 'twitch') {
            loadTwitchChannels();
        }
    });

    // endregion

    // region --- Grouping & Sectioning --------------------------------------------------------------------------------
    function groupByChannel(items: IndexItem[]) {
        return Object.entries(
            items.reduce<Record<string, IndexItem[]>>((acc, item) => {
                const channel = item.metadata.channelName ?? 'Unknown';
                (acc[channel] ??= []).push(item);

                return acc;
            }, {})
        ).map(([label, items]) => ({ label, items }));
    }

    const sections = $derived((() => {
        let result: {
            label: string;
            items: IndexItem[];
            aspectRatio: string;
            size: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
        }[] = [];

        if (selectedCategory.uid === 'youtube') {
            result = groupByChannel(indexItems).map((s) => ({
                ...s,
                aspectRatio: 'aspect-video',
                size: 'xl' as const
            }));
        }

        if (selectedCategory.uid === 'twitch') {
            result = [
                {
                    label: 'Live',
                    items: twitchChannels.filter((c) => c.metadata.isLive),
                    aspectRatio: 'aspect-video',
                    size: 'xl' as const
                },
                {
                    label: 'Offline',
                    items: twitchChannels.filter((c) => !c.metadata.isLive),
                    aspectRatio: 'aspect-video',
                    size: 'xl' as const
                }
            ];
        }

        if (selectedCategory.uid === 'tiktok') {
            result = groupByChannel(indexItems).map((s) => ({
                ...s,
                aspectRatio: 'aspect-[3/4]',
                size: 'md' as const
            }));
        }

        if (selectedCategory.uid === 'instagram') {
            result = groupByChannel(indexItems).map((s) => ({
                ...s,
                aspectRatio: 'aspect-[3/4]',
                size: 'md' as const
            }));
        }

        if (selectedCategory.uid === 'ehentai') {
            result = [{ label: 'Galleries', items: indexItems, aspectRatio: 'aspect-[3/4]', size: 'md' as const }];
        }

        if (selectedCategory.uid === 'ososedki') {
            result = [{ label: 'Albums', items: indexItems, aspectRatio: 'aspect-[3/4]', size: 'md' as const }];
        }

        if (selectedCategory.uid === 'cosbooru') {
            result = [{ label: 'Posts', items: indexItems, aspectRatio: 'aspect-square', size: 'md' as const }];
        }

        if (selectedCategory.uid === 'gelbooru') {
            result = [{ label: 'Posts', items: indexItems, aspectRatio: 'aspect-square', size: 'md' as const }];
        }

        return result;
    })());

    // endregion

    // region --- Archive Index Item -----------------------------------------------------------------------------------
    function archiveIndexItem(indexItem: IndexItem) {
        const uid = indexItem.uid;

        router.post(
            IndexController.archiveIndexItem().url,
            {
                indexItemUid: uid
            },
            {
                onSuccess: () => {
                    toast.success('Item archived');
                },
                onError: () => {
                    toast.error('Failed to archive item');
                },
            }
        );
    }

    // endregion

    // region --- Archive Multiple Index Items -------------------------------------------------------------------------
    async function archiveMultipleIndexItems(): Promise<void> {
        const uids = Array.from($selected);

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Archiving items';

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    IndexController.archiveIndexItem().url,
                    {
                        indexItemUid: uid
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
                toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to archive`);
            }
        }, 1000);
    }

    // endregion

    // region --- Archive All Category Items ----------------------------------------------------------------------
    function archiveAllIndexItems() {
        router.post(
            IndexController.archiveAllIndexItems().url,
            {
                categoryUid: selectedCategory.uid
            },
            {
                onStart: () => {
                    progressDialog.open();
                    progressDialog.state.title = 'Archiving items';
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
    }

    // endregion
</script>

<AppLayout>

    <!-- Card -->
    <div
        class="w-full grow min-h-0 flex flex-row"
        role="presentation"
        onclick={resetSelection}
    >

        <!-- Content -->
        <Card.Content class="grow p-6">

            <!-- Index Items -->
            {#if scrapingUid === selectedCategory.uid}
                <div class="absolute inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div
                        class="flex flex-col justify-center items-center gap-4 h-full w-full pb-4">
                        <Loader2Icon class="animate-spin" />
                        <p>Pulling data</p>
                    </div>
                </div>
            {/if}

            <!-- Category Items -->
            {#if !selectedCategory}
                {#if page.props.isDemo}
                    <div class="flex flex-col gap-4 h-full items-center justify-center">
                        <p class="text-center">
                            For Demo purposes, only <b class="text-accent">3 indexes</b> are available (YouTube,
                            Twitch, TikTok).
                        </p>
                        <p class="text-center">
                            Other sources are disabled due to scraping restrictions, rate limits, and IP ban risks.
                        </p>
                    </div>
                {:else}
                    <!-- Select an Index -->
                    <Empty.Root>
                        <Empty.Header>
                            <Empty.Media>
                                <Grid3x3Icon />
                            </Empty.Media>
                            <Empty.Title>Select an Index</Empty.Title>
                        </Empty.Header>
                    </Empty.Root>
                {/if}
            {:else}
                <!-- No Data Available -->
                {#if !scrapingUid && (selectedCategory.uid === 'twitch' ? twitchChannels.length === 0 : indexItems.length === 0)}
                    <Empty.Root>
                        <Empty.Header>
                            <Empty.Media>
                                <Grid3x3Icon />
                            </Empty.Media>
                            <Empty.Title>No Data Available</Empty.Title>
                        </Empty.Header>
                    </Empty.Root>
                {:else}
                    {#each sections as section (section.label)}
                        {#if section.items.length > 0}
                            <div class="flex items-center gap-4">
                                <span class="text-muted whitespace-nowrap">{section.label}</span>
                                <div class="flex-1 min-w-0">
                                    <Separator />
                                </div>
                            </div>
                        {/if}

                        <Grid.Root itemSize={section.size}>
                            {#each section.items as item (`${section.label}-${item.uid ?? item.title}`)}
                                <ContextMenu.Root>
                                    <ContextMenu.Trigger>
                                        <Grid.Item
                                            uid={item.uid}
                                            isSelected={$selected.has(item.uid)}
                                            selectableItem={{ uid: item.uid, items: selectableItemsUids }}
                                            aspectRatio={section.aspectRatio}
                                            onclick={() => selectIndexItem(item)}
                                            onauxclick={(e) => {
                                            if (e.button !== 1 || !item.url) {
                                                return;
                                            }

                                            e.preventDefault();
                                            selectIndexItem(item);
                                        }}
                                        >
                                            <Grid.Image
                                                src={item.thumbUrl}
                                                alt={item.title}
                                            />
                                            <Grid.Overlay selected={$selected.has(item.uid)} />
                                            <Grid.Label>{item.title}</Grid.Label>
                                        </Grid.Item>
                                    </ContextMenu.Trigger>

                                    <ContextMenu.Content>

                                        <!-- Index Item Name -->
                                        <ContextMenu.Item disabled>
                                            <ImageIcon />
                                            {item.title}
                                        </ContextMenu.Item>

                                        <!-- Separator -->
                                        <ContextMenu.Separator />

                                        {#if ['youtube', 'tiktok', 'ehentai', 'ososedki', 'cosbooru', 'gelbooru'].includes(selectedCategory.uid)}
                                            <!-- Archive Index Item -->
                                            {#if $selected.size === 0 || $selected.size === 1}
                                                <ContextMenu.Item onclick={() => archiveIndexItem(item)}>
                                                    <ArchiveIcon />
                                                    Archive
                                                </ContextMenu.Item>
                                            {:else}
                                                <!-- Archive Multiple Index Items -->
                                                <ContextMenu.Item onclick={() => archiveMultipleIndexItems()}>
                                                    <ArchiveIcon />
                                                    Archive ({$selected.size})
                                                </ContextMenu.Item>
                                            {/if}
                                        {/if}
                                    </ContextMenu.Content>
                                </ContextMenu.Root>
                            {/each}
                        </Grid.Root>
                    {/each}
                {/if}
            {/if}
        </Card.Content>
    </div>

    <!-- Bottom Bar -->
    <BottomBar>

        <!-- Categories -->
        <CategoriesButtonGroup
            module="index"
            categories={categories}
            selectedCategory={selectedCategory}
        />

        <!-- Pull Data -->
        {#if selectedCategory && ['youtube', 'tiktok', 'ehentai', 'ososedki', 'cosbooru', 'gelbooru'].includes(selectedCategory.uid)}
            <Button variant="secondary" onclick={pullData} disabled={scrapingUid === selectedCategory.uid}>
                {#if scrapingUid === selectedCategory.uid}
                    <Loader2Icon class="animate-spin" />
                {:else}
                    <ArrowDownToLineIcon />
                {/if}
            </Button>
        {/if}

        <!-- Archive All Category Items -->
        {#if selectedCategory && !scrapingUid && indexItems.length && ['youtube', 'tiktok', 'ehentai', 'ososedki', 'cosbooru', 'gelbooru'].includes(selectedCategory.uid)}
            <Button variant="secondary" onclick={archiveAllIndexItems} disabled={!!scrapingUid}>
                <ArchiveIcon />
            </Button>
        {/if}

        <!-- Edit Data URLs -->
        <Button variant="secondary" onclick={() => {
                        urls = [...(selectedCategory.data?.urls ?? [])];
                        editDataUrlsDialog.open();
                    }}
        >
            <LinkIcon />
        </Button>

        <!-- Edit Index Settings -->
        <Button variant="secondary" onclick={() => {
                        editIndexSettingsDialog.open(null, {
                            bannedKeywords: parseKeywords(indexSettings.bannedKeywords),
                            favoriteKeywords: parseKeywords(indexSettings.favoriteKeywords)
                        });
                    }}
        >
            <Settings2Icon />
        </Button>

        <!-- Items Count -->
        <ItemsCount count={indexItems.length} selected={$selected.size} />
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

<!-- Edit Index Settings Dialog -->
<Dialog.Root bind:open={editIndexSettingsDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Index Settings</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Favorite Keywords -->
            <Form.InputBlock>
                <Label for="favoriteKeywords">Favorite Keywords</Label>
                <Textarea
                    bind:value={editIndexSettingsDialog.state.favoriteKeywords}
                    id="favoriteKeywords"
                    name="favoriteKeywords"
                    placeholder="Favorite Keywords"
                    class="h-64"
                />
            </Form.InputBlock>

            <!-- Banned Keywords -->
            <Form.InputBlock>
                <Label for="bannedKeywords">Banned Keywords</Label>
                <Textarea
                    bind:value={editIndexSettingsDialog.state.bannedKeywords}
                    id="bannedKeywords"
                    name="bannedKeywords"
                    placeholder="Banned Keywords"
                    class="h-64"
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => updateIndexSettings()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Edit Data URLs Dialog -->
<Dialog.Root bind:open={editDataUrlsDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>
                {#if selectedCategory.uid === 'youtube'}YouTube Channels{/if}
                {#if selectedCategory.uid === 'twitch'}Twitch Channels{/if}
                {#if selectedCategory.uid === 'tiktok'}TikTok Accounts{/if}
                {#if selectedCategory.uid === 'instagram'}Instagram Accounts{/if}
                {#if selectedCategory.uid === 'ehentai'}E-Hentai Tags{/if}
                {#if selectedCategory.uid === 'ososedki'}Ososedki URLs{/if}
                {#if selectedCategory.uid === 'cosbooru'}Cosbooru Tags{/if}
                {#if selectedCategory.uid === 'gelbooru'}Gelbooru Tags{/if}
            </Dialog.Title>
        </Dialog.Header>

        <Dialog.Body class="overflow-y-auto h-full">

            <!-- New URL row -->
            <Form.InputBlock>
                <Form.InputBlock class="flex-row">
                    <Input
                        bind:value={newUrl}
                        placeholder="https://..."
                        class="flex-1"
                        onkeydown={(e) => e.key === 'Enter' && addUrl()}
                    />
                    <Button type="button" variant="secondary" size="icon" onclick={() => addUrl()}>
                        <PlusIcon />
                    </Button>
                </Form.InputBlock>
            </Form.InputBlock>

            <!-- URLs -->
            {#each urls as url, i (`url-${i}`)}
                <Form.InputBlock class="flex-row">
                    <Input
                        value={url}
                        placeholder="https://..."
                        oninput={(e) => {
                                urls[i] = e.currentTarget.value;
                            }}
                        class="flex-1"
                    />
                    <Button type="button" variant="destructive" size="icon" onclick={() => removeUrl(i)}>
                        <Trash2Icon />
                    </Button>
                </Form.InputBlock>
            {/each}
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => updateUrls()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
