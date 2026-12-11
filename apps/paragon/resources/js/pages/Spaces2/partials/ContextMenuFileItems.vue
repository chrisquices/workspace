<script setup lang="ts">
import { Copy, Download, Files, Hash, Pencil, Scan, Tags, Trash2 } from "@lucide/vue";
import { ContextMenuContent, ContextMenuLabelContainer, ContextMenuLabel, ContextMenuItem } from "workspace-packages/ui/context-menu";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { mediaIcons } from "@/lib/media";
import type { SpaceFolderMenuItem, SpaceItem } from "@/types/space";

const props = defineProps<{
    item: SpaceItem | SpaceFolderMenuItem
    selectedUids: string[]
    isTrash: boolean
    clipboardProcessing: boolean
    processingRename: boolean
    processingDeleteFile: boolean
    processingDeleteFiles: boolean
    processingDeleteFilePermanently: boolean
    processingDeleteFilesPermanently: boolean
}>();

const emit = defineEmits<{
    "open-file-viewer": [uid: string]
    "generate-tags": [uid: string]
    "save-hash": [uid: string]
    "copy": [uids: string[]]
    "close-auto-focus": [event: Event]
    "rename": [item: SpaceItem | SpaceFolderMenuItem]
    "download": [target: SpaceItem | SpaceFolderMenuItem | string[]]
    "delete-file": [item: Pick<SpaceItem, "uid" | "name">]
    "delete-files": [files: { uids: string[] }]
    "delete-file-permanently": [item: Pick<SpaceItem, "uid" | "name">]
    "delete-files-permanently": [files: { uids: string[] }]
}>();
</script>

<template>
    <ContextMenuContent class="w-64" @close-auto-focus="emit('close-auto-focus', $event)">

        <!-- Labels -->
        <ContextMenuLabelContainer>

            <!-- Label -->
            <ContextMenuLabel v-if="props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)">
                <Files />
                <span>{{ props.selectedUids.length }} selected items</span>
            </ContextMenuLabel>

            <!-- Label -->
            <ContextMenuLabel v-else>
                <component :is="mediaIcons[props.item.type]" />
                <TruncateMiddle>{{ props.item.name }}</TruncateMiddle>
            </ContextMenuLabel>
        </ContextMenuLabelContainer>

        <!-- Copy -->
        <ContextMenuItem v-if="!props.isTrash" :disabled="props.clipboardProcessing" @select="emit('copy', props.selectedUids.includes(props.item.uid) ? props.selectedUids : [props.item.uid])">
            <Copy />
            <span>Copy</span>
        </ContextMenuItem>

        <!-- Download -->
        <ContextMenuItem v-if="!props.isTrash" @select="emit('download', props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid) ? props.selectedUids : props.item)">
            <Download />
            <span>Download</span>
        </ContextMenuItem>

        <!-- Delete permanently -->
        <ContextMenuItem v-if="props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid) && props.isTrash" :disabled="props.processingDeleteFilesPermanently" @select="emit('delete-files-permanently', {uids: [...props.selectedUids]})">
            <Trash2 />
            <span>Delete permanently</span>
        </ContextMenuItem>

        <!-- Delete permanently -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && props.isTrash" :disabled="props.processingDeleteFilePermanently" @select="emit('delete-file-permanently', {uid: props.item.uid, name: props.item.name})">
            <Trash2 />
            <span>Delete permanently</span>
        </ContextMenuItem>

        <!-- Open in File Viewer -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && props.item.type !== 'folder'" @select="emit('open-file-viewer', props.item.uid)">
            <Scan />
            <span>Open in File Viewer</span>
        </ContextMenuItem>

        <!-- Generate Tags -->
        <ContextMenuItem v-if="!props.isTrash && 'tagStatus' in props.item && (props.item.type === 'image' || props.item.type === 'video') && !(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid))" :disabled="props.item.tagStatus === 'queued' || props.item.tagStatus === 'generating'" @select="emit('generate-tags', props.item.uid)">
            <Tags />
            <span>Generate Tags</span>
        </ContextMenuItem>

        <!-- Save Hash -->
        <ContextMenuItem v-if="!props.isTrash && props.item.type !== 'folder' && !(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid))" @select="emit('save-hash', props.item.uid)">
            <Hash />
            <span>Save Hash</span>
        </ContextMenuItem>

        <!-- Rename -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid))" :disabled="props.processingRename" @select="emit('rename', props.item)">
            <Pencil />
            <span>Rename</span>
        </ContextMenuItem>

        <!-- Move to Trash -->
        <ContextMenuItem v-if="props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid) && !props.isTrash" :disabled="props.processingDeleteFiles" @select="emit('delete-files', {uids: [...props.selectedUids]})">
            <Trash2 />
            <span>Move to Trash</span>
        </ContextMenuItem>

        <!-- Move to Trash -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && !props.isTrash" :disabled="props.processingDeleteFile" @select="emit('delete-file', {uid: props.item.uid, name: props.item.name})">
            <Trash2 />
            <span>Move to Trash</span>
        </ContextMenuItem>
    </ContextMenuContent>
</template>

<style></style>
