<script lang="ts">
    // FIX: Use $props() rune for component inputs
    import { Button } from '@/components/ui/button';

    import { isImage, isVideo } from '@/lib/utils/mime';

    import Expand from '@lucide/svelte/icons/expand';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import ImageIcon from '@lucide/svelte/icons/image';
    import Pause from '@lucide/svelte/icons/pause';
    import Play from '@lucide/svelte/icons/play';
    import VideoIcon from '@lucide/svelte/icons/video';

    const { src, file } = $props<{ src: string; file: { name: string; mimeType: string | null } }>();

    // Use $state for dynamic variables
    let isMostlyHorizontal = $state(false);

    // Use $derived to compute the class reactively
    const whClass = $derived(isMostlyHorizontal ? 'w-full' : 'h-full');

    // The state of the image element for the onload function
    let imgElement: HTMLImageElement | null = null;

    function onImageLoad(e: Event) {
        const target = e.currentTarget as HTMLImageElement;

        // 1. Determine Aspect Ratio
        // We check the natural (actual) dimensions of the image.
        isMostlyHorizontal = target.naturalWidth >= target.naturalHeight;

        // 2. Fade In Logic
        target.classList.remove('opacity-0');
        target.classList.add('opacity-100');
    }

    function stop(e: MouseEvent) {
        e.stopPropagation();
    }
</script>

<div class="flex items-center justify-center" style="height: calc(100vh - 8rem);">
    <img
        bind:this={imgElement}
        {src}
        alt={`Preview of file: ${file.name || 'Image'}`}
        class="max-w-[calc(100vw-4rem)] max-h-full object-contain rounded-xl"
        draggable="false"
        onload={onImageLoad}
    />
</div>

<!-- Fixed filename position at bottom -->
<div class="fixed bottom-6 left-0 right-0 flex justify-center px-8">
    <p class="truncate max-w-full">{file.name}</p>
</div>
