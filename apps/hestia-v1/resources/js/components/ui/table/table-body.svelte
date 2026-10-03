<script lang="ts">
    import { cn, type WithElementRef } from '@/lib/utils';
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLTableSectionElement>> = $props();
</script>

<tbody
        bind:this={ref}
        data-slot="table-body"
        class={cn(
            // "bg-card/0 hover:bg-card/40",
            // "[&>div:nth-child(even)_tr]:bg-card/30",
            "[&>div_tr:not([data-selected])]:hover:bg-accent/20",
            "[&>div_tr[data-selected]]:!bg-accent/30",
            "[&>div_tr[data-selected]]:hover:!bg-accent/40",
            className
        )}
        {...restProps}
>
{@render children?.()}
</tbody>
