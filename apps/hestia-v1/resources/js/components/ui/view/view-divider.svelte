<script lang="ts">
    import { cn, type WithElementRef } from '@/lib/utils';

    interface Props {
        title: string;
        count?: number;
        class?: string;
    }

    let { title, count, class: className }: Props = $props();
</script>

<div class={cn("col-span-full flex items-center gap-4 h-12 flex-shrink-0", className)}>
    <div class="text-text/50 uppercase tracking-widest text-[11px]">{title}</div>
    <div class="flex-1 h-px border-b border-border"></div>
    {#if count}
        <span class="text-text/50 text-[11px] tabular-nums">{count}</span>
    {/if}
</div>
