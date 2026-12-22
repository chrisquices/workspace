<script setup lang="ts">
import { files, useSpaceActions } from "@/lib/file-actions";
import { computed } from "vue";
import { Files } from "@lucide/vue";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import { mediaIcons } from "@/lib/media";
import type { SpaceItem } from "../space-browser";
import { ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator } from "@/components/primitives/context-menu";
import ActionOpenFolder from "@/components/blocks/actions/ActionOpenFolder.vue";
import ActionOpenPreview from "@/components/blocks/actions/ActionOpenPreview.vue";
import ActionRename from "@/components/blocks/actions/ActionRename.vue";
import ActionCopy from "@/components/blocks/actions/ActionCopy.vue";
import ActionPasteHere from "@/components/blocks/actions/ActionPasteHere.vue";
import ActionDownload from "@/components/blocks/actions/ActionDownload.vue";
import ActionGenerateTags from "@/components/blocks/actions/ActionGenerateTags.vue";
import ActionSaveHash from "@/components/blocks/actions/ActionSaveHash.vue";
import ActionDelete from "@/components/blocks/actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/blocks/actions/ActionDeletePermanently.vue";

const props = defineProps<{
    item: SpaceItem
    targets: string[]
    isTrash: boolean
}>();

const emit = defineEmits<{
    open: []
}>();

const multiple = computed(() => props.targets.length > 1);

const actions = useSpaceActions();
</script>

<template>
    <ContextMenuContent @close-auto-focus.prevent>

        <!-- Labels -->
        <ContextMenuLabelContainer>

            <!-- Label -->
            <ContextMenuLabel v-if="multiple">
                <Files />
                <span>{{ props.targets.length }} selected items</span>
            </ContextMenuLabel>

            <!-- Label -->
            <ContextMenuLabel v-if="!multiple">
                <component :is="mediaIcons[props.item.type]" />
                <TruncateMiddle>{{ props.item.name }}</TruncateMiddle>
            </ContextMenuLabel>
        </ContextMenuLabelContainer>

        <!-- Separator -->
        <ContextMenuSeparator />

        <ContextMenuIconRow
            ref="contextMenuIconRow"
            :key="`context-menu-icon-row-${props.item.uid}`">

            <!-- Open Folder -->
            <ActionOpenFolder
                v-if="props.item.type === 'folder' && !multiple"
                ref="actionOpenFolder"
                :key="`action-open-folder-${props.item.uid}`"
                type="contextMenuItem"
                title="Open Folder"
                :tooltip="true"
                :disabled="props.isTrash"
                @trigger="emit('open')" />

            <!-- Open Preview -->
            <ActionOpenPreview
                v-if="props.item.type !== 'folder' && !multiple"
                ref="actionOpenPreview"
                :key="`action-open-preview-${props.item.uid}`"
                type="contextMenuItem"
                title="Open Preview"
                :tooltip="true"
                @trigger="emit('open')" />

            <!-- Rename -->
            <ActionRename
                v-if="!multiple"
                ref="actionRename"
                :key="`action-rename-${props.item.uid}`"
                type="contextMenuItem"
                title="Rename"
                aria-label="Rename"
                :tooltip="true"
                :disabled="actions.processing"
                @trigger="actions.rename(props.item.uid, props.item.type)" />

            <!-- Copy -->
            <ActionCopy
                v-if="!props.isTrash"
                ref="actionCopy"
                :key="`action-copy-${props.item.uid}`"
                type="contextMenuItem"
                title="Copy"
                aria-label="Copy"
                :tooltip="true"
                :disabled="actions.processing"
                @trigger="actions.copy(props.targets)" />

            <!-- Paste Here -->
            <ActionPasteHere
                ref="actionPasteHere"
                :key="`action-paste-here-${props.item.uid}`"
                type="contextMenuItem"
                :title="props.item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                :aria-label="props.item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                :tooltip="true"
                :disabled="props.item.type === 'folder' ? !actions.canPasteInto(props.item.uid) : !actions.canPasteHere"
                @trigger="props.item.type === 'folder' ? actions.pasteInto(props.item.uid) : actions.pasteHere()" />

            <!-- Download -->
            <ActionDownload
                v-if="!props.isTrash"
                ref="actionDownload"
                :key="`action-download-${props.item.uid}`"
                type="contextMenuItem"
                title="Download"
                aria-label="Download"
                :tooltip="true"
                :disabled="files.downloading"
                @trigger="actions.download(props.targets)" />
        </ContextMenuIconRow>

        <!-- Separator -->
        <ContextMenuSeparator />

        <!-- Generate Tags -->
        <ActionGenerateTags
            v-if="!props.isTrash && (props.item.type === 'image' || props.item.type === 'video') && !multiple"
            ref="actionGenerateTags"
            :key="`action-generate-tags-${props.item.uid}`"
            type="contextMenuItem"
            title="Generate Tags"
            aria-label="Generate Tags"
            :tooltip="false"
            :disabled="!props.item.recordId || files.generating.has(props.item.recordId)"
            @trigger="files.analyze('generate', props.item.recordId)" />

        <!-- Save Hash -->
        <ActionSaveHash
            v-if="!props.isTrash && props.item.type !== 'folder' && !multiple"
            ref="actionSaveHash"
            :key="`action-save-hash-${props.item.uid}`"
            type="contextMenuItem"
            title="Save Hash"
            aria-label="Save Hash"
            :tooltip="false"
            :disabled="!props.item.recordId || files.hashing.has(props.item.recordId)"
            @trigger="files.analyze('hash', props.item.recordId)" />

        <!-- Delete -->
        <ActionDelete
            v-if="!props.isTrash"
            ref="actionDelete"
            :key="`action-delete-${props.item.uid}`"
            type="contextMenuItem"
            title="Delete"
            aria-label="Delete"
            :tooltip="false"
            :disabled="actions.processing"
            @trigger="actions.remove(props.targets)" />

        <!-- Delete Permanently -->
        <ActionDeletePermanently
            v-if="props.isTrash"
            ref="actionDeletePermanently"
            :key="`action-delete-permanently-${props.item.uid}`"
            type="contextMenuItem"
            title="Delete Permanently"
            aria-label="Delete Permanently"
            :tooltip="false"
            disabled />
    </ContextMenuContent>
</template>

<style></style>
