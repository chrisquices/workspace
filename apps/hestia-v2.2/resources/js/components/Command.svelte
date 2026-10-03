<script lang="ts">
    import { router } from '@inertiajs/svelte';

    import * as Command from '@/components/ui/command/index.js';
    import * as Dialog from '@/components/ui/dialog/index.js';

    import ArrowDownToLineIcon from '@lucide/svelte/icons/arrow-down-to-line';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import ClapperBoardIcon from '@lucide/svelte/icons/clapperboard';
    import FilmIcon from '@lucide/svelte/icons/film';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import Grid3x3 from '@lucide/svelte/icons/grid-3x3';
    import HomeIcon from '@lucide/svelte/icons/home';
    import ImageIcon from '@lucide/svelte/icons/image';
    import ImagesIcon from '@lucide/svelte/icons/images';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import LockOpenIcon from '@lucide/svelte/icons/lock-open';
    import MusicIcon from '@lucide/svelte/icons/music';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import ScrollTextIcon from '@lucide/svelte/icons/scroll-text';
    import SettingsIcon from '@lucide/svelte/icons/settings';
    import TvIcon from '@lucide/svelte/icons/tv';
    import UsersIcon from '@lucide/svelte/icons/users';
    import WrenchIcon from '@lucide/svelte/icons/wrench';
    import type { Category } from '$lib/types/categories';
    import type { Component } from 'svelte';
    import HouseIcon from '@lucide/svelte/icons/house';
    import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
    import FileTextIcon from '@lucide/svelte/icons/file-text';
    import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
    import CodeIcon from '@lucide/svelte/icons/code';
    import CableIcon from '@lucide/svelte/icons/cable';
    import MailIcon from '@lucide/svelte/icons/mail';
    import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
    import CpuIcon from '@lucide/svelte/icons/cpu';
    import LandmarkIcon from '@lucide/svelte/icons/landmark';
    import ChartPieIcon from '@lucide/svelte/icons/chart-pie';
    import CoinsIcon from '@lucide/svelte/icons/coins';
    import EyeIcon from '@lucide/svelte/icons/eye';
    import WalletIcon from '@lucide/svelte/icons/wallet';
    import ScaleIcon from '@lucide/svelte/icons/scale';
    import RepeatIcon from '@lucide/svelte/icons/repeat';
    import VideoIcon from '@lucide/svelte/icons/video';
    import TagsIcon from '@lucide/svelte/icons/tags';
    import LockIcon from '@lucide/svelte/icons/lock';
    import CopyCheckIcon from '@lucide/svelte/icons/copy-check';
    import DownloadIcon from '@lucide/svelte/icons/download';

    const props = $props<{
        items: Category[];
    }>();

    let isOpen = $state(false);

    const iconMap: Record<string, Component> = {
        House: HouseIcon,
        HardDrive: HardDriveIcon,
        Music: MusicIcon,
        Notebook: NotebookIcon,
        Bookmark: BookmarkIcon,
        KeyRound: KeyRoundIcon,
        Users: UsersIcon,
        FileText: FileTextIcon,
        Grid3x3: Grid3x3Icon,
        Code: CodeIcon,
        Cable: CableIcon,
        Mail: MailIcon,
        CalendarClock: CalendarClockIcon,
        Cpu: CpuIcon,
        Landmark: LandmarkIcon,
        ChartPie: ChartPieIcon,
        Coins: CoinsIcon,
        Eye: EyeIcon,
        Wallet: WalletIcon,
        Scale: ScaleIcon,
        Repeat: RepeatIcon,
        Wrench: WrenchIcon,
        Image: ImageIcon,
        Video: VideoIcon,
        Tags: TagsIcon,
        Lock: LockIcon,
        CopyCheck: CopyCheckIcon,
        Download: DownloadIcon,
        Settings: SettingsIcon
    };

    function handleKeydown(e: KeyboardEvent) {
        const isDialogOpen = document.querySelector('[data-slot="dialog-content"]');

        if (e.key === '/' && !isDialogOpen) {
            e.preventDefault();
            isOpen = !isOpen;
        }
    }

    function navigate(path: string) {
        router.visit(path);
        isOpen = false;
    }
</script>

<svelte:window on:keydown={handleKeydown} />

<Dialog.Root bind:open={isOpen}>
    <Dialog.Content class="sm:max-w-lg p-4" showCloseButton={false}>
        <Command.Root>
            <Command.Input placeholder="Navigate or search..." autofocus />
            <Command.List>
                <Command.Empty>No results found.</Command.Empty>
                <Command.Group>
                    {#each props.items as item (item.uid)}
                        {#each item.items as subItem (subItem.uid)}
                            {@const Icon = subItem.icon ? iconMap[subItem.icon] : null}
                            <Command.Item value={subItem.uid} onSelect={() => navigate(subItem.url)}>
                                {#if Icon}
                                    <Icon />
                                {/if}
                                <span>{subItem.name}</span>
                            </Command.Item>
                            {/each}
                    {/each}
                </Command.Group>
            </Command.List>
        </Command.Root>
    </Dialog.Content>
</Dialog.Root>
