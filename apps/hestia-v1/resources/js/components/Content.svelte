<script lang="ts">
    import type { Snippet } from 'svelte';
    import { cn } from '@/lib/utils';
    import { externalDrop as externalDropAction } from '@/lib/actions/externalDrop';

    interface Props {
        children: Snippet;
        class?: string;
        externalDrop?: any;
    }

    let { children, class: className, externalDrop, ...rest }: Props = $props();
</script>

<div
    class={cn('flex flex-col relative h-full flex-grow min-h-0 min-w-0 w-full', className)}
    use:externalDropAction={externalDrop}
    {...rest}
>
    {@render children?.()}
</div>
