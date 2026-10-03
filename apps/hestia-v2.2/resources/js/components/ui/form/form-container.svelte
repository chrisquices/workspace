<script lang="ts">
    import type { Snippet } from 'svelte';
    import { cn } from '@/lib/utils';

    interface Props {
        children?: Snippet;
        class?: string;
    }

    let { children, class: className = '' }: Props = $props();
</script>

<div class={cn("flex flex-col h-full min-h-0 gap-6", className)}>
    {@render children?.()}
</div>
