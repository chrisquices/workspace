<script lang="ts">
    import { onMount } from 'svelte';

    // Loaded only on client
    let getDocument: any;
    let GlobalWorkerOptions: any;
    let pdfjsWorker: any;

    const { src, file } = $props<{ src: string; file: { name: string; mimeType: string | null } }>();

    let pageCount = $state(0);
    let isLoading = $state(true);
    let error: string | null = $state(null);
    let containerRef: HTMLDivElement | null = null;

    let isMostlyHorizontal = $state(false);
    const whClass = $derived(isMostlyHorizontal ? 'w-full h-[60vh] sm:w-full ' : 'w-full h-[60vh] sm:w-auto sm:h-full');

    let pdfDocument: any = null;
    let pdfjsReady = $state(false);

    onMount(async () => {
        const pdfjs = await import('pdfjs-dist');
        getDocument = pdfjs.getDocument;
        GlobalWorkerOptions = pdfjs.GlobalWorkerOptions;
        GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).href;
        pdfjsReady = true;
    });

    $effect(() => {
        if (!pdfjsReady) return;
        src; // track src as reactive dependency
        pageCount = 0;
        loadPdf();
    });

    async function loadPdf() {
        if (!containerRef) return;

        try {
            isLoading = true;
            error = null;

            const loadingTask = getDocument({ url: src });
            pdfDocument = await loadingTask.promise;

            pageCount = pdfDocument.numPages;

            const firstPage = await pdfDocument.getPage(1);
            const viewport = firstPage.getViewport({ scale: 1.0 });
            isMostlyHorizontal = viewport.width >= viewport.height;

            isLoading = false;
        } catch (err) {
            error = 'Failed to load PDF document.';
            isLoading = false;
        }
    }

    async function renderPage(canvas: HTMLCanvasElement, index: number) {
        if (!pdfDocument || !containerRef) return;

        try {
            const page = await pdfDocument.getPage(index);

            const outputScale = window.devicePixelRatio || 1;
            const containerRect = containerRef.getBoundingClientRect();

            const maxDimension = isMostlyHorizontal ? containerRect.width : containerRect.height;
            const primaryDimension = isMostlyHorizontal ? 'width' : 'height';

            const viewport = page.getViewport({ scale: 1.0 });
            const fitScale = maxDimension / viewport[primaryDimension];

            const renderScale = fitScale * outputScale;
            const renderViewport = page.getViewport({ scale: renderScale });

            canvas.width = renderViewport.width;
            canvas.height = renderViewport.height;

            canvas.style.width = renderViewport.width / outputScale + 'px';
            canvas.style.height = renderViewport.height / outputScale + 'px';

            const renderContext = {
                canvasContext: canvas.getContext('2d')!,
                viewport: renderViewport,
            };

            await page.render(renderContext).promise;
            canvas.classList.remove('opacity-0');
        } catch {
            // Rendering failed silently
        }
    }

    function initCanvas(canvas: HTMLCanvasElement, pageIndex: number) {
        renderPage(canvas, pageIndex);
        return { destroy() {} };
    }

    function stop(e: MouseEvent) {
        e.stopPropagation();
    }
</script>

<div class="h-full w-full flex items-center justify-center p-4 pointer-events-none">
    <div
        bind:this={containerRef}
        class="max-h-full max-w-full {whClass}
           relative overflow-y-auto hide-scrollbar-all transition-opacity duration-300 flex items-center justify-center pointer-events-auto"
        style="max-height: 90vh; max-width: 90vw;"
        onclick={stop}
    >
        <div class="w-full h-full flex flex-col gap-4">
            {#if pageCount > 0}
                {#each Array(pageCount).fill(0) as _, i}
                    {@const pageIndex = i + 1}
                    {#if pageIndex > 1}
                        <div class="flex items-center justify-center w-full my-4">
                            <p class="text-card-text whitespace-nowrap">
                                {pageIndex} out {pageCount}
                            </p>
                        </div>
                    {/if}

                    <canvas
                        use:initCanvas={i + 1}
                        alt={`Page ${i + 1} of file: ${file.name}`}
                        class="block transition-opacity max-w-full duration-500 opacity-0 rounded-xl"
                        style="margin: 0 auto;"
                    ></canvas>
                {/each}
            {/if}
        </div>
    </div>
</div>

<style>
    .hide-scrollbar-all {
        -ms-overflow-style: none;
        scrollbar-width: none;
    }

    :global(.hide-scrollbar-all::-webkit-scrollbar) {
        display: none;
    }
</style>
