<script lang="ts">
    import type { HTMLAttributes } from "svelte/elements";

    import { cn, type WithElementRef } from '@/lib/utils';

    type Props = WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        size?: "default" | "sm" | "xs";
    };

    let {
        ref = $bindable(null),
        size = "default",
        class: className,
        children,
        ...props
    }: Props = $props();
</script>

<div
        bind:this={ref}
        data-slot="input-group"
        role="group"
        class={cn(
       "group/input-group border-border/25 bg-input relative flex w-full items-center rounded-xl border shadow-xs transition-[color,box-shadow] outline-none",
       size === "xs" ? "h-6 text-xs" : size === "sm" ? "h-8" : "h-10",
       "has-[>textarea]:h-auto",

       // Variants based on alignment.
       "has-[>[data-align=inline-start]]:[&>input]:ps-2",
       "has-[>[data-align=inline-end]]:[&>input]:pe-2",
       "has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-start]]:[&>input]:pb-3",
       "has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3",

       // Focus state.
       "has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[data-slot=input-group-control]:focus-visible]:ring-[3px]",

       // Error state.
       "has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[[data-slot][aria-invalid=true]]:border-destructive dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40",

       className
    )}
        {...props}
>
    {@render children?.()}
</div>
