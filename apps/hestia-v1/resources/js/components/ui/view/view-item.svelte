<script lang="ts">
    import { selectableItem as selectableItemAction } from '@/lib/actions/selectableItem';
    import { draggableItem as draggableItemAction } from '@/lib/actions/draggableItem';
    import { droppableFolder as droppableFolderAction } from '@/lib/actions/droppableFolder';
    import type { Snippet } from 'svelte';
    import type { ComponentType } from 'svelte';
    import PlayIcon from '@lucide/svelte/icons/play';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import DownloadIcon from '@lucide/svelte/icons/download';
    import ImageIcon from '@lucide/svelte/icons/image';
    import XIcon from '@lucide/svelte/icons/x';
    import RotateCcwIcon from '@lucide/svelte/icons/image';
    import * as ContextMenu from '@/components/ui/context-menu';
    import { isImage } from '@/lib/utils/mime';
    import VideoIcon from '@lucide/svelte/icons/video';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import FileTextIcon from '@lucide/svelte/icons/file-text';
    import * as Table from '@/components/ui/table';
    import { cn } from '@/lib/utils';

    interface GridItemProps {
        mode: 'table' | 'grid-media' | 'grid-cards';
        uid: string;
        name: string;
        thumbUrl?: string | null;
        aspectRatio?: string;

        itemsSelectedCount?: number;
        selectableItem?: any;
        draggableItem?: any;
        droppableFolder?: any;

        onclick?: () => void;
        onEdit?: () => void;
        onRename?: () => void;
        onDownload?: () => void;
        onDownloadMultiple?: () => void;
        onCancel?: () => void;
        onCancelMultiple?: () => void;
        onRestart?: () => void;
        onRestartMultiple?: () => void;
        onDelete?: () => void;
        onDeleteMultiple?: () => void;

        onMetadataEdit?: () => void;
        onThumbUpdate?: () => void;
        onThumbDelete?: () => void;


        isVideo?: boolean;
        isSelected?: boolean;

        children?: Snippet;

        isDimmed?: boolean;
    }

    let {
        mode,
        uid,
        name,
        thumbUrl,
        aspectRatio,

        itemsSelectedCount,
        selectableItem,
        draggableItem,
        droppableFolder,

        onclick,
        onEdit,
        onRename,
        onDownload,
        onDownloadMultiple,
        onCancel,
        onCancelMultiple,
        onRestart,
        onRestartMultiple,
        onDelete,
        onDeleteMultiple,

        onMetadataEdit,
        onThumbUpdate,
        onThumbDelete,

        isVideo,
        isSelected,

        children,

        isDimmed,
    }: GridItemProps = $props();
</script>

