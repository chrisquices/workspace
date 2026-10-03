<script lang="ts">
    void [ChevronLeftIcon, ChevronRightIcon, Preview];

    import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import { fade } from 'svelte/transition';
    import { Button } from '@/components/ui/button';
    import * as Preview from '@/components/ui/preview';
    import { preview } from './preview-state.svelte';

    let overlay = $state<HTMLDivElement | null>(null);

    $effect(() => {
        if (overlay) {
            overlay.focus();
        }
    });

    function onKeydown(e: KeyboardEvent): void {
        if (e.key === 'Escape') {
            preview.close();
        } else if (e.key === 'ArrowLeft' && preview.hasPreviousItem) {
            e.preventDefault();
            preview.previous();
        } else if (e.key === 'ArrowRight' && preview.hasNextItem) {
            e.preventDefault();
            preview.next();
        }
    }

    function onPreviousClick(e: MouseEvent): void {
        e.stopPropagation();
        preview.previous();
    }

    function onNextClick(e: MouseEvent): void {
        e.stopPropagation();
        preview.next();
    }

    function onContentClick(e: MouseEvent): void {
        e.stopPropagation();
    }
</script>

{#if preview.isOpen && preview.current}
    <div
        class="fixed inset-0 bg-ultra-card/10 backdrop-blur-lg flex flex-col items-center justify-center z-50! select-none focus:outline-none focus-visible:outline-none"
        role="presentation"
        aria-label="Preview Overlay"
        tabindex="-1"
        bind:this={overlay}
        in:fade={{ duration: 300 }}
        out:fade={{ duration: 300 }}
        onclick={preview.close.bind(preview)}
        onkeydown={onKeydown}
    >
        {#if preview.hasPreviousItem}
            <Button variant="secondary" size="icon-lg"
                    class="absolute left-6 top-1/2 -translate-y-1/2 rounded-full xl:size-16"
                    onclick={onPreviousClick}
            >
                <ChevronLeftIcon class="xl:size-6" />
            </Button>
        {/if}

        {#if preview.hasNextItem}
            <Button variant="secondary" size="icon-lg"
                    class="absolute left-6 top-1/2 -translate-y-1/2 rounded-full xl:size-16"
                    onclick={onNextClick}
            >
                <ChevronRightIcon class="xl:size-6" />
            </Button>
        {/if}

        <div onclick={onContentClick} role="presentation">
            {#if preview.current.type === 'image'}
                <Preview.Image
                    src={preview.current.src}
                    title={preview.current.title}
                />
            {/if}

            {#if preview.current.type === 'video'}
                <Preview.Video
                    src={preview.current.src}
                    title={preview.current.title}
                />
            {/if}

            {#if preview.current.type === 'audio'}
                <Preview.Audio
                    src={preview.current.src}
                    title={preview.current.title}
                    albumArtUrl={preview.current.albumArtUrl ?? ''}
                />
            {/if}
        </div>
    </div>
{/if}
