<script setup lang="ts">
import { ClipboardPaste, FolderInput, Folder, FolderPlus, FolderUp, Upload } from "@lucide/vue";
import { ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer } from "workspace-packages/ui/context-menu";

const props = defineProps<{
    folderName: string;
    isTrash: boolean;
    uploadDisabled: boolean;
    clipboardCount: number;
    clipboardProcessing: boolean;
}>();

const emit = defineEmits<{
    "new-folder": [];
    paste: [];
    move: [];
    "upload-files": [];
    "upload-folder": [];
}>();
</script>

<template>
    <ContextMenuContent class="w-64" @close-auto-focus.prevent>
        <ContextMenuLabelContainer>
            <ContextMenuLabel>
                <Folder />
                <span class="truncate">{{ props.folderName }}</span>
            </ContextMenuLabel>
        </ContextMenuLabelContainer>

        <!-- Paste copies -->
        <ContextMenuItem v-if="props.clipboardCount" :disabled="props.isTrash || props.clipboardProcessing" @select="emit('paste')">
            <ClipboardPaste />
            <span>Paste copies</span>
        </ContextMenuItem>

        <!-- Move here -->
        <ContextMenuItem v-if="props.clipboardCount" :disabled="props.isTrash || props.clipboardProcessing" @select="emit('move')">
            <FolderInput />
            <span>Move here</span>
        </ContextMenuItem>

        <ContextMenuItem :disabled="props.isTrash" @select="emit('new-folder')">
            <FolderPlus />
            <span>New Folder</span>
        </ContextMenuItem>
        <ContextMenuItem :disabled="props.isTrash || props.uploadDisabled" @select="emit('upload-files')">
            <Upload />
            <span>Upload Files</span>
        </ContextMenuItem>
        <ContextMenuItem :disabled="props.isTrash || props.uploadDisabled" @select="emit('upload-folder')">
            <FolderUp />
            <span>Upload Folder</span>
        </ContextMenuItem>
    </ContextMenuContent>
</template>