<ContextMenu.Root>
    <ContextMenu.Trigger class="contents">
        {#if mode === 'table'}
            <Table.Row
                data-file-item
                data-file-item-uid={uid}
                {isSelected}
                {selectableItem}
                {draggableItem}
                {droppableFolder}
                {onclick}
            >
                {@render children?.()}
            </Table.Row>
        {/if}

        {#if mode === 'grid-media'}
            <div
                data-file-item
                data-file-item-uid={uid}
                class={cn(
    "group relative cursor-pointer rounded-xl overflow-hidden transition-all duration-300 flex flex-col h-full hover:shadow-xl hover:shadow-card/60",
    isSelected && "ring-2 ring-primary/85 ring-offset-2 ring-offset-sidebar shadow-xl shadow-primary/30",
)}
                use:selectableItemAction={selectableItem}
                use:draggableItemAction={draggableItem}
                use:droppableFolderAction={droppableFolder}
                {onclick}
                onmouseup={(e) => { if (e.button === 1) { e.preventDefault(); onclick?.(); } }}
            >
                <div class="relative {aspectRatio} flex-1 w-full bg-card">
                    <!-- Thumbnail -->
                    {#if thumbUrl}
                        <div class="absolute inset-0 bg-card">
                            <img
                                src={thumbUrl}
                                alt={name}
                                class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                                loading="lazy"
                            />
                        </div>
                    {/if}

                    {#if isDimmed}
                        <div class="absolute inset-0 z-30 bg-card/70" />
                    {/if}

                    <!-- Video Play button -->
                    {#if isVideo}
                        <div
                            class="absolute inset-0 flex items-center justify-center z-20 bg-card/10 group-hover:bg-card/20 transition-colors duration-300"
                        >
                            <div
                                class="w-10 h-10 rounded-full bg-card/20 backdrop-blur-md flex items-center justify-center shadow-2xl transition-transform duration-300 group-hover:scale-110"
                            >
                                <PlayIcon size={16} class="ml-0.5" />
                            </div>
                        </div>
                    {/if}

                    <!-- Persistent bottom gradient with name -->
                    {#if name}
                        <div
                            class="absolute bottom-0 inset-x-0 z-10 bg-gradient-to-t from-card/80 via-card/40 to-transparent px-2.5 pb-2.5 pt-10 transition-opacity duration-200"
                        >
                            <p class="truncate">{name}</p>
                        </div>
                    {/if}
                </div>
            </div>
        {/if}
    </ContextMenu.Trigger>
    <ContextMenu.Content>
        <ContextMenu.Group>
            <!-- Item Name -->
            <ContextMenu.Item disabled>
                <ImageIcon size={16} />
                {name}
            </ContextMenu.Item>

            <!-- Separator -->
            <ContextMenu.Separator />

            <!-- Edit Item -->
            {#if onEdit && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onEdit()}>
                    <PencilIcon size={16} />
                    Edit
                </ContextMenu.Item>
            {/if}

            <!-- Rename Item -->
            {#if onRename && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onRename()}>
                    <PencilIcon size={16} />
                    Rename
                </ContextMenu.Item>
            {/if}

            <!-- Edit Metadata -->
            {#if onMetadataEdit && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onMetadataEdit()}>
                    <PencilIcon size={16} />
                    Edit Metadata
                </ContextMenu.Item>
            {/if}

            <!-- Download Item -->
            {#if onDownload && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onDownload()}>
                    <DownloadIcon size={16} />
                    Download
                </ContextMenu.Item>
            {:else}
                {#if onDownloadMultiple}
                    <ContextMenu.Item onclick={() => onDownloadMultiple()}>
                        <DownloadIcon size={16} />
                        Download ({itemsSelectedCount})
                    </ContextMenu.Item>
                {/if}
            {/if}

            <!-- Cancel Item -->
            {#if onCancel && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onCancel()}>
                    <XIcon size={16} />
                    Cancel
                </ContextMenu.Item>
            {:else}
                {#if onCancelMultiple}
                    <ContextMenu.Item onclick={() => onCancelMultiple()}>
                        <XIcon size={16} />
                        Cancel ({itemsSelectedCount})
                    </ContextMenu.Item>
                {/if}
            {/if}

            <!-- Restart Item -->
            {#if onRestart && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onRestart()}>
                    <RotateCcwIcon size={16} />
                    Restart
                </ContextMenu.Item>
            {:else}
                {#if onRestartMultiple}
                    <ContextMenu.Item onclick={() => onRestartMultiple()}>
                        <RotateCcwIcon size={16} />
                        Cancel ({itemsSelectedCount})
                    </ContextMenu.Item>
                {/if}
            {/if}

            <!-- Delete Item -->
            {#if onDelete && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onDelete()}>
                    <Trash2Icon size={16} />
                    Delete
                </ContextMenu.Item>
            {:else}
                {#if onDeleteMultiple}
                    <ContextMenu.Item onclick={() => onDeleteMultiple()}>
                        <Trash2Icon size={16} />
                        Delete ({itemsSelectedCount})
                    </ContextMenu.Item>
                {/if}
            {/if}

            <!-- Thumb -->
            {#if onThumbUpdate || onThumbDelete }
                <ContextMenu.Sub>

                    <!-- Thumb -->
                    <ContextMenu.SubTrigger>
                        <ImageIcon size={16} />
                        Thumb
                    </ContextMenu.SubTrigger>

                    <!-- Sub Content -->
                    <ContextMenu.SubContent>

                        <!-- Update Item Thumb -->
                        {#if onThumbUpdate && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                            <ContextMenu.Item onclick={() => onThumbUpdate()}>
                                <ImageIcon />
                                Update
                            </ContextMenu.Item>
                        {/if}

                        <!-- Delete Item Thumb -->
                        {#if onThumbDelete && thumbUrl}
                            <ContextMenu.Item onclick={() => onThumbDelete()}>
                                <Trash2Icon />
                                Delete
                            </ContextMenu.Item>
                        {/if}
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
            {/if}
        </ContextMenu.Group>
    </ContextMenu.Content>
</ContextMenu.Root>
