<script lang="ts">
    void [FlameIcon];

    import { usePage, Link } from '@inertiajs/svelte';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import CableIcon from '@lucide/svelte/icons/cable';
    import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
    import ChartPieIcon from '@lucide/svelte/icons/chart-pie';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import CodeIcon from '@lucide/svelte/icons/code';
    import CoinsIcon from '@lucide/svelte/icons/coins';
    import CopyCheckIcon from '@lucide/svelte/icons/copy-check';
    import CpuIcon from '@lucide/svelte/icons/cpu';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import EyeIcon from '@lucide/svelte/icons/eye';
    import FileTextIcon from '@lucide/svelte/icons/file-text';
    import FlameIcon from '@lucide/svelte/icons/flame';
    import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
    import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
    import HouseIcon from '@lucide/svelte/icons/house';
    import ImageIcon from '@lucide/svelte/icons/image';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import LandmarkIcon from '@lucide/svelte/icons/landmark';
    import LockIcon from '@lucide/svelte/icons/lock';
    import MailIcon from '@lucide/svelte/icons/mail';
    import MusicIcon from '@lucide/svelte/icons/music';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import RepeatIcon from '@lucide/svelte/icons/repeat';
    import ScaleIcon from '@lucide/svelte/icons/scale';
    import SettingsIcon from '@lucide/svelte/icons/settings';
    import TagsIcon from '@lucide/svelte/icons/tags';
    import UsersIcon from '@lucide/svelte/icons/users';
    import VideoIcon from '@lucide/svelte/icons/video';
    import WalletIcon from '@lucide/svelte/icons/wallet';
    import WrenchIcon from '@lucide/svelte/icons/wrench';
    import type { ComponentProps, Component } from 'svelte';
    import * as Collapsible from '@/components/ui/collapsible';
    import * as Sidebar from '@/components/ui/sidebar';
    import { getItem, setItem } from '@/lib/utils/localStorage';

    const STORAGE_KEY = 'sidebar:collapsible';

    interface NavItem {
        uid: string;
        name: string;
        url: string | null;
        icon: string;
        items: NavItem[] | null;
    }

    interface ResolvedNavItem extends Omit<NavItem, 'icon' | 'items'> {
        icon: Component | undefined;
        items: ResolvedNavItem[];
    }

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

    const page = usePage();

    function resolveNavItem(item: NavItem): ResolvedNavItem {
        return {
            ...item,
            icon: iconMap[item.icon],
            items: (item.items ?? []).map(resolveNavItem)
        };
    }

    const navItems = $derived(
        ((page.props.navItems as NavItem[]) ?? []).map(resolveNavItem)
    );

    const activeNavItem = $derived(page.props.activeNavItem ?? null);

    let openItems = $state<Record<string, boolean>>(getItem(STORAGE_KEY, {}));

    function isOpen(uid: string): boolean {
        return openItems[uid] ?? false;
    }

    function toggleOpen(uid: string, open: boolean): void {
        openItems = { ...openItems, [uid]: open };
        setItem(STORAGE_KEY, openItems);
    }

    let {
        ref = $bindable(null),
        collapsible = 'icon',
        ...restProps
    }: ComponentProps<typeof Sidebar.Root> = $props();
</script>

