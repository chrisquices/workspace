<script lang="ts">
	import type { HTMLTextareaAttributes } from "svelte/elements";

	import { cn, type WithElementRef, type WithoutChildren } from '@/lib/utils';

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		"data-slot": dataSlot = "textarea",
		...restProps
	}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props();
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(
		"border border-border/50 bg-input placeholder:text-text-muted focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive flex field-sizing-content min-h-16 w-full rounded-xl selection:bg-accent/40 px-4 py-2  shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:",
		className
	)}
	bind:value
	{...restProps}
></textarea>
