<script setup lang="ts">
import { ClipboardPaste, FolderInput, Folder, FolderPlus, Upload } from "@lucide/vue";
import { ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer } from "workspace-packages/ui/context-menu";
import type { SpaceFileActions } from "@/types/space";

const props = defineProps<{
    folderName: string
    isTrash: boolean
    fileActions: Pick<SpaceFileActions, "uploadFiles" | "newFolder">
    searching: boolean
    hasCollection: boolean
    clipboardCount: number
    clipboardProcessing: boolean
}>();

const emit = defineEmits<{
    paste: []
    move: []
}>();
</script>

<template>
    <ContextMenuContent class="w-64" @close-auto-focus.prevent>

        <!-- Labels -->
        <ContextMenuLabelContainer>

            <!-- Label -->
            <ContextMenuLabel>
                <Folder />
                <span class="truncate">{{ props.folderName }}</span>
            </ContextMenuLabel>
        </ContextMenuLabelContainer>

        <!-- Paste -->
        <ContextMenuItem v-if="props.clipboardCount" :disabled="props.isTrash || !props.hasCollection || props.clipboardProcessing" @select="emit('paste')">
            <ClipboardPaste />
            <span class="sr-only">Paste</span>
            <span>Paste {{ props.clipboardCount }} {{ props.clipboardCount === 1 ? 'item' : 'items' }}</span>
        </ContextMenuItem>

        <!-- Move here -->
        <ContextMenuItem v-if="props.clipboardCount" :disabled="props.isTrash || !props.hasCollection || props.clipboardProcessing" @select="emit('move')">
            <FolderInput />
            <span class="sr-only">Move here</span>
            <span>Move {{ props.clipboardCount }} {{ props.clipboardCount === 1 ? 'item' : 'items' }} here</span>
        </ContextMenuItem>

        <!-- New Folder -->
        <ContextMenuItem :disabled="props.fileActions.newFolder.disabled || props.isTrash || !props.hasCollection" @select="props.fileActions.newFolder.run()">
            <FolderPlus />
            <span>New Folder</span>
        </ContextMenuItem>

        <!-- Upload Files -->
        <ContextMenuItem :disabled="props.isTrash || props.searching || props.fileActions.uploadFiles.disabled" @select="props.fileActions.uploadFiles.run()">
            <Upload />
            <span>Upload Files</span>
        </ContextMenuItem>
    </ContextMenuContent>
</template>

<style></style>
