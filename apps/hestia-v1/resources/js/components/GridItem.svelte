<script lang="ts">
    import * as ContextMenu from '@/components/ui/context-menu';

    import { draggableItem as draggableItemAction } from '@/lib/actions/draggableItem';
    import { droppableFolder as droppableFolderAction } from '@/lib/actions/droppableFolder';
    import { selectableItem as selectableItemAction } from '@/lib/actions/selectableItem';

    import DownloadIcon from '@lucide/svelte/icons/download';
    import ImageIcon from '@lucide/svelte/icons/image';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlayIcon from '@lucide/svelte/icons/play';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';

    import type { GalleryItem } from '@/lib/types/gallery';
    import type { Snippet } from 'svelte';
    import type { ComponentType } from 'svelte';



    interface GridItemProps {
        uid: string;
        name: string;
        thumbUrl?: string;
        aspectRatio?: string;

        itemsSelectedCount?: number;
        selectableItem?: any;
        draggableItem?: any;
        droppableFolder?: any;

        onclick?: () => void;
        onRename?: () => void;
        onDownload?: () => void;
        onDownloadMultiple?: () => void;
        onDelete?: () => void;
        onDeleteMultiple?: () => void;
        onThumbDelete?: () => void;

        isVideo?: boolean;
        isSelected?: boolean;
    }

    let {
        uid,
        name,
        thumbUrl,
        aspectRatio,

        itemsSelectedCount,
        selectableItem,
        draggableItem,
        droppableFolder,

        onclick,
        onRename,
        onDownload,
        onDownloadMultiple,
        onDelete,
        onDeleteMultiple,
        onThumbUpdate,
        onThumbDelete,

        isVideo,
        isSelected,
    }: GridItemProps = $props();
</script>

<ContextMenu.Root>
    <ContextMenu.Trigger>
        <div
            data-file-item
            data-file-item-uid={uid}
            class="group relative cursor-pointer rounded-xl overflow-hidden transition-all duration-300 flex flex-col h-full
                   hover:shadow-xl hover:shadow-card/60
                   {isSelected ? 'ring-2 ring-primary/85 ring-offset-2 ring-offset-sidebar shadow-xl shadow-primary/30' : ''}
                 "
            use:selectableItemAction={selectableItem}
            use:draggableItemAction={draggableItem}
            use:droppableFolderAction={droppableFolder}
            {onclick}
        >
            <div class="relative {aspectRatio} flex-1 w-full bg-card">
                <!-- Thumbnail -->
                {#if thumbUrl}
                    <img
                        src={thumbUrl}
                        alt={name}
                        class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                    />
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
    </ContextMenu.Trigger>
    <ContextMenu.Content>
        <ContextMenu.Group>
            <!-- Gallery Item Name -->
            <ContextMenu.Item disabled>
                <ImageIcon size={16} />
                {name}
            </ContextMenu.Item>

            <!-- Separator -->
            <ContextMenu.Separator />

            <!-- Rename Gallery Item -->
            {#if onRename && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onRename()}>
                    <PencilIcon size={16} />
                    Rename
                </ContextMenu.Item>
            {/if}

            <!-- Download Gallery Item -->
            {#if onDownload && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onDownload()}>
                    <DownloadIcon size={16} />
                    Download
                </ContextMenu.Item>
            {:else if onDownloadMultiple}
                <ContextMenu.Item onclick={() => onDownloadMultiple()}>
                    <DownloadIcon size={16} />
                    Download ({itemsSelectedCount})
                </ContextMenu.Item>
            {/if}

            <!-- Thumb -->
            {#if onThumbUpdate || onThumbDelete}
                <ContextMenu.Sub>
                    <!-- Thumb -->
                    <ContextMenu.SubTrigger>
                        <ImageIcon size={16} />
                        Thumb
                    </ContextMenu.SubTrigger>

                    <!-- Sub Content -->
                    <ContextMenu.SubContent>
                        <!-- Update Gallery Item Thumb -->
                        {#if onThumbUpdate && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                            <ContextMenu.Item onclick={() => onThumbUpdate()}>
                                <ImageIcon />
                                Update
                            </ContextMenu.Item>
                        {/if}

                        <!-- Delete Gallery Item Thumb -->
                        {#if onThumbDelete && thumbUrl}
                            <ContextMenu.Item onclick={() => onThumbDelete()}>
                                <Trash2Icon />
                                Delete
                            </ContextMenu.Item>
                        {/if}
                    </ContextMenu.SubContent>
                </ContextMenu.Sub>
            {/if}

            <!-- Separator -->
            <ContextMenu.Separator />

            <!-- Delete Gallery Item -->
            {#if onDelete && (itemsSelectedCount === 0 || itemsSelectedCount === 1)}
                <ContextMenu.Item onclick={() => onDelete()}>
                    <Trash2Icon size={16} />
                    Delete
                </ContextMenu.Item>
            {:else if onDeleteMultiple}
                <ContextMenu.Item onclick={() => onDeleteMultiple()}>
                    <Trash2Icon size={16} />
                    Delete ({itemsSelectedCount})
                </ContextMenu.Item>
            {/if}
        </ContextMenu.Group>
    </ContextMenu.Content>
</ContextMenu.Root>
