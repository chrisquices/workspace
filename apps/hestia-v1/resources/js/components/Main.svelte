<script lang="ts">
    import type { Snippet } from 'svelte';

    interface Props {
        children?: Snippet;
    }

    let { children }: Props = $props();
</script>

<main class="flex flex-row flex-grow min-h-0 h-full">
    {@render children?.()}
</main>
