<script lang="ts">
    import { usePage, Link } from '@inertiajs/svelte';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
    import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import MusicIcon from '@lucide/svelte/icons/music';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import UsersIcon from '@lucide/svelte/icons/users';
    import type { Component } from 'svelte';
    import * as DropdownMenu from '@/components/ui/dropdown-menu';
    import { Button } from '@/components/ui/button';
    import { SidebarMenu } from '@/components/ui/sidebar/index.ts';
    import * as Sidebar from '@/components/ui/sidebar';
    import ChevronDown from '@lucide/svelte/icons/chevron-down';
    import { Separator } from '@/components/ui/separator';

    const page = usePage();

    const pages: { uid: string; name: string; url: string; icon: Component }[] = [
        { uid: 'drive', name: 'Drive', url: '/drive', icon: HardDriveIcon },
        { uid: 'music', name: 'Music', url: '/music', icon: MusicIcon },
        { uid: 'notes', name: 'Notes', url: '/notes', icon: NotebookIcon },
        { uid: 'keys', name: 'Keys', url: '/keys', icon: KeyRoundIcon },
        { uid: 'bookmarks', name: 'Bookmarks', url: '/bookmarks', icon: BookmarkIcon },
        { uid: 'contacts', name: 'Contacts', url: '/contacts', icon: UsersIcon },
        { uid: 'index', name: 'Index', url: '/index', icon: Grid3x3Icon },
    ];

    let current = $derived(pages.find(p => p.uid === page.props.activeNavItem) ?? pages[0]);
</script>

<DropdownMenu.Root>
    <DropdownMenu.Trigger>
        <Sidebar.MenuButton
            variant="secondary"
            tooltipContent={current.name}
        >
            <current.icon />
            <span>{current.name}</span>
            <ChevronDown
                class="ms-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90"
            />
        </Sidebar.MenuButton>
    </DropdownMenu.Trigger>
    <DropdownMenu.Content>
        {#each pages as item (item.uid)}
            <DropdownMenu.Item>
                <Link href={item.url} prefetch cache-for="10s" class="flex items-center gap-2">
                    <item.icon class="size-4" />
                    {item.name}
                </Link>
            </DropdownMenu.Item>
        {/each}
    </DropdownMenu.Content>
</DropdownMenu.Root>

<Separator class="my-1" />
