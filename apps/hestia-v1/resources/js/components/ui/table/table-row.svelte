<script lang="ts">
    import { cn, type WithElementRef } from '@/lib/utils';
    import type { HTMLAttributes } from "svelte/elements";
    import { selectableItem as selectableItemAction } from '@/lib/actions/selectableItem';
    import { draggableItem as draggableItemAction } from '@/lib/actions/draggableItem';
    import { droppableFolder as droppableFolderAction } from '@/lib/actions/droppableFolder';

    let {
        ref = $bindable(null),
        class: className,
        children,
        selectableItem,
        draggableItem,
        droppableFolder,
        isSelected = false,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLTableRowElement>> & {
        selectableItem?: any;
        draggableItem?: any;
        droppableFolder?: any;
        isSelected?: boolean;
    } = $props();
</script>

<tr
        bind:this={ref}
        data-slot="table-row"
        data-selected={isSelected || undefined}
        class={cn("transition-colors cursor-pointer h-12 duration-75 w-full", className)}
        use:selectableItemAction={selectableItem}
        use:draggableItemAction={draggableItem}
        use:droppableFolderAction={droppableFolder}
        {...restProps}
>
    {@render children?.()}
</tr>