<Sidebar.Root bind:ref {collapsible} {...restProps}>

    <Sidebar.Header>
        <div class="flex px-2 gap-2">
            <div
                class="bg-secondary ring-foreground text-sidebar-primary-foreground flex aspect-square size-10 group-data-[state=collapsed]:size-8 items-center justify-center rounded-md">
                <FlameIcon class="size-6" />
            </div>
            <div class="items-start flex flex-col h-full pt-0.5">
                <span class="font-bold">Hestia</span>
                <span class="">Digital Hearth</span>
            </div>
        </div>
    </Sidebar.Header>

    <Sidebar.Content>

        <!-- Modules -->
        {#each navItems as item (item.uid)}
            <Sidebar.Group>
                {#if item.items && item.items.length > 0}
                    <Sidebar.GroupLabel>{item.name}</Sidebar.GroupLabel>

                    <!-- Nav Items -->
                    <Sidebar.Menu>
                        {#each item.items as subItem (subItem.uid)}
                            {#if subItem.items && subItem.items.length > 0}
                                <Collapsible.Root class="group/collapsible" open={isOpen(subItem.uid)}
                                                  onOpenChange={(open) => toggleOpen(subItem.uid, open)}>
                                    {#snippet child({ props })}
                                        <Sidebar.MenuItem {...props}>
                                            <Collapsible.Trigger>
                                                {#snippet child({ props })}
                                                    <Sidebar.MenuButton
                                                        {...props}
                                                        variant={activeNavItem === subItem.uid ? 'default' : 'ghost'}
                                                        tooltipContent={subItem.name}
                                                    >
                                                        {#if subItem.icon}
                                                            {@const Icon = subItem.icon}
                                                            {#if Icon}
                                                                <Icon />
                                                            {/if}
                                                        {/if}
                                                        <span>{subItem.name}</span>
                                                        <ChevronRightIcon
                                                            class="ms-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90"
                                                        />
                                                    </Sidebar.MenuButton>
                                                {/snippet}
                                            </Collapsible.Trigger>
                                            <Collapsible.Content>
                                                <Sidebar.MenuSub>
                                                    {#each subItem.items as childItem (childItem.uid)}
                                                        <Sidebar.MenuItem>
                                                            <Sidebar.MenuButton
                                                                variant={activeNavItem === childItem.uid ? 'default' : 'ghost'}>
                                                                {#snippet child({ props })}
                                                                    <Link href={childItem.url ?? '#'} {...props}>
                                                                        {#if subItem.icon}
                                                                            {@const Icon = subItem.icon}
                                                                            {#if Icon}
                                                                                <Icon />
                                                                            {/if}
                                                                        {/if}
                                                                        <span>{childItem.name}</span>
                                                                    </Link>
                                                                {/snippet}
                                                            </Sidebar.MenuButton>
                                                        </Sidebar.MenuItem>
                                                    {/each}
                                                </Sidebar.MenuSub>
                                            </Collapsible.Content>
                                        </Sidebar.MenuItem>
                                    {/snippet}
                                </Collapsible.Root>
                            {:else}
                                <Sidebar.MenuItem>
                                    <Sidebar.MenuButton
                                        variant={activeNavItem === subItem.uid ? 'default' : 'ghost'}
                                        tooltipContent={subItem.name}
                                    >
                                        {#snippet child({ props })}
                                            <Link href={subItem.url ?? '#'} {...props}>
                                                {#if subItem.icon}
                                                    {@const Icon = subItem.icon}
                                                    {#if Icon}
                                                        <Icon />
                                                    {/if}
                                                {/if}
                                                <span>{subItem.name}</span>
                                            </Link>
                                        {/snippet}
                                    </Sidebar.MenuButton>
                                </Sidebar.MenuItem>
                            {/if}
                        {/each}
                    </Sidebar.Menu>
                {:else}
                    <Sidebar.Menu>
                        <Sidebar.MenuItem>
                            <Sidebar.MenuButton tooltipContent={item.name}>
                                {#snippet child({ props })}
                                    <Link href={item.url ?? '#'} {...props}>
                                        {#if item.icon}
                                            {@const Icon = item.icon}
                                            {#if Icon}
                                                <Icon />
                                            {/if}
                                        {/if}
                                        <span>{item.name}</span>
                                    </Link>
                                {/snippet}
                            </Sidebar.MenuButton>
                        </Sidebar.MenuItem>
                    </Sidebar.Menu>
                {/if}
            </Sidebar.Group>
        {/each}
    </Sidebar.Content>

    <Sidebar.Rail />

</Sidebar.Root>
