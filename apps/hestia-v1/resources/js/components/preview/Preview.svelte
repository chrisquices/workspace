<script lang="ts">
    import { fade } from 'svelte/transition';

    import { isAudio, isImage, isPdf, isTxt, isVideo } from '@/lib/utils/mime';

    import PreviewAudio from './PreviewAudio.svelte';
    import PreviewImage from './PreviewImage.svelte';
    import PreviewPdf from './PreviewPdf.svelte';
    import { closePreview, nextPreview, preview, prevPreview } from './previewStore';
    import PreviewTxt from './PreviewTxt.svelte';
    import PreviewVideo from './PreviewVideo.svelte';
    import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';

    // Derived current UID
    let currentUid = $derived($preview ? $preview.uids[$preview.index] : null);

    // Create URL from UID
    let currentUrl = $derived(currentUid ? `/files/${currentUid}/stream` : null);

    // File metadata (name, mimeType)
    let file = $state<{ name: string; mimeType: string | null } | null>(null);

    // When UID changes → fetch metadata
    $effect(async () => {
        if (!currentUid) {
            file = null;
            return;
        }
        const res = await fetch(`/files/${currentUid}/info`);
        file = await res.json();
    });

    // Derived navigation helpers
    let hasPrev = $derived($preview && $preview.index > 0);

    let hasNext = $derived($preview && $preview.index < $preview.uids.length - 1);

    let overlay = $state<HTMLDivElement | null>(null);

    $effect(() => {
        if (overlay) overlay.focus();
    });

    function onKey(e: KeyboardEvent) {
        if (['Escape'].includes(e.key)) {
            closePreview(e);
            return;
        }
        if (e.key === 'ArrowLeft' && hasPrev) {
            e.preventDefault();
            prevPreview();
            return;
        }
        if (e.key === 'ArrowRight' && hasNext) {
            e.preventDefault();
            nextPreview();
            return;
        }
    }

    $effect(() => {
        if (!$preview) return;
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });
</script>

{#if currentUrl && file}
    <div
        class="fixed inset-0 bg-card/10 backdrop-blur-lg flex flex-col items-center justify-center !z-50 select-none focus:outline-none focus-visible:outline-none"
        role="dialog"
        aria-modal="true"
        aria-label="File Preview Overlay"
        tabindex="-1"
        bind:this={overlay}
        in:fade={{ duration: 100 }}
        out:fade={{ duration: 100 }}
        onclick={closePreview}
    >
        <!-- Prev Button -->
        {#if hasPrev}
            <button
                class="absolute left-4 top-1/2 -translate-y-1/2 p-2 !z-66 cursor-pointer rounded-full bg-card/60 hover:bg-card/90 text-foreground transition-colors"
                onclick={(e) => { e.stopPropagation(); prevPreview(); }}
                aria-label="Previous file"
            >
                <ChevronLeftIcon size={28} />
            </button>
        {/if}

        <!-- Next Button -->
        {#if hasNext}
            <button
                class="absolute right-4 top-1/2 -translate-y-1/2 p-2 !z-66 cursor-pointer rounded-full bg-card/60 hover:bg-card/90 text-foreground transition-colors"
                onclick={(e) => { e.stopPropagation(); nextPreview(); }}
                aria-label="Next file"
            >
                <ChevronRightIcon size={28} />
            </button>
        {/if}


        <!-- Preview Content -->
        {#if file && isImage(file.mimeType)}
            <PreviewImage src={currentUrl} {file} />
        {/if}

        {#if file && isAudio(file.mimeType)}
            <PreviewAudio src={currentUrl} {file} />
        {/if}

        {#if file && isVideo(file.mimeType)}
            <PreviewVideo src={currentUrl} {file} />
        {/if}

        {#if file && isPdf(file.mimeType)}
            <PreviewPdf src={currentUrl} {file} />
        {/if}

        {#if file && isTxt(file.mimeType)}{/if}

        {#if file && !isImage(file.mimeType) && !isAudio(file?.mimeType) && !isVideo(file?.mimeType) && !isPdf(file?.mimeType) && !isTxt(file?.mimeType)}
            <div class="opacity-80 p-4">Cannot preview this file type.</div>
        {/if}
    </div>
{/if}
