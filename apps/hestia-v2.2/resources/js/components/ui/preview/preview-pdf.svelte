<script lang="ts">
    import { onMount } from 'svelte';

    let { src, title }: { src: string; title: string } = $props();

    let getDocument: any;
    let GlobalWorkerOptions: any;

    let pageCount = $state(0);
    let currentPage = $state(1);
    let pdfDocument: any = $state(null);
    let pdfjsReady = $state(false);
    let mainCanvas: HTMLCanvasElement | null = null;
    let mainContainer: HTMLDivElement | null = null;
    let thumbnailCanvases: HTMLCanvasElement[] = [];

    onMount(async () => {
        if (!('getOrInsertComputed' in Map.prototype)) {
            (Map.prototype as any).getOrInsertComputed = function(key: any, fn: (k: any) => any) {
                if (!this.has(key)) {
                    this.set(key, fn(key));
                }

                return this.get(key);
            };
        }

        const pdfjs = await import('pdfjs-dist');
        getDocument = pdfjs.getDocument;
        GlobalWorkerOptions = pdfjs.GlobalWorkerOptions;
        GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).href;
        pdfjsReady = true;
    });

    $effect(() => {
        if (!pdfjsReady) {
            return;
        }

        src;
        currentPage = 1;
        pageCount = 0;
        pdfDocument = null;
        loadPdf();
    });

    async function loadPdf() {
        pdfDocument = await getDocument({ url: src }).promise;
        pageCount = pdfDocument.numPages;
    }

    $effect(() => {
        if (mainCanvas && mainContainer && pdfDocument && currentPage) {
            renderPage(mainCanvas, mainContainer, currentPage);
        }
    });

    $effect(() => {
        if (!pdfDocument || thumbnailCanvases.length === 0) {
            return;
        }

        thumbnailCanvases.forEach((canvas, i) => renderThumbnail(canvas, i + 1));
    });

    async function renderPage(canvas: HTMLCanvasElement, container: HTMLDivElement, index: number) {
        const page = await pdfDocument.getPage(index);
        const outputScale = window.devicePixelRatio || 1;
        const { height: ch } = container.getBoundingClientRect();
        const viewport = page.getViewport({ scale: 1.0 });
        const renderViewport = page.getViewport({ scale: (ch / viewport.height) * outputScale });

        canvas.width = renderViewport.width;
        canvas.height = renderViewport.height;
        canvas.style.width = renderViewport.width / outputScale + 'px';
        canvas.style.height = renderViewport.height / outputScale + 'px';

        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: renderViewport }).promise;
    }

    async function renderThumbnail(canvas: HTMLCanvasElement, index: number) {
        const page = await pdfDocument.getPage(index);
        const outputScale = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: 1.0 });
        const renderViewport = page.getViewport({ scale: (88 / viewport.width) * outputScale });

        canvas.width = renderViewport.width;
        canvas.height = renderViewport.height;
        canvas.style.width = renderViewport.width / outputScale + 'px';
        canvas.style.height = renderViewport.height / outputScale + 'px';

        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: renderViewport }).promise;
    }

    function setThumbnailCanvas(canvas: HTMLCanvasElement, index: number) {
        thumbnailCanvases[index] = canvas;
    }

    function wheelNav(node: HTMLElement) {
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();

            if (e.deltaY > 0 && currentPage < pageCount) {
                currentPage++;
            } else if (e.deltaY < 0 && currentPage > 1) {
                currentPage--;
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowDown' && currentPage < pageCount) {
                currentPage++;
            } else if (e.key === 'ArrowUp' && currentPage > 1) {
                currentPage--;
            }
        };
        node.addEventListener('wheel', onWheel, { passive: false });
        window.addEventListener('keydown', onKeyDown);

        return {
            destroy() {
                node.removeEventListener('wheel', onWheel);
                window.removeEventListener('keydown', onKeyDown);
            }
        };
    }
</script>

<div class="flex h-[calc(100vh-8rem)] gap-4">

    <!-- Sidebar -->
    <div
        class=" shrink-0 min-h-0 overflow-y-auto hide-scrollbar-all flex flex-col gap-2 text-center p-6 rounded-md bg-card">
        {#each Array(pageCount).fill(0) as _, i}
            {@const pageIndex = i + 1}
            <canvas use:setThumbnailCanvas={i} onclick={() => (currentPage = pageIndex)}
                    class="rounded-sm cursor-pointer transition-opacity ring-2 ring-border {currentPage === pageIndex ? 'ring-2 ring-primary' : ''}"></canvas>
            <span class="text-muted mb-2">{pageIndex}</span>
        {/each}
    </div>

    <!-- Main viewer -->
    <div
        bind:this={mainContainer}
        use:wheelNav
        class="flex-1 flex items-center justify-center overflow-hidden bg-card"
    >
        <canvas bind:this={mainCanvas} class="rounded-md"></canvas>
    </div>
</div>

<div class="fixed bottom-6 left-0 right-0 flex justify-center px-8">
    <p class="truncate max-w-full">{title}</p>
</div>
