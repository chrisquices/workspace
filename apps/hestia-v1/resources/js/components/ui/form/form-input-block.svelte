<script lang="ts">
    import type { Snippet } from 'svelte';
    import { cn } from '@/lib/utils';

    interface Props {
        class?: string;
        children?: Snippet;
    }

    let { class: className, children }: Props = $props();
</script>

<div class={cn("flex flex-col gap-4 w-full", className)}>
    {@render children?.()}
</div>
