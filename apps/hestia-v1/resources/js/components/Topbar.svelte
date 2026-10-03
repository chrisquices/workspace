<script lang="ts">
    import type { Snippet } from 'svelte';

    interface TopbarProps {
        isVisible?: boolean;
        class?: string;
        children?: Snippet;
    }

    let { isVisible = $bindable(true), children }: TopbarProps = $props();
</script>

<div class="flex gap-2 h-10 items-center flex-shrink-0 justify-center overflow-x-auto">
    {@render children?.()}
</div>
