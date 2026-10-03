<script lang="ts">
    import type { Snippet } from 'svelte';
    import { cn } from '@/lib/utils';

    interface Props {
        class?: string;
        children?: Snippet;
    }

    let { class: className, children }: Props = $props();
</script>

<div class={cn("flex items-start gap-4 w-full justify-between", className)}>
    {@render children?.()}
</div>
