<script lang="ts">
    import '../../css/app.css';
    import { page } from '@inertiajs/svelte';
    import { onMount } from 'svelte';
    import { setContext } from 'svelte';
    import { Toaster } from 'svelte-sonner';
    import Preview from '@/components/preview/Preview.svelte';
    import { Button } from '@/components/ui/button';
    import * as Tooltip from '@/components/ui/tooltip';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import HomeIcon from '@lucide/svelte/icons/home';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import ImageIcon from '@lucide/svelte/icons/image';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import LogOutIcon from '@lucide/svelte/icons/log-out';
    import MusicIcon from '@lucide/svelte/icons/music';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import UsersIcon from '@lucide/svelte/icons/users';
    import Grid3x3 from '@lucide/svelte/icons/grid-3x3';
    import SettingsIcon from '@lucide/svelte/icons/settings';
    import SearchIcon from '@lucide/svelte/icons/search';
    import ScrollTextIcon from '@lucide/svelte/icons/scroll-text';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import * as InputGroup from '@/components/ui/input-group';
    import { searchStore } from '@/lib/stores/search';
    import * as Layout from '@/components/ui/layout';
    import bgImage from '/resources/img/bg.avif';
    import { router } from '@inertiajs/svelte';
    import { fly } from 'svelte/transition';

    let { children } = $props();

    const navMenuItems = [
        { id: 'home', name: 'Home', route: '/', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        { id: 'drive', name: 'Drive', route: '/drive', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        { id: 'music', name: 'Music', route: '/music', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        { id: 'notes', name: 'Notes', route: '/notes', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        { id: 'keys', name: 'Keys', route: '/keys', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        {
            id: 'bookmarks',
            name: 'Bookmarks',
            route: '/bookmarks',
            extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full'
        },
        { id: 'people', name: 'People', route: '/people', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        { id: 'index', name: 'Index', route: '/index', extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full' },
        {
            id: 'downloads',
            name: 'Downloads',
            route: '/downloads',
            extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full'
        },
        {
            id: 'settings',
            name: 'Settings',
            route: '/settings',
            extraClasses: 'max-w-full 2xl:max-w-10xl mx-auto w-full'
        }
    ];

    const activeMenuItem = $derived(
        navMenuItems.filter((item) => $page.url.startsWith(item.route)).sort((a, b) => b.route.length - a.route.length)[0] || {
            id: 'home',
            name: 'Home',
            route: '/'
        }
    );

    let hoveredItem = $state<string | null>(null);

    const search = $state({ query: '', isVisible: false });
    setContext('search', search);


    // region --- Search Keyboard Navigation ---------------------------------------------------------------------------
    onMount(() => {
        function handleKeydown(e: KeyboardEvent) {
            const isDialogOpen = document.querySelector('[data-slot="dialog-content"]');

            if (e.key === '/' && !isDialogOpen) {
                e.preventDefault();
                if (isDialogOpen) return;

                showMenuItems = !showMenuItems;
                return;
            }

            if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
                e.preventDefault();
                if (isDialogOpen) return;

                const input = document.getElementById('search-input') as HTMLInputElement | null;
                const active = document.activeElement;

                if ($searchStore.isVisible && input && active === input) {
                    searchStore.set({ query: '', isVisible: false });
                    return;
                }

                if ($searchStore.isVisible && input && active !== input) {
                    input.focus();
                    return;
                }

                searchStore.update((s) => ({ ...s, isVisible: true }));
                setTimeout(() => {
                    const input = document.getElementById('search-input') as HTMLInputElement | null;
                    input?.focus();
                }, 150);
            }

            if (e.key === 'Escape') {
                if (isDialogOpen) return;
                searchStore.update((s) => ({ ...s, isVisible: false }));
            }
        }

        window.addEventListener('keydown', handleKeydown);
        return () => window.removeEventListener('keydown', handleKeydown);
    });
    // endregion

    // region --- Logout Function ------------------------------------------------------------------------------------------
    function logout() {
        router.post('/logout');
    }

    // endregion
</script>

<Tooltip.Provider>
    <div class="flex h-screen relative z-10 w-full p-8 pb-16"
         style="background-image: url('{bgImage}'); background-size: cover; background-position: center;">

        <!-- Acrylic overlay behind everything -->
        <div class="absolute inset-0 backdrop-saturate-120"></div>

        <div
            class="z-10 absolute bottom-2 left-1/2 -translate-x-1/2 h-12 rounded-4xl shadow-2xl transition-all duration-300 w-full lg:w-auto px-4 bg-sidebar/70">
            <div
                class=" h-full flex items-center justify-center gap-2 flex-shrink-0">
                {#each navMenuItems as item (item.id)}
                    <Button
                        variant={activeMenuItem.id === item.id ? 'default' : 'ghost'}
                        size="icon-sm"
                        href={item.route}
                        onmouseenter={() => (hoveredItem = item.id)}
                        onmouseleave={() => (hoveredItem = null)}
                        class="rounded-full"
                    >
                        {@const icons = {
                            home: HomeIcon,
                            drive: FolderIcon,
                            music: MusicIcon,
                            notes: NotebookIcon,
                            keys: KeyRoundIcon,
                            bookmarks: BookmarkIcon,
                            people: UsersIcon,
                            index: Grid3x3,
                            downloads: DownloadIcon,
                            settings: SettingsIcon,
                        }}

                        {@const Icon = icons[item.id]}

                        <Icon />
                    </Button>
                {/each}

                <Button
                    variant="ghost"
                    size="icon-sm"
                    onmouseenter={() => (hoveredItem = 'logout')}
                    onmouseleave={() => (hoveredItem = null)}
                    class="rounded-full"
                    onclick={() => logout()}
                >
                    <LogOutIcon />
                </Button>
            </div>
        </div>

        <!-- Main container -->
        <main
            class="flex flex-col flex-grow min-h-0 h-full min-w-0 rounded-4xl z-10 bg-card/70 bottom-20">

            {#if activeMenuItem}
                <div class="flex items-center w-full gap-2 justify-center flex-shrink-0 px-6 h-12 border-b border-border overflow-hidden">
                    {#if $searchStore.isVisible}
                        <div class="flex items-center gap-4 flex-shrink-0 w-88"
                             transition:fly={{ y: -8, duration: 200 }}>
                            <InputGroup.Root size="sm" class="rounded-2xl">
                                <InputGroup.Input
                                    id="search-input"
                                    type="search"
                                    size="sm"
                                    placeholder={'Search in ' + activeMenuItem.name}
                                    bind:value={$searchStore.query}
                                    onfocus={(e) => e.currentTarget.select()}
                                />
                                <InputGroup.Addon>
                                    <SearchIcon class="text-text-muted opacity-50" />
                                </InputGroup.Addon>
                            </InputGroup.Root>
                        </div>
                    {:else}
    <span class="text-text tracking-widest"
          transition:fly={{ y: 8, duration: 200 }}>
        {activeMenuItem.name}
    </span>
                    {/if}
                </div>
            {/if}


            <div class="flex-grow min-h-0 flex">
                {@render children?.()}
            </div>
        </main>
    </div>
</Tooltip.Provider>

<Toaster
    theme="dark"
    position="top-right"
    expand
    visibleToasts={3}
    richColors
    duration={3000}
    toastOptions={{ class: '!w-100', descriptionClass: '!w-100' }}
/>

<Preview />
