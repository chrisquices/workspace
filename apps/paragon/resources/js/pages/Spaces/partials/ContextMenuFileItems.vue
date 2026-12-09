<script setup lang="ts">
import { Copy, Download, Files, Hash, Image, Pencil, RotateCcw, Scan, Tags, Trash2 } from "@lucide/vue";
import { ContextMenuContent, ContextMenuLabelContainer, ContextMenuLabel, ContextMenuItem, ContextMenuSeparator, ContextMenuSub, ContextMenuSubTrigger, ContextMenuSubContent } from "workspace-packages/ui/context-menu";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { mediaIcons } from "@/lib/media";
import type { DownloadFormat, SpaceFolderMenuItem, SpaceItem } from "@/types/space";

const props = defineProps<{
    item: SpaceItem | SpaceFolderMenuItem
    selectedUids: string[]
    isTrash: boolean
    clipboardProcessing: boolean
    processingRename: boolean
    processingDeleteFile: boolean
    processingDeleteFiles: boolean
    processingRestore: boolean
    processingPurgeFile: boolean
    processingPurgeFiles: boolean
}>();

const emit = defineEmits<{
    "open-file-viewer": [uid: string]
    "generate-tags": [uid: string]
    "save-hash": [uid: string]
    "copy": [uids: string[]]
    "close-auto-focus": [event: Event]
    "rename": [item: SpaceItem | SpaceFolderMenuItem]
    "download": [file: { uid: string, format: DownloadFormat }]
    "download-zip": [uids: string[]]
    "delete-file": [item: Pick<SpaceItem, "uid" | "name">]
    "delete-files": [files: { uids: string[] }]
    "restore": [uids: string[]]
    "purge-file": [item: Pick<SpaceItem, "uid" | "name">]
    "purge-files": [files: { uids: string[] }]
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

        <!-- Download ZIP -->
        <ContextMenuItem v-if="props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid) && !props.isTrash" @select="emit('download-zip', props.selectedUids)">
            <Download />
            <span>Download ZIP</span>
        </ContextMenuItem>

        <!-- Download ZIP -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && !props.isTrash && props.item.type === 'folder'" @select="emit('download-zip', [props.item.uid])">
            <Download />
            <span>Download ZIP</span>
        </ContextMenuItem>

        <!-- Restore -->
        <ContextMenuItem v-if="props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid) && props.isTrash" :disabled="props.processingRestore || props.processingPurgeFiles" @select="emit('restore', props.selectedUids)">
            <RotateCcw />
            <span>Restore</span>
        </ContextMenuItem>

        <!-- Restore -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && props.isTrash" :disabled="props.processingRestore || props.processingPurgeFile" @select="emit('restore', [props.item.uid])">
            <RotateCcw />
            <span>Restore</span>
        </ContextMenuItem>

        <!-- Delete permanently -->
        <ContextMenuItem v-if="props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid) && props.isTrash" :disabled="props.processingRestore || props.processingPurgeFiles" @select="emit('purge-files', {uids: [...props.selectedUids]})">
            <Trash2 />
            <span>Delete permanently</span>
        </ContextMenuItem>

        <!-- Delete permanently -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && props.isTrash" :disabled="props.processingRestore || props.processingPurgeFile" @select="emit('purge-file', {uid: props.item.uid, name: props.item.name})">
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

        <!-- Download -->
        <ContextMenuSub v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && !props.isTrash && props.item.type !== 'folder' && 'extension' in props.item">
            <ContextMenuSubTrigger>
                <Download />
                <span>Download</span>
            </ContextMenuSubTrigger>

            <ContextMenuSubContent class="w-64">

                <!-- Source -->
                <ContextMenuItem @select="emit('download', {uid: props.item.uid, format: 'original'})">
                    <span class="sr-only">Source</span>
                    <component :is="mediaIcons[props.item.type]" />
                    <span>Source · {{ props.item.extension }}</span>
                    <span class="ml-auto text-xs text-foreground-muted">{{ props.item.sizeFormatted }}</span>
                </ContextMenuItem>

                <!-- Separator -->
                <ContextMenuSeparator v-if="props.item.resolutions.length" />

                <!-- Source variant -->
                <ContextMenuItem v-for="resolution in props.item.resolutions" :key="`${resolution.value}-source`" @select="emit('download', {uid: props.item.uid, format: `${resolution.value}-source`})">
                    <Image />
                    <span class="sr-only">Source variant</span>
                    <span>{{ resolution.value }} · {{ resolution.width }} × {{ resolution.height }} · {{ props.item.extension }}</span>
                </ContextMenuItem>

                <!-- Separator -->
                <template v-if="props.item.resolutions.length && !['jpg', 'jpeg'].includes(props.item.extension.toLowerCase())">
                    <ContextMenuSeparator />

                    <!-- Label -->
                    <ContextMenuLabel>
                        <Image />
                        <span>JPG variants</span>
                    </ContextMenuLabel>

                    <!-- JPG variant -->
                    <ContextMenuItem v-for="resolution in props.item.resolutions" :key="`${resolution.value}-jpg`" @select="emit('download', {uid: props.item.uid, format: `${resolution.value}-jpg`})">
                        <Image />
                        <span class="sr-only">JPG variant</span>
                        <span>{{ resolution.value }} · {{ resolution.width }} × {{ resolution.height }} · JPG</span>
                    </ContextMenuItem>
                </template>
            </ContextMenuSubContent>
        </ContextMenuSub>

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
