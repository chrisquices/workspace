<script lang="ts">
    import { cn, type WithElementRef } from "@/lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        children,
        name,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        name?: string;
    } = $props();
</script>

<div
    bind:this={ref}
    class={cn(
		"absolute bottom-0 inset-x-0 z-10 bg-linear-to-t from-black/60 via-black/20 to-transparent px-2.5 pb-2.5 pt-10 transition-opacity duration-200",
		className
	)}
    {...restProps}
>
    <p class="truncate">
        {#if children}
            {@render children()}
        {:else}
            {name ?? ''}
        {/if}
    </p>
</div>
