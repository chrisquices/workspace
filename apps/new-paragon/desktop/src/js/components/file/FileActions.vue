<script setup lang="ts">
import ActionOpenFolder from "@/components/blocks/actions/ActionOpenFolder.vue";
import ActionOpenInParagonAgent from "@/components/blocks/actions/ActionOpenInParagonAgent.vue";
import ActionOpenPreview from "@/components/blocks/actions/ActionOpenPreview.vue";
import ActionRename from "@/components/blocks/actions/ActionRename.vue";
import ActionDownload from "@/components/blocks/actions/ActionDownload.vue";
import ActionDelete from "@/components/blocks/actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/blocks/actions/ActionDeletePermanently.vue";
import type { SpaceItem } from "@/pages/Spaces/space-browser";

const props = defineProps<{
    selectedFile: SpaceItem
    isTrash: boolean
    preview: boolean
}>();

const emit = defineEmits<{
    open: [file: SpaceItem]
    openInParagonAgent: [file: SpaceItem]
    rename: [file: SpaceItem]
    download: [file: SpaceItem]
    delete: []
}>();
</script>

<template>
    <div class="grid auto-cols-fr grid-flow-col gap-2">

        <!-- Open Folder -->
        <ActionOpenFolder
            v-if="props.selectedFile.type === 'folder'"
            ref="actionOpenFolder"
            key="action-open-folder"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Open Folder"
            :tooltip="true"
            :disabled="props.isTrash"
            @trigger="emit('open', props.selectedFile)" />

        <!-- Open Preview -->
        <ActionOpenPreview
            v-if="!props.preview && props.selectedFile.type !== 'folder'"
            ref="actionOpenPreview"
            key="action-open-preview"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Open Preview"
            :tooltip="true"
            @trigger="emit('open', props.selectedFile)" />

        <!-- Rename -->
        <ActionRename
            ref="actionRename"
            key="action-rename"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Rename"
            :tooltip="true"
            @trigger="emit('rename', props.selectedFile)" />

        <!-- Open in Paragon Agent -->
        <ActionOpenInParagonAgent
            ref="actionOpenInParagonAgent"
            key="action-open-in-paragon-agent"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Open in Paragon Agent"
            :tooltip="true"
            disabled
            @trigger="emit('openInParagonAgent', props.selectedFile)" />

        <!-- Download -->
        <ActionDownload
            ref="actionDownload"
            key="action-download"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Download"
            :tooltip="true"
            disabled
            @trigger="emit('download', props.selectedFile)" />

        <!-- Delete -->
        <ActionDelete
            v-if="!props.isTrash"
            ref="actionDelete"
            key="action-delete"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Delete"
            :tooltip="true"
            @trigger="emit('delete')" />

        <!-- Delete Permanently -->
        <ActionDeletePermanently
            v-if="props.isTrash"
            ref="actionDeletePermanently"
            key="action-delete-permanently"
            type="button"
            variant="secondary"
            size="icon"
            class="w-full"
            title="Delete Permanently"
            :tooltip="true"
            @trigger="emit('delete')" />
    </div>
</template>

<style></style>
