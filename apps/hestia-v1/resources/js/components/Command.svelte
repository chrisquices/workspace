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

    const props = $props<{
        items: { id: string; name: string; route: string }[];
    }>();

    let isOpen = $state(false);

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
    <Dialog.Content class="p-4" hideCloseButton>
    </Dialog.Content>
</Dialog.Root>
