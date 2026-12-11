<script setup lang="ts">
import { SquareCheck, X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { FloatingActionBar } from "@/components/FloatingActionBar";
import { formatFileSize } from "@/lib/file-size";
import ActionCopy from "@/pages/Spaces/partials/ActionCopy.vue";
import ActionDownload from "@/pages/Spaces/partials/ActionDownload.vue";
import ActionDelete from "@/pages/Spaces/partials/ActionDelete.vue";
import ActionDeletePermanently from "@/pages/Spaces/partials/ActionDeletePermanently.vue";

const props = defineProps<{
    selectionSummary: { count: number, bytes: number }
    itemCount: number
    isTrash: boolean
    clipboardProcessing: boolean
}>();

const emit = defineEmits<{
    "select-all": []
    "copy": []
    "download": []
    "delete": []
    "delete-permanently": []
    "clear": []
}>();
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" aria-label="Grid selection">
        <span class="text-xs tabular-nums  pl-1 pr-2" role="status">{{ props.selectionSummary.count }} of {{ props.itemCount }} selected · {{ formatFileSize(props.selectionSummary.bytes) }}</span>

        <!-- Select all -->
        <Button type="button" variant="secondary" size="sm" :disabled="props.selectionSummary.count === props.itemCount" @click.exact="emit('select-all')">
            <SquareCheck aria-hidden="true" />
            <span>Select all</span>
        </Button>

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
            :disabled="props.clipboardProcessing"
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
            @trigger="emit('delete-permanently')" />

        <!-- Clear selection -->
        <Button type="button" variant="ghost" size="sm" @click.exact="emit('clear')">
            <X aria-hidden="true" />
            <span>Clear selection</span>
        </Button>
    </FloatingActionBar>
</template>

<style></style>
