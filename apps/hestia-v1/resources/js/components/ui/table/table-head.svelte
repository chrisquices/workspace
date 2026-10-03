<script lang="ts">
	import { cn, type WithElementRef } from '@/lib/utils';
	import type { HTMLThAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLThAttributes> = $props();
</script>

<th
	bind:this={ref}
	data-slot="table-head"
	class={cn(
		"text-text h-10 bg-clip-padding text-start align-middle font-medium whitespace-nowrap [&:has([role=checkbox])]:pe-0 px-4",
		className
	)}
	{...restProps}
>
	{@render children?.()}
</th>
