<script lang="ts">
	import type { ComponentProps } from "svelte";

	import { Textarea } from "@/components/ui/textarea/index.js";
	import { cn } from '@/lib/utils';

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		...props
	}: ComponentProps<typeof Textarea> = $props();
</script>

<Textarea
	bind:ref
	data-slot="input-group-control"
	class={cn(
		"flex-1 resize-none rounded-xl !bg-input/50 py-3 shadow-none focus-visible:ring-0",
		className
	)}
	bind:value
	{...props}
/>
