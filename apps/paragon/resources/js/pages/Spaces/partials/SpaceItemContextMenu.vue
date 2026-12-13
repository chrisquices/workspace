<script setup lang="ts">
import { computed } from "vue";
import { Files } from "@lucide/vue";
import { router } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { generateTags, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { mediaIcons } from "@/lib/media";
import { download, type ParagonClipboard } from "@/lib/paragon";
import { blockedHotkeys } from "@/pages/Spaces/space-navigation";
import type { SpaceItem } from "@/types/space";
import { ContextMenu, ContextMenuContent, ContextMenuIconRow, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import ActionOpenFolder from "@/components/Actions/ActionOpenFolder.vue";
import ActionOpenPreview from "@/components/Actions/ActionOpenPreview.vue";
import ActionRename from "@/components/Actions/ActionRename.vue";
import ActionCopy from "@/components/Actions/ActionCopy.vue";
import ActionPasteHere from "@/components/Actions/ActionPasteHere.vue";
import ActionDownload from "@/components/Actions/ActionDownload.vue";
import ActionGenerateTags from "@/components/Actions/ActionGenerateTags.vue";
import ActionSaveHash from "@/components/Actions/ActionSaveHash.vue";
import ActionDelete from "@/components/Actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/Actions/ActionDeletePermanently.vue";

const props = defineProps<{
    item: SpaceItem
    targets: string[]
    clipboard: ParagonClipboard | null
    isTrash: boolean
}>();

const emit = defineEmits<{
    open: []
    rename: []
    delete: []
}>();

const multiple = computed(() => props.targets.length > 1);
</script>

<template>
    <ContextMenu>
        <ContextMenuTrigger as-child :disabled="!props.clipboard" @contextmenu.stop>
            <slot />
        </ContextMenuTrigger>

        <ContextMenuContent v-if="props.clipboard" :data-block-hotkeys="blockedHotkeys.overlay" @close-auto-focus.prevent>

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
                    @trigger="emit('rename')" />

                <!-- Copy -->
                <ActionCopy
                    v-if="!props.isTrash"
                    ref="actionCopy"
                    :key="`action-copy-${props.item.uid}`"
                    type="contextMenuItem"
                    title="Copy"
                    aria-label="Copy"
                    :tooltip="true"
                    :disabled="!props.clipboard?.canCopy"
                    @trigger="props.clipboard?.copy(props.targets)" />

                <!-- Paste here -->
                <ActionPasteHere
                    ref="actionPasteHere"
                    :key="`action-paste-here-${props.item.uid}`"
                    type="contextMenuItem"
                    :title="props.item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                    :aria-label="props.item.type === 'folder' ? 'Paste into folder' : 'Paste here'"
                    :tooltip="true"
                    :disabled="props.item.type === 'folder' ? !props.clipboard.canPasteInto(props.item.uid) : !props.clipboard.canPasteHere"
                    @trigger="props.item.type === 'folder' ? props.clipboard?.pasteInto(props.item.uid) : props.clipboard?.pasteHere()" />

                <!-- Download -->
                <ActionDownload
                    v-if="!props.isTrash"
                    ref="actionDownload"
                    :key="`action-download-${props.item.uid}`"
                    type="contextMenuItem"
                    title="Download"
                    aria-label="Download"
                    :tooltip="true"
                    @trigger="download(multiple ? props.targets : props.item)" />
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
                @trigger="router.visit(generateTags(props.item.uid), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })" />

            <!-- Save Hash -->
            <ActionSaveHash
                v-if="!props.isTrash && props.item.type !== 'folder' && !multiple"
                ref="actionSaveHash"
                :key="`action-save-hash-${props.item.uid}`"
                type="contextMenuItem"
                title="Save Hash"
                aria-label="Save Hash"
                :tooltip="false"
                @trigger="router.visit(saveHash(props.item.uid), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })" />

            <!-- Delete -->
            <ActionDelete
                v-if="!props.isTrash"
                ref="actionDelete"
                :key="`action-delete-${props.item.uid}`"
                type="contextMenuItem"
                title="Delete"
                aria-label="Delete"
                :tooltip="false"
                @trigger="emit('delete')" />

            <!-- Delete Permanently -->
            <ActionDeletePermanently
                v-if="props.isTrash"
                ref="actionDeletePermanently"
                :key="`action-delete-permanently-${props.item.uid}`"
                type="contextMenuItem"
                title="Delete Permanently"
                aria-label="Delete Permanently"
                :tooltip="false"
                @trigger="emit('delete')" />
        </ContextMenuContent>
    </ContextMenu>
</template>

<style></style>
