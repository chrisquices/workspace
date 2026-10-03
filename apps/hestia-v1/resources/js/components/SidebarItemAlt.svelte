<script lang="ts">
    import { getContext } from 'svelte';
    import { slide } from 'svelte/transition';

    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';

    import { draggableItem } from '@/lib/actions/draggableItem';
    import { droppableFolder } from '@/lib/actions/droppableFolder';

    import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import LibraryIcon from '@lucide/svelte/icons/library';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import Rows3Icon from '@lucide/svelte/icons/rows-3';
    import Grid2x2Icon from '@lucide/svelte/icons/grid-2x2';
    import Columns2Icon from '@lucide/svelte/icons/columns-2';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';

    import type { SidebarItem } from '@/lib/types/files';
    import type { Component } from 'svelte';
    import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
    import ArrowUpToLineIcon from '@lucide/svelte/icons/arrow-up-to-line';

    interface Props {
        item: SidebarItem;
        selectedUid?: string;
        isSelected?: boolean;
        icon?: Component<{ size?: number; class?: string }>;
        onDrop?: (...args: any[]) => any;
        onEdit?: (...args: any[]) => any;
        onRename?: (...args: any[]) => any;
        onDelete?: (...args: any[]) => any;
        level?: number;
    }

    let {
        item,
        selectedUid,
        isSelected = false,
        icon: Icon = LibraryIcon,
        onDrop,
        onEdit,
        onRename,
        onDelete,
        level = 0,
    }: Props = $props();

    const { toggleSidebarFolder, expandedFolders, updateCategoryDialog, deleteCategoryDialog, reorderCategoryOrder, updateCategoryView } =
        getContext<any>('sidebar');

    const paddingLeft = $derived(`${2 + (item.isCategory ? 0 : level * 1)}rem`);

    let isExpanded = $state(expandedFolders.has(item.uid));

    $effect(() => {
        isExpanded = expandedFolders.has(item.uid);
    });

    function toggleExpanded(e: MouseEvent) {
        e.preventDefault();
        e.stopPropagation();

        isExpanded = !isExpanded;
        toggleSidebarFolder(item.uid, e);
    }

    function handleRename() {
        if (item.isCategory) updateCategoryDialog?.open(item, { name: item.name });
        else if (typeof onRename === 'function') onRename(item);
    }

    function handleDelete() {
        if (item.isCategory) deleteCategoryDialog?.open(item);
        else if (typeof onDelete === 'function') onDelete(item);
    }
</script>

<ContextMenu.Root>
    <ContextMenu.Trigger class="w-full">
        {#if item.isCategory}
            <div use:droppableFolder={{ targetUid: item.uid, onDrop }}>
                <Button href={item.href} variant={isSelected ? 'secondary' : 'ghost'} class="flex justify-start w-full !px-6 h-12" rounded={false}>
                    <Icon size={16} class="flex-shrink-0" />
                    <span class="truncate mr-auto">{item.name}</span>

                    {#if item.children?.length > 0}
                        <button type="button" onclick={toggleExpanded} class="flex-shrink-0">
                            {#if isExpanded}
                                <ChevronDownIcon size={16} />
                            {:else}
                                <ChevronRightIcon size={16} />
                            {/if}
                        </button>
                    {/if}
                </Button>
            </div>
        {:else}
            <div use:draggableItem={item} use:droppableFolder={{ targetUid: item.uid, onDrop }}>
                <Button
                    href={item.href}
                    variant={isSelected ? 'secondary' : 'ghost'}
                    class="flex justify-start w-full !px-6 h-12"
                    rounded={false}
                    style="padding-left: {paddingLeft} !important;"
                >
                    <span class="truncate mr-auto">{item.name}</span>

                    {#if item.children?.length > 0}
                        <button type="button" onclick={toggleExpanded} class="flex-shrink-0">
                            {#if isExpanded}
                                <ChevronDownIcon size={16} />
                            {:else}
                                <ChevronRightIcon size={16} />
                            {/if}
                        </button>
                    {/if}
                </Button>
            </div>
        {/if}

        {#if isExpanded && item.children?.length}
            <div transition:slide={{ duration: 220 }}>
                {#each item.children as child (child.uid)}
                    <svelte:self
                        item={child}
                        {selectedUid}
                        isSelected={child.uid === selectedUid}
                        {onDrop}
                        {onRename}
                        {onDelete}
                        level={level + 1}
                    />
                {/each}
            </div>
        {/if}
    </ContextMenu.Trigger>

    <ContextMenu.Content>
        <ContextMenu.Group>
            <!-- Order -->
            <ContextMenu.Item disabled>
                <Icon size={16} />
                {item.name}
            </ContextMenu.Item>

            <!-- Separator -->
            <ContextMenu.Separator />

            <!-- On Edit -->
            {#if onEdit}
                <ContextMenu.Item onclick={onEdit}>
                    <PencilIcon size={16} />
                    Edit
                </ContextMenu.Item>
            {/if}

            <!-- On Rename -->
            {#if onRename}
                <ContextMenu.Item onclick={handleRename}>
                    <PencilIcon size={16} />
                    Rename
                </ContextMenu.Item>
            {/if}

            <!-- On Delete -->
            {#if onDelete}
                <ContextMenu.Item onclick={handleDelete}>
                    <Trash2Icon size={16} />
                    Delete
                </ContextMenu.Item>
            {/if}

            <!-- Order -->
            {#if item.isCategory}
                <ContextMenu.Sub>
                    <ContextMenu.SubTrigger>
                        <ArrowUpToLineIcon size={16} />
                        Order
                    </ContextMenu.SubTrigger>
                    <ContextMenu.SubContent>
                        <ContextMenu.Item onclick={() => reorderCategoryOrder(item, 'up')}>
                            <ChevronUpIcon size={16} />
                            Move Up
                        </ContextMenu.Item>
                        <ContextMenu.Item onclick={() => reorderCategoryOrder(item, 'down')}>
                            <ChevronDownIcon size={16} />
                            Move Down
                        </ContextMenu.Item>
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
            {/if}

            <!-- View -->
            {#if item.isCategory}
                <ContextMenu.Sub>
                    <ContextMenu.SubTrigger>
                        <Columns2Icon size={16} />
                        View
                    </ContextMenu.SubTrigger>
                    <ContextMenu.SubContent>
                        <ContextMenu.Item onclick={() => updateCategoryView(item, 'table')}>
                            <Rows3Icon size={16} />
                            Table
                        </ContextMenu.Item>
                        <ContextMenu.Item onclick={() => updateCategoryView(item, 'grid')}>
                            <Grid2x2Icon size={16} />
                            Grid
                        </ContextMenu.Item>
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
            {/if}

        </ContextMenu.Group>
    </ContextMenu.Content>
</ContextMenu.Root>
