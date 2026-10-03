<script lang="ts">
    import { cn, type WithElementRef } from "@/lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        selected = false,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        selected?: boolean;
    } = $props();
</script>

<div
    bind:this={ref}
    class={cn(
		"absolute inset-0 z-10 bg-black/50 transition-opacity duration-200",
		selected ? "opacity-100" : "opacity-0 pointer-events-none",
		className
	)}
    {...restProps}
></div>
