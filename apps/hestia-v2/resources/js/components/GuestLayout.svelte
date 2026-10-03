<script lang="ts">
    import type { Snippet } from 'svelte';

    import '../../css/app.css';
    import { Toaster } from 'svelte-sonner';

    let {
        children
    }: {
        children?: Snippet;
    } = $props();
</script>

<div class="relative h-screen w-full overflow-hidden bg-background">

    <!-- Background pattern (stays behind everything) -->
    <div class="bg-cube-pattern absolute inset-0 z-0 pointer-events-none"></div>

    <!-- Main content container (on top) -->
    <main class="relative z-10 flex flex-col h-full w-full min-h-0">
        <div class="flex grow min-h-0">
            {@render children?.()}
        </div>
    </main>
</div>

<Toaster
    theme="dark"
    position="top-right"
    expand
    visibleToasts={3}
    richColors
    duration={3000}
    toastOptions={{ class: '!w-100', descriptionClass: '!w-100' }}
/>

<style>
    /*.bg-cube-pattern {*/
    /*    --s: 256px;*/
    /*    --color1: oklch(0.2352 0.0305 256.8649);*/
    /*    --color2: oklch(0.2052 0.0305 256.8649);*/
    /*    --color3: oklch(0.1752 0.0305 256.8649);*/

    /*    --_g: var(--color2) 0 120deg, #0000 0;*/

    /*    background:*/
    /*        conic-gradient(from -60deg at 50% calc(100%/3), var(--_g)),*/
    /*        conic-gradient(from 120deg at 50% calc(200%/3), var(--_g)),*/
    /*        conic-gradient(from 60deg at calc(200%/3), var(--color2) 60deg, var(--color1) 0 120deg, #0000 0),*/
    /*        conic-gradient(from 180deg at calc(100%/3), var(--color3) 60deg, var(--_g)),*/
    /*        linear-gradient(90deg, var(--color3) calc(100%/6), var(--color1) 0 50%,*/
    /*        var(--color3) 0 calc(500%/6), var(--color1) 0);*/

    /*    background-size: calc(1.732 * var(--s)) var(--s);*/
    /*    opacity: 0.9;*/
    /*}*/
</style>
