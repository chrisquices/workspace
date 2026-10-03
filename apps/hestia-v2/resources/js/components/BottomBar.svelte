<script lang="ts">
    import type { Snippet } from 'svelte';
    import { usePage } from '@inertiajs/svelte';
    import { Button } from '@/components/ui/button';
    import { Separator } from '@/components/ui/separator';

    import HouseIcon from '@lucide/svelte/icons/house';
    import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
    import MusicIcon from '@lucide/svelte/icons/music';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import BookmarkIcon from '@lucide/svelte/icons/bookmark';
    import KeyRoundIcon from '@lucide/svelte/icons/key-round';
    import UsersIcon from '@lucide/svelte/icons/users';
    import Grid3x3Icon from '@lucide/svelte/icons/grid-3x3';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import SettingsIcon from '@lucide/svelte/icons/settings';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import { Link } from '@inertiajs/svelte';

    const page = usePage();

    let {
        children
    }: {
        children?: Snippet;
    } = $props();

    const activeNavItem = $derived(page.props.activeNavItem as string);
</script>

<div class="flex items-center w-full">
<!--    <div class="flex items-center max-w-80 w-full shrink-0 h-full">-->
<!--        <div class="flex items-center gap-2">-->
<!--            {#if activeNavItem === 'house'}-->
<!--                <HouseIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'drive'}-->
<!--                <HardDriveIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'music'}-->
<!--                <MusicIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'notebook'}-->
<!--                <NotebookIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'keyround'}-->
<!--                <KeyRoundIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'bookmark'}-->
<!--                <BookmarkIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'users'}-->
<!--                <UsersIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'grid'}-->
<!--                <Grid3x3Icon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'download'}-->
<!--                <DownloadIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            {#if activeNavItem === 'settings'}-->
<!--                <SettingsIcon class="size-5 shrink-0" />-->
<!--            {/if}-->
<!--            <span class="capitalize">{activeNavItem}</span>-->
<!--        </div>-->
<!--    </div>-->

    <div class="flex items-center w-full gap-2">
        {@render children?.()}
    </div>
</div>
