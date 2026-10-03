<script lang="ts">
    import type { Snippet } from 'svelte';

    import '../../css/app.css';
    import { Toaster } from 'svelte-sonner';
    import bgImage from '/resources/img/bg.avif';

    let {
        children
    }: {
        children?: Snippet;
    } = $props();
</script>

<div class="flex h-screen relative z-10 w-full p-8 pb-16"
     style="background-image: url('{bgImage}'); background-size: cover; background-position: center;">

    <!-- Acrylic overlay behind everything -->
    <div class="absolute inset-0 backdrop-saturate-120 backdrop-blur-sm"></div>

    <!-- Main container -->
    <main class="flex flex-col flex-grow min-h-0 h-full min-w-0 rounded-4xl z-10">
        <div class="flex-grow min-h-0 flex">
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
