<script lang="ts">
    import { usePage } from '@inertiajs/svelte';

    void [Preview, Sidebar];

    import type { Snippet } from 'svelte';

    import '../../css/app.css';
    import { Toaster } from 'svelte-sonner';
    import { toast } from 'svelte-sonner';
    import AppSidebar from '@/components/AppSidebar.svelte';
    import * as Preview from '@/components/ui/preview';
    import * as Sidebar from '@/components/ui/sidebar';
    import Command from '@/components/Command.svelte';
    import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
    import HouseIcon from '@lucide/svelte/icons/house';
    import MusicIcon from '@lucide/svelte/icons/music';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import UsersIcon from '@lucide/svelte/icons/users';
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
    import WrenchIcon from '@lucide/svelte/icons/wrench';
    import ImageIcon from '@lucide/svelte/icons/image';
    import VideoIcon from '@lucide/svelte/icons/video';
    import TagsIcon from '@lucide/svelte/icons/tags';
    import LockIcon from '@lucide/svelte/icons/lock';
    import CopyCheckIcon from '@lucide/svelte/icons/copy-check';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import SettingsIcon from '@lucide/svelte/icons/settings';
    import { Button } from '@/components/ui/button';
    import FlameIcon from '@lucide/svelte/icons/flame';
    import { Separator } from '@/components/ui/separator';
    import { Link } from '@inertiajs/svelte';

    let {
        children
    }: {
        children?: Snippet;
    } = $props();

    const page = usePage();
</script>

<Sidebar.Provider class="h-screen overflow-hidden">
    <Sidebar.Inset class="overflow-hidden">
        {@render children?.()}
    </Sidebar.Inset>
</Sidebar.Provider>

<Toaster
    theme="dark"
    position="top-right"
    expand
    visibleToasts={3}
    richColors
    duration={3000}
    toastOptions={{ class: '!w-108 right-0', descriptionClass: '!w-108' }}
/>

<Preview.Root />

<Command items={page.props.navItems} />
