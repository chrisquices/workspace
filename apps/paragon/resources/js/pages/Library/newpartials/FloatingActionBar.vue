<script setup lang="ts">
import { Copy, Download, RotateCcw, Square, SquareCheck, Trash2, X } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { ButtonGroup } from "workspace-packages/ui/button-group";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    selectedCount: number
    clipboardProcessing: boolean
    itemCount: number
    selectedUids: string[]
    items: LibraryItem[]
    isTrash: boolean
    processing: {
        restore: boolean
        purge: boolean
        delete: boolean
    }
}>();

const emit = defineEmits<{
    "select-all": []
    "clear": []
    "restore": []
    "purge": []
    "delete": []
    "download": []
    "copy": []
}>();

// region --- Selected Size --------------------------------------------------------------------------------------------

const selectedSize = computed(function (): string {
    const selected = new Set(props.selectedUids);
    let size = props.items.reduce(function (total, item) {
        return total + (selected.has(item.uid) ? item.size : 0);
    }, 0);
    const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
    let unit = 0;

    while (size >= 1000 && unit < units.length - 1) {
        size /= 1000;
        unit++;
    }

    return `${size.toFixed(1)} ${units[unit]}`;
});

// endregion
</script>

<template>
    <div class="flex max-w-full flex-wrap justify-center items-center gap-2 rounded-xl border border-border bg-sidebar p-2 shadow-lg" role="group">
        <span class="px-2 text-xs font-medium whitespace-nowrap" role="status">
            {{ props.selectedCount }} of {{ props.itemCount }} selected
            <span class="mx-1">·</span>
            {{ selectedSize }}
        </span>

        <Button v-if="props.selectedCount === props.itemCount" type="button" variant="secondary" size="sm" title="Deselect All" aria-label="Deselect All" @click.exact="emit('clear')">
            <Square />
            <span>Deselect All</span>
        </Button>

        <Button v-else type="button" variant="secondary" size="sm" title="Select All" aria-label="Select All" @click.exact="emit('select-all')">
            <SquareCheck />
            <span>Select All</span>
        </Button>

        <!-- Copy -->
        <Button v-if="!props.isTrash" type="button" variant="secondary" size="sm" :disabled="props.clipboardProcessing" @click="emit('copy')">
            <Copy />
            <span>Copy</span>
        </Button>

        <Button v-if="!props.isTrash" type="button" variant="secondary" size="sm" title="Download ZIP" aria-label="Download ZIP" @click.exact="emit('download')">
            <Download />
            <span>Download ZIP</span>
        </Button>

        <ButtonGroup v-if="props.isTrash">

            <Button type="button" variant="secondary" size="sm" :disabled="props.processing.restore || props.processing.purge" title="Restore" aria-label="Restore" @click.exact="emit('restore')">
                <RotateCcw />
                <span>Restore</span>
            </Button>

            <Button type="button" variant="destructive" size="sm" :disabled="props.processing.restore || props.processing.purge" title="Delete permanently" aria-label="Delete permanently" @click.exact="emit('purge')">
                <Trash2 />
                <span>Delete permanently</span>
            </Button>
        </ButtonGroup>

        <ButtonGroup v-else>

            <Button type="button" variant="destructive" size="sm" :disabled="props.processing.delete" title="Move to Trash" aria-label="Move to Trash" @click.exact="emit('delete')">
                <Trash2 />
                <span class="sm:not-sr-only">Move to Trash</span>
            </Button>
        </ButtonGroup>

        <Button type="button" variant="ghost" size="icon-sm" title="Clear Selection" aria-label="Clear Selection" @click.exact="emit('clear')">
            <X />
            <span class="sr-only">Clear Selection</span>
        </Button>
    </div>
</template>

<style></style>
