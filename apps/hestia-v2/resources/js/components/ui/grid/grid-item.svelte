<script lang="ts">
    import { cn, type WithElementRef } from '@/lib/utils.js';
    import type { HTMLAttributes } from 'svelte/elements';
    import { CheckIcon } from 'lucide-svelte';
    import { selectableItem as selectableItemAction } from '@/lib/actions/selectableItem';
    import { draggableItem as draggableItemAction } from '@/lib/actions/draggableItem';
    import { droppableFolder as droppableFolderAction } from '@/lib/actions/droppableFolder';

    let {
        ref = $bindable(null),
        class: className,
        children,
        uid,
        isSelected = false,
        aspectRatio = 'aspect-square',
        selectableItem,
        draggableItem,
        droppableFolder,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        uid?: string;
        isSelected?: boolean;
        aspectRatio?: string;
        selectableItem?: Parameters<typeof selectableItemAction>[1];
        draggableItem?: Parameters<typeof draggableItemAction>[1];
        droppableFolder?: Parameters<typeof droppableFolderAction>[1];
    } = $props();

    const safeSelectable = (node: HTMLElement, param: typeof selectableItem) =>
        param ? selectableItemAction(node, param) : {};

    const safeDraggable = (node: HTMLElement, param: typeof draggableItem) =>
        param ? draggableItemAction(node, param) : {};

    const safeDroppable = (node: HTMLElement, param: typeof droppableFolder) =>
        param ? droppableFolderAction(node, param) : {};
</script>

<div
    bind:this={ref}
    data-grid-item
    data-grid-item-uid={uid}
    class={cn(
		"group relative cursor-pointer rounded-lg overflow-hidden transition-all duration-300 border border-border bg-card",
		aspectRatio,
className
	)}
    {...restProps}
    use:safeSelectable={selectableItem}
    use:safeDraggable={draggableItem}
    use:safeDroppable={droppableFolder}
>
    {#if isSelected}
        <div
            class="absolute top-2 left-2 z-20 flex items-center justify-center w-6 h-6 rounded-full bg-primary pointer-events-none">
            <CheckIcon size={14} class="text-primary-foreground" />
        </div>
    {/if}
    {@render children?.()}
</div>
