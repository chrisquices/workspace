<script lang="ts">
    void [ArchiveIcon, ArrowDownToLineIcon, ListIcon, PlusIcon, Settings2Icon, Trash2Icon, ContextMenu, Dialog, Form, View];

    import { router } from '@inertiajs/svelte';
    import ArchiveIcon from '@lucide/svelte/icons/archive';
    import ArrowDownToLineIcon from '@lucide/svelte/icons/arrow-down-to-line';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
    import ListIcon from '@lucide/svelte/icons/list';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Settings2Icon from '@lucide/svelte/icons/settings-2';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import { onDestroy, onMount } from 'svelte';
    import { SvelteMap } from 'svelte/reactivity';
    import { toast } from 'svelte-sonner';

    import IndexController from '@/actions/App/Http/Controllers/IndexController';
    import PreferenceController from '@/actions/App/Http/Controllers/PreferenceController';
    import Content from '@/components/Content.svelte';
    import Empty from '@/components/Empty.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import Sidebar from '@/components/Sidebar.svelte';
    import SidebarItemAlt from '@/components/SidebarItemAlt.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import { Textarea } from '@/components/ui/textarea';
    import * as View from '@/components/ui/view';
    import AppLayout from '@/layouts/AppLayout.svelte';
    import { createEcho } from '@/lib/echo';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { resetSelection } from '@/lib/stores/selection';
    import type { IndexSection, IndexSectionItem, TwitchChannel } from '@/lib/types';
    import type { SidebarItem } from '@/lib/types/files';
    import { csrfToken } from '@/lib/utils';
    import { createDialog } from '@/lib/utils/dialog.svelte';

    // Props
    interface Props {
        sidebarItems: SidebarItem[];
        selectedIndexSection: IndexSection | null;
        indexSectionItems: IndexSectionItem[];
        indexPreferences: {
            indexBannedKeywords: string;
            indexFavoriteKeywords: string;
        };
        isIndexPullingData: string | null;
        isDemo: boolean;
    }

    let {
        sidebarItems,
        selectedIndexSection,
        indexSectionItems,
        indexPreferences,
        isIndexPullingData,
        isDemo
    }: Props = $props();

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let editIndexPreferencesDialog = createDialog({ indexBannedKeywords: '', indexFavoriteKeywords: '' });

    $effect(() => {
        editIndexPreferencesDialog.state.indexBannedKeywords = parseKeywords(indexPreferences.indexBannedKeywords);
        editIndexPreferencesDialog.state.indexFavoriteKeywords = parseKeywords(indexPreferences.indexFavoriteKeywords);
    });

    // endregion

    // region --- Pull Twitch Data -------------------------------------------------------------------------------------
    let twitchChannels = $state<TwitchChannel[]>([]);

    async function loadTwitchChannels() {
        if (!selectedIndexSection) return;
        scrapingUid = selectedIndexSection.uid;
        twitchChannels = [];

        try {
            const usernames: string[] = [];
            const urlMap = new SvelteMap<string, string>();

            for (const channel of selectedIndexSection.urls) {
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
                                url: urlMap.get(channelData.login.toLowerCase()) || '',
                                name: channelData.displayName,
                                isLive: channelData.stream !== null,
                                streamTitle: channelData.stream?.title || null,
                                thumbUrl: channelData.stream
                                    ? `https://static-cdn.jtvnw.net/previews-ttv/live_user_${channelData.login}-440x248.jpg`
                                    : null,
                                profilePicture: channelData.logo
                            }))
                            .sort((a, b) => (a.isLive === b.isLive ? 0 : a.isLive ? -1 : 1));
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load channels:', error);
        }

        scrapingUid = null;
    }

    $effect(() => {
        if (selectedIndexSection?.uid === 'twitch') {
            loadTwitchChannels();
        }
    });

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function groupByChannel(items: IndexSectionItem[]) {
        return Object.entries(
            items.reduce<Record<string, IndexSectionItem[]>>((acc, item) => {
                const channel = item.metadata.channelName ?? 'Unknown';
                (acc[channel] ??= []).push(item);
                return acc;
            }, {})
        ).map(([label, items]) => ({ label, items }));
    }

    const youtubeSections = $derived(groupByChannel(indexSectionItems));
    const tiktokSections = $derived(groupByChannel(indexSectionItems));
    const instagramSections = $derived(groupByChannel(indexSectionItems));

    const twitchSections = $derived([
        { label: 'Live', items: twitchChannels.filter((c) => c.isLive) },
        { label: 'Offline', items: twitchChannels.filter((c) => !c.isLive) }
    ]);

    const cosplaySections = $derived([{ label: 'Cosplayers', items: indexSectionItems }]);
    const booruSections = $derived([{ label: 'Posts', items: indexSectionItems }]);

    $effect(() => {
        return setupKeyboardNavigation({
            onSave: async () => {
                await saveUrls();
                updateIndexPreferences();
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

    // region --- Index Section URLs -----------------------------------------------------------------------------------
    let urls = $state<string[]>([]);
    let newUrl = $state('');

    async function removeUrl(index: number) {
        urls = urls.filter((_, i) => i !== index);
        await saveUrls();
    }

    async function addUrl() {
        if (!newUrl.trim()) return;
        urls = [...urls, newUrl.trim()];
        newUrl = '';
        await saveUrls();
    }

    async function saveUrls() {
        const formData = new FormData();
        formData.append('indexSectionUid', selectedIndexSection?.uid ?? '');
        formData.append('urls', urls.filter((u) => u.trim()).join(','));

        const response = await fetch(IndexController.updateIndexSection().url, {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': csrfToken()
            },
            body: formData
        });

        if (!response.ok) toast.error('Failed to save URLs');
    }

    // endregion

    // region --- Update Index Preferences -----------------------------------------------------------------------------
    function updateIndexPreferences() {
        const favorite = parseKeywords(editIndexPreferencesDialog.state.indexFavoriteKeywords)
            .split(/[\n,]/)
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0);

        const banned = parseKeywords(editIndexPreferencesDialog.state.indexBannedKeywords)
            .split(/[\n,]/)
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0);

        router.post(
            PreferenceController.update().url,
            {
                key: 'index_banned_keywords',
                value: banned
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                },
                onSuccess: () => {
                },
                onError: () => toast.error('Failed to save preferences'),
                onFinish: () => {
                }
            }
        );

        router.post(
            PreferenceController.update().url,
            {
                key: 'index_favorite_keywords',
                value: favorite
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                },
                onSuccess: () => {
                },
                onError: () => toast.error('Failed to save preferences'),
                onFinish: () => {
                }
            }
        );

        toast.success('Preferences saved');

        editIndexPreferencesDialog.close();
    }

    function parseKeywords(value: string | string[]): string {
        if (Array.isArray(value)) return value.join(', ');
        try {
            return JSON.parse(value ?? '[]').join(', ');
        } catch {
            return value ?? '';
        }
    }

    // endregion

    // region --- Pull Data --------------------------------------------------------------------------------------------
    let echoInstance = $state<ReturnType<typeof createEcho> | null>(null);
    let scrapingUid = $state<string | null>(isIndexPullingData);

    onMount(() => {
        echoInstance = createEcho();
        const channel = echoInstance.channel('index-scrape');

        channel.listen('IndexScrapeStatusUpdated', (e: { status: string }) => {
            scrapingUid = e.status === 'idle' ? null : e.status;
        });

        channel.listen('IndexSectionItemCreated', () => {
            router.reload({ only: ['indexSectionItems'] });
        });
    });

    onDestroy(() => {
        echoInstance?.leaveChannel('index-scrape');
        echoInstance?.disconnect();
    });

    async function pullData() {
        if (!selectedIndexSection) return;
        if (scrapingUid) return;

        scrapingUid = selectedIndexSection.uid;

        router.post(
            IndexController.pullData(),
            {
                indexSectionUid: selectedIndexSection.uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                },
                onSuccess: () => {
                },
                onError: () => {
                    toast.error('Failed to start data pulling');
                    scrapingUid = null;
                },
                onFinish: () => {
                }
            }
        );
    }

    // endregion

    // region --- Archive Index Section Item ---------------------------------------------------------------------------
    function archiveIndexSectionItem(indexSectionItemUid: string) {
        router.post(
            IndexController.archiveIndexSectionItem().url,
            {
                indexSectionItemUid: indexSectionItemUid
            },
            {
                onStart: () => {
                },
                onSuccess: () => {
                    toast.success('Item archived');
                },
                onError: () => {
                    toast.error('Failed to archive item');
                },
                onFinish: () => {
                }
            }
        );
    }

    // endregion

    // region --- Archive All Index Section Items ----------------------------------------------------------------------
    function archiveAllIndexSectionItems() {
        router.post(
            IndexController.archiveAllIndexSectionItems().url,
            {
                indexSectionUid: selectedIndexSection?.uid
            },
            {
                onStart: () => {
                },
                onSuccess: () => {
                    toast.success('All items archived');
                },
                onError: () => {
                    toast.error('Failed to archive all items');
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
    <ItemsCount count={indexSectionItems.length} />

    <!-- Sidebar -->
    <Sidebar
        title="Index"
        module="index"
        direction="left"
        items={sidebarItems}
        selectedUid={selectedIndexSection?.uid}
    >
        {#each sidebarItems as sidebarItem (sidebarItem.uid)}
            <SidebarItemAlt
                item={sidebarItem}
                selectedUid={selectedIndexSection?.uid}
                isSelected={sidebarItem.uid === selectedIndexSection?.uid}
            />
        {/each}
    </Sidebar>

    <!-- Content -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">
            <Content class="overflow-y-auto flex-grow min-h-0 px-6">
                {#if scrapingUid === selectedIndexSection?.uid}
                    <div class="absolute inset-0 z-50 flex items-center justify-center bg-card/50 backdrop-blur-sm">
                        <div class="flex flex-col items-center gap-3">
                            <Loader2Icon size={32} class="animate-spin" />
                            <p>Pulling data...</p>
                        </div>
                    </div>
                {/if}

                <!-- Index Section Items -->
                {#if !selectedIndexSection}

                    {#if isDemo}
                        <div class="flex flex-col gap-4 h-full items-center justify-center">
                            <p class="text-center">
                                For Demo purposes, only <b class="text-accent">3 basic indices</b> are available (YouTube, Twitch, TikTok).
                            </p>
                            <p class="text-center">
                                Other sources are disabled due to scraping restrictions, rate limits, and IP ban risks.
                            </p>
                        </div>
                    {:else}
                        <Empty icon={FolderIcon} title="No Index Selected"
                               description="Select an index from the sidebar" />
                    {/if}

                {:else}
                    {#if selectedIndexSection.uid === 'youtube'}
                        {#each youtubeSections as section (section.label)}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} />
                            {/if}

                            <View.Container mode="grid-media" itemSize="xl">
                                {#each section.items as item (item.uid)}
                                    <View.Item
                                        mode="grid-media"
                                        uid={item.uid}
                                        name={item.title}
                                        thumbUrl={item.thumbUrl}
                                        aspectRatio="aspect-video"
                                        onclick={() => window.open(item.url, '_blank')}
                                    />
                                {/each}
                            </View.Container>
                        {/each}
                    {/if}

                    {#if selectedIndexSection.uid === 'twitch'}
                        {#each twitchSections as section (section.label)}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} />
                            {/if}

                            <View.Container mode="grid-media" itemSize="xl">
                                {#each section.items as item (item.url)}
                                    <View.Item
                                        mode="grid-media"
                                        uid={item.url}
                                        name={item.name}
                                        thumbUrl={item.thumbUrl || item.profilePicture}
                                        aspectRatio="aspect-video"
                                        onclick={() => window.open(item.url, '_blank')}
                                        isDimmed={!item.isLive}
                                    />
                                {/each}
                            </View.Container>
                        {/each}
                    {/if}

                    {#if selectedIndexSection.uid === 'tiktok'}
                        {#each tiktokSections as section (section.label)}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} />
                            {/if}

                            <View.Container mode="grid-media" itemSize="md">
                                {#each section.items as item (item.uid)}
                                    <View.Item
                                        mode="grid-media"
                                        uid={item.uid}
                                        name={item.title}
                                        thumbUrl={item.thumbUrl}
                                        aspectRatio="aspect-[3/4]"
                                        isVideo={true}
                                        onclick={() => window.open(item.url, '_blank')}
                                    />
                                {/each}
                            </View.Container>
                        {/each}
                    {/if}

                    {#if selectedIndexSection.uid === 'instagram'}
                        {#each instagramSections as section (section.label)}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} />
                            {/if}

                            <View.Container mode="grid-media" itemSize="md">
                                {#each section.items as item (item.uid)}
                                    <View.Item
                                        mode="grid-media"
                                        uid={item.uid}
                                        name={item.title}
                                        thumbUrl={item.thumbUrl}
                                        aspectRatio="aspect-square"
                                        onclick={() => window.open(`https://www.instagram.com/${item.metadata.channelName}/`, '_blank')}
                                    />
                                {/each}
                            </View.Container>
                        {/each}
                    {/if}

                    {#if selectedIndexSection.uid === 'cosplay'}
                        {#each cosplaySections as section (section.label)}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} />
                            {/if}

                            <View.Container mode="grid-media" itemSize="md">
                                {#each section.items as item (item.uid)}
                                    <View.Item
                                        mode="grid-media"
                                        uid={item.uid}
                                        name={item.title}
                                        thumbUrl={item.thumbUrl}
                                        aspectRatio="aspect-[3/4]"
                                        onclick={() => window.open(item.url, '_blank')}
                                    />
                                {/each}
                            </View.Container>
                        {/each}
                    {/if}

                    {#if selectedIndexSection.uid === 'booru'}
                        {#each booruSections as section (section.label)}
                            {#if section.items.length > 0}
                                <View.Divider title={section.label} count={section.items.length} />
                            {/if}

                            <View.Container mode="grid-media" itemSize="md">
                                {#each section.items as item (item.uid)}
                                    <View.Item
                                        mode="grid-media"
                                        uid={item.uid}
                                        name={item.title}
                                        thumbUrl={item.thumbUrl}
                                        aspectRatio="aspect-square"
                                        onDelete={() => archiveIndexSectionItem(item.uid)}
                                        onclick={() => window.open(item.url, '_blank')}
                                    />
                                {/each}
                            </View.Container>
                        {/each}
                    {/if}

                    {#if selectedIndexSection.uid === 'twitch' ? twitchChannels.length === 0 && scrapingUid !== selectedIndexSection.uid : indexSectionItems.length === 0}
                        <Empty icon={Grid3x3Icon} title="No Data Yet" description="Come back later" />
                    {/if}
                {/if}
            </Content>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- Index Section -->
                <ContextMenu.Item disabled>
                    <ListIcon size={16} />
                    {selectedIndexSection?.name}
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- Pull Data -->
                {#if selectedIndexSection && ['youtube', 'tiktok', 'cosplay', 'booru', 'instagram'].includes(selectedIndexSection.uid)}
                    <ContextMenu.Item onclick={pullData} disabled={scrapingUid === selectedIndexSection?.uid}>
                        {#if scrapingUid === selectedIndexSection?.uid}
                            <Loader2Icon size={16} class="animate-spin" />
                            Pulling Data...
                        {:else}
                            <ArrowDownToLineIcon size={16} />
                            Pull Data
                        {/if}
                    </ContextMenu.Item>
                {/if}

                <!-- Archive All Index Section Items -->
                {#if selectedIndexSection && !scrapingUid && indexSectionItems.length && ['youtube', 'tiktok', 'cosplay', 'booru'].includes(selectedIndexSection.uid)}
                    <ContextMenu.Item onclick={archiveAllIndexSectionItems} disabled={!!scrapingUid}>
                        <ArchiveIcon size={16} />
                        Archive All
                    </ContextMenu.Item>
                {/if}

                <!-- Edit Index Preferences -->
                <ContextMenu.Item onclick={() => {
                        urls = [...(selectedIndexSection?.urls ?? [])];
                        editIndexPreferencesDialog.open(null, {
                            indexBannedKeywords: parseKeywords(indexPreferences.indexBannedKeywords),
                            indexFavoriteKeywords: parseKeywords(indexPreferences.indexFavoriteKeywords)
                        });
                    }}>
                    <Settings2Icon size={16} />
                    Preferences
                </ContextMenu.Item>
            </ContextMenu.Group>
        </ContextMenu.Content>
    </ContextMenu.Root>

    <!-- Edit Index Preferences Dialog -->
    <Dialog.Root bind:open={editIndexPreferencesDialog.isOpen}>
        <Dialog.Content class="sm:max-w-6xl">
            <Dialog.Header>
                <Dialog.Title>Index Preferences ({selectedIndexSection?.name ?? ''})</Dialog.Title>
            </Dialog.Header>

            <Form.Container class="grid grid-cols-2">
                <Form.Container class="[&>*]:flex-1">

                    <!-- Favorite Keywords -->
                    <Form.InputBlock>
                        <Label for="indexFavoriteKeywords">Favorite Keywords</Label>
                        <Textarea
                            bind:value={editIndexPreferencesDialog.state.indexFavoriteKeywords}
                            id="indexFavoriteKeywords"
                            name="indexFavoriteKeywords"
                            placeholder="Favorite Keywords"
                            class="flex-1 !field-sizing-normal"
                        />
                    </Form.InputBlock>

                    <!-- Banned Keywords -->
                    <Form.InputBlock>
                        <Label for="indexBannedKeywords">Banned Keywords</Label>
                        <Textarea
                            bind:value={editIndexPreferencesDialog.state.indexBannedKeywords}
                            id="indexBannedKeywords"
                            name="indexBannedKeywords"
                            placeholder="Banned Keywords"
                            class="flex-1 !field-sizing-normal"
                        />
                    </Form.InputBlock>
                </Form.Container>

                <Form.Container class="overflow-y-auto h-full">

                    <!-- Existing URLs -->
                    {#if selectedIndexSection && ['tiktok', 'twitch', 'youtube', 'instagram', 'booru'].includes(selectedIndexSection.uid)}

                        <!-- New URL row -->
                        <Form.InputBlock>
                            <Label for="notes">
                                {#if selectedIndexSection.uid === 'youtube'}Channels{/if}
                                {#if selectedIndexSection.uid === 'twitch'}Twitch Channels{/if}
                                {#if selectedIndexSection.uid === 'tiktok'}Accounts{/if}
                                {#if selectedIndexSection.uid === 'instagram'}Accounts{/if}
                                {#if selectedIndexSection.uid === 'cosplay'}Cosplayers{/if}
                                {#if selectedIndexSection.uid === 'booru'}Tags{/if}
                            </Label>

                            <Form.InputBlock class="flex-row">
                                <Input
                                    bind:value={newUrl}
                                    placeholder="https://..."
                                    class="flex-1"
                                    onkeydown={(e) => {
                                        if (e.key === 'Enter') addUrl();
                                    }}
                                />
                                <Button type="button" variant="secondary" size="icon" onclick={() => addUrl()}>
                                    <PlusIcon size={16} />
                                </Button>
                            </Form.InputBlock>
                        </Form.InputBlock>

                        <!-- URLs -->
                        {#each urls as url, i (url)}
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
                                    <Trash2Icon size={16} />
                                </Button>
                            </Form.InputBlock>
                        {/each}
                    {/if}
                </Form.Container>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => editIndexPreferencesDialog.close()}>Cancel</Button>

                <!-- Save -->
                <Button onclick={() => updateIndexPreferences()}>Save</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>
