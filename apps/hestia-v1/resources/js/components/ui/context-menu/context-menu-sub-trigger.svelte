<script lang="ts">
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import { ContextMenu as ContextMenuPrimitive } from "bits-ui";

    import { cn, type WithoutChild } from '@/lib/utils';

    let {
        ref = $bindable(null),
        class: className,
        inset,
        children,
        ...restProps
    }: WithoutChild<ContextMenuPrimitive.SubTriggerProps> & {
        inset?: boolean;
    } = $props();
</script>

<ContextMenuPrimitive.SubTrigger
        bind:ref
        data-slot="context-menu-sub-trigger"
        data-inset={inset}
        class={cn(
       "bg-popover text-popover-foreground h-10 px-4 data-highlighted:bg-accent/25 duration-75 transition-all data-highlighted:text-popover-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:data-highlighted:bg-destructive/10 dark:data-[variant=destructive]:data-highlighted:bg-destructive/20 data-[variant=destructive]:data-highlighted:text-destructive data-[variant=destructive]:*:[svg]:!text-destructive relative flex cursor-default items-center gap-2 outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:ps-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
       className
    )}
        {...restProps}
>
    {@render children?.()}
    <ChevronRightIcon class="ms-auto" />
</ContextMenuPrimitive.SubTrigger>
