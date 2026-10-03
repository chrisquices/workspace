<script lang="ts">
    export let variant: string = 'primary';
    export let onhover: string | null = null; // NEW

    const variants: Record<string, string> = {
        primary: `
			bg-primary-bg/20 text-primary-text
			border border-primary-border/40
		`,
    };

    const hoverVariants: Record<string, string> = {
        primary: `
			hover:bg-primary-bg/40
			active:bg-primary-bg/30
		`,
    };

    // base is variant
    $: variantClass = variants[variant] || variants.primary;

    // if onhover specified, override hover behavior
    $: hoverClass = onhover && hoverVariants[onhover] ? hoverVariants[onhover] : hoverVariants[variant] || '';
</script>

<div
    {...$$restProps}
    class={`
		${$$restProps.class ?? ''}
		inline-flex items-center justify-center cursor-pointer
		px-4 py-2.5
		rounded-xl
		transition-colors duration-150
		backdrop-blur-sm

		${variantClass}
		${hoverClass}

		focus-visible:outline-none
		focus-visible:ring-2 focus-visible:ring-primary-bg/40
	`}
>
    <slot />
</div>
