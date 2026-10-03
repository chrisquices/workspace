<script lang="ts">
    import { cn, type WithElementRef } from "@/lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";

    const sizeMap: Record<string, string> = {
        xs: '96px',
        sm: '128px',
        md: '160px',
        lg: '200px',
        xl: '256px',
    };

    let {
        ref = $bindable(null),
        class: className,
        children,
        itemSize = 'md',
        gap = 4,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        itemSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
        gap?: number;
    } = $props();
</script>

<div
    bind:this={ref}
    data-grid
    class={cn("grid gap-4", className)}
    style="grid-template-columns: repeat(auto-fill, minmax({sizeMap[itemSize]}, 1fr));"
    {...restProps}
>
    {@render children?.()}
</div>
