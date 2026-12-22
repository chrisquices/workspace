<script setup lang="ts">
import { FloatingActionBar } from "@/components/blocks/floating-action-bar";
import { files } from "@/lib/file-actions";
import { formatFileSize } from "@/lib/file-size";
import ActionSelectAll from "@/components/blocks/actions/ActionSelectAll.vue";
import ActionCopy from "@/components/blocks/actions/ActionCopy.vue";
import ActionDownload from "@/components/blocks/actions/ActionDownload.vue";
import ActionDelete from "@/components/blocks/actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/blocks/actions/ActionDeletePermanently.vue";
import ActionClearSelection from "@/components/blocks/actions/ActionClearSelection.vue";
import type { SpaceSelectionSummary } from "../space-grid";

const props = defineProps<{
    selectionSummary: SpaceSelectionSummary
    itemCount: number
    isTrash: boolean
    canCopy: boolean
}>();

const emit = defineEmits<{
    "select-all": []
    "copy": []
    "download": []
    "delete": []
    "clear": []
}>();
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" aria-label="Grid selection">
        <span class="whitespace-nowrap text-xs tabular-nums pl-1 pr-2" role="status">{{ props.selectionSummary.count }} of {{ props.itemCount }} selected · {{ formatFileSize(props.selectionSummary.bytes) }}</span>

        <!-- Select All -->
        <ActionSelectAll
            ref="actionSelectAll"
            key="action-select-all"
            type="button"
            variant="secondary"
            size="sm"
            title="Select All"
            :tooltip="false"
            :disabled="props.selectionSummary.count === props.itemCount"
            @trigger="emit('select-all')" />

        <!-- Copy -->
        <ActionCopy
            v-if="!props.isTrash"
            ref="actionCopy"
            key="action-copy"
            type="button"
            variant="secondary"
            size="sm"
            title="Copy"
            :tooltip="false"
            :disabled="!props.canCopy"
            @trigger="emit('copy')" />

        <!-- Download -->
        <ActionDownload
            v-if="!props.isTrash"
            ref="actionDownload"
            key="action-download"
            type="button"
            variant="secondary"
            size="sm"
            title="Download"
            :tooltip="false"
            :disabled="files.downloading"
            @trigger="emit('download')" />

        <!-- Delete -->
        <ActionDelete
            v-if="!props.isTrash"
            ref="actionDelete"
            key="action-delete"
            type="button"
            variant="destructive"
            size="sm"
            title="Delete"
            :tooltip="false"
            @trigger="emit('delete')" />

        <!-- Delete Permanently -->
        <ActionDeletePermanently
            v-if="props.isTrash"
            ref="actionDeletePermanently"
            key="action-delete-permanently"
            type="button"
            variant="destructive"
            size="sm"
            title="Delete Permanently"
            :tooltip="false"
            @trigger="emit('delete')" />

        <!-- Clear Selection -->
        <ActionClearSelection
            ref="actionClearSelection"
            key="action-clear-selection"
            type="button"
            variant="ghost"
            size="sm"
            title="Clear Selection"
            :tooltip="false"
            @trigger="emit('clear')" />
    </FloatingActionBar>
</template>

<style></style>
