<script lang="ts">
    import { onDestroy, onMount } from 'svelte';

    // Props
    export let src: string;
    export let alt: string = '';
    export let rootMargin: number = 600; // px pre-load distance
    export let holdMs: number = 0; // delay before unloading (ms). 0 => unload immediately

    let img: HTMLImageElement | null = null;
    let observer: IntersectionObserver | null = null;
    let unloadTimer: ReturnType<typeof setTimeout> | null = null;

    function loadNow() {
        if (!img) return;
        const dataSrc = img.dataset?.src;
        // Prefer data-src (should be set), fallback to prop src
        const toSet = dataSrc ?? src;
        if (toSet && img.src !== toSet) img.src = toSet;
    }

    function scheduleUnload() {
        if (!img) return;
        if (holdMs > 0) {
            if (unloadTimer) clearTimeout(unloadTimer);
            unloadTimer = setTimeout(() => {
                if (img) img.src = '';
                unloadTimer = null;
            }, holdMs);
        } else {
            img.src = '';
        }
    }

    onMount(() => {
        // guard: only run in browser when img is available
        if (!img) return;

        // create observer with generous rootMargin (px)
        observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        // entering viewport area -> load
                        if (unloadTimer) {
                            clearTimeout(unloadTimer);
                            unloadTimer = null;
                        }
                        loadNow();
                    } else {
                        // leaving viewport area -> unload (possibly after hold)
                        scheduleUnload();
                    }
                }
            },
            {
                root: null,
                rootMargin: `${rootMargin}px`,
                threshold: 0.01,
            },
        );

        observer.observe(img);

        return () => {
            if (observer) observer.disconnect();
            if (unloadTimer) clearTimeout(unloadTimer);
        };
    });

    onDestroy(() => {
        if (observer) observer.disconnect();
        if (unloadTimer) clearTimeout(unloadTimer);
    });
</script>

<img
    bind:this={img}
    data-src={src}
    {alt}
    draggable="false"
    class="absolute inset-0 w-full h-full object-cover rounded-xl transition-opacity duration-300"
/>
