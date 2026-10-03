<script lang="ts">
    import { Link } from '@inertiajs/svelte';
    import { toast } from 'svelte-sonner';

    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import CopyIcon from '@lucide/svelte/icons/copy';
    import HomeIcon from '@lucide/svelte/icons/home';

    let { breadcrumbs = $bindable([]) }: { breadcrumbs: { uid: string | null; name: string }[] } = $props();

    function handleClick(name: string) {
        navigator.clipboard.writeText(name);
        toast.info('Copied to clipboard');
    }
</script>

<!--<div class="px-4 gap-2 flex items-center w-full transition-all duration-300 h-10 flex-shrink-0 bg-sidebar/70">-->
<!--    {#each breadcrumbs as crumb, index}-->
<!--        {#if index > 0}-->
<!--            <ChevronRightIcon size={16} class="text-text-muted" />-->
<!--        {/if}-->

<!--        <Link-->
<!--            href={crumb.uid}-->
<!--            class="flex items-center gap-2 hover:text-primary transition-colors {index === breadcrumbs.length - 1 ? '' : 'text-text-muted'}"-->
<!--        >-->
<!--            {#if index === 0}-->
<!--                <HomeIcon size={16} />-->
<!--            {/if}-->
<!--            {crumb.name}-->
<!--        </Link>-->

<!--        {#if index === breadcrumbs.length - 1 && index !== 0}-->
<!--            <div class="cursor-pointer text-text-muted hover:text-primary transition-colors ml-1" onclick={() => handleClick(crumb.name)}>-->
<!--                <CopyIcon size={14} />-->
<!--            </div>-->
<!--        {/if}-->
<!--    {/each}-->
<!--</div>-->
