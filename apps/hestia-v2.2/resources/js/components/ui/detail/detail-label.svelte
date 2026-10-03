<script lang="ts">
    import type { Snippet } from 'svelte';
    import { cn } from '@/lib/utils';

    interface Props {
        children?: Snippet;
    }

    let { children }: Props = $props();
</script>

<span class="text-text-muted pt-0">
    {@render children?.()}
</span>
