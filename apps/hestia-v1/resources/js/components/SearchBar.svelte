<script lang="ts">
    import { onMount  } from 'svelte';
    import { slide } from 'svelte/transition';

    import SearchIcon from '@lucide/svelte/icons/search';

import type {Snippet} from 'svelte';

    import * as InputGroup from '@/ui/input-group/index.js';

    interface Props {
        left?: Snippet;
        right?: Snippet;
        title?: string;
        searchPlaceholder?: string;
        searchQuery?: string;
        isSearchVisible?: boolean;
    }

    let {
        left,
        right,
        title,
        searchPlaceholder = 'Search...',
        searchQuery = $bindable(''),
        isSearchVisible = $bindable(false),
    }: Props = $props();

    // Svelte 5 rune state (NOT .value)
    let isMobile = $state(false);

    onMount(() => {
        const media = window.matchMedia('(max-width: 768px)');
        isMobile = media.matches;

        const handler = (e: MediaQueryListEvent) => {
            isMobile = e.matches;
        };

        media.addEventListener('change', handler);
        return () => media.removeEventListener('change', handler);
    });

    // Derived override
    let effectiveSearchVisible = $derived(isMobile || isSearchVisible);

    // Focus input when visible
    $effect(() => {
        if (!effectiveSearchVisible) return;

        const id = setTimeout(() => {
            document.getElementById('search-input')?.focus();
        }, 300);

        return () => clearTimeout(id);
    });

    onMount(() => {
        function handleKeydown(e: KeyboardEvent) {
            if (isMobile) return;

            const isDialogOpen = document.querySelector('[data-slot="dialog-content"]');

            if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
                e.preventDefault();
                if (isDialogOpen) return;

                const input = document.getElementById('search-input') as HTMLInputElement | null;
                const active = document.activeElement;

                if (isSearchVisible && input && active === input) {
                    isSearchVisible = false;
                    searchQuery = '';
                    return;
                }

                if (isSearchVisible && input && active !== input) {
                    input.focus();
                    return;
                }

                isSearchVisible = true;
            }

            if (e.key === 'Escape') {
                if (isDialogOpen) return;
                isSearchVisible = false;
            }
        }

        window.addEventListener('keydown', handleKeydown);
        return () => window.removeEventListener('keydown', handleKeydown);
    });
</script>

{#if effectiveSearchVisible}
    <!--        <div class="pt-12 duration-300 transition-all"></div>-->
    <!--        <div transition:slide={{ axis: 'y', duration: 300 }} class="left-1/2 -translate-x-1/2 absolute top-0 z-10 h-20 lg:h-16 flex flex-col lg:flex-row items-center justify-center lg:gap-8 flex-shrink-0 bg-card/90 w-full">-->
    <!--            <div  class="w-full lg:w-128">-->
    <!--                <InputGroup.Root>-->
    <!--                    <InputGroup.Input-->
    <!--                            id="search-input"-->
    <!--                            type="search"-->
    <!--                            placeholder={searchPlaceholder}-->
    <!--                            bind:value={searchQuery}-->
    <!--                            onfocus={(e) => e.currentTarget.select()}-->
    <!--                    />-->
    <!--                    <InputGroup.Addon>-->
    <!--                        <SearchIcon />-->
    <!--                    </InputGroup.Addon>-->
    <!--                </InputGroup.Root>-->
    <!--            </div>-->
    <!--        </div>-->
{/if}

<!--    <div class="h-10 lg:h-auto flex flex-row  w-full lg:w-auto justify-start sm:justify-center lg:justify-end gap-4 overflow-x-auto no-scrollbar lg:overflow-x-visible flex-shrink-0 relative">-->
<!--        {#if effectiveSearchVisible}-->
<!--            <div transition:slide={{ axis: 'x', duration: 300 }} class="w-full lg:w-128">-->
<!--                <InputGroup.Root>-->
<!--                    <InputGroup.Input-->
<!--                            id="search-input"-->
<!--                            type="search"-->
<!--                            placeholder={searchPlaceholder}-->
<!--                            bind:value={searchQuery}-->
<!--                            onfocus={(e) => e.currentTarget.select()}-->
<!--                    />-->
<!--                    <InputGroup.Addon>-->
<!--                        <SearchIcon />-->
<!--                    </InputGroup.Addon>-->
<!--                </InputGroup.Root>-->
<!--            </div>-->

<!--            {#if isMobile && right}-->
<!--                {@render right()}-->
<!--            {/if}-->
<!--        {:else}-->
<!--            <div transition:slide={{ axis: 'x', duration: 300 }} class="flex items-center gap-4">-->
<!--                {#if right}-->
<!--                    {@render right()}-->
<!--                {/if}-->
<!--            </div>-->
<!--        {/if}-->
<!--    </div>-->
