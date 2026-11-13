<script setup lang="ts">
import { Download, Files, Image, Pencil, RotateCcw, Scan, Trash2 } from "@lucide/vue";
import { ContextMenuContent, ContextMenuLabelContainer, ContextMenuLabel, ContextMenuItem, ContextMenuSeparator, ContextMenuSub, ContextMenuSubTrigger, ContextMenuSubContent } from "workspace-packages/ui/context-menu";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { mediaIcons } from "@/lib/media";
import type { DownloadFormat, LibraryItem } from "@/types/library";

const props = defineProps<{
    item: LibraryItem
    selectedUids: string[]
    isTrash: boolean
    processingRename: boolean
    processingDeleteFile: boolean
    processingDeleteFiles: boolean
    processingRestore: boolean
    processingPurgeFile: boolean
    processingPurgeFiles: boolean
}>();

const emit = defineEmits<{
    "preview": [uid: string]
    "close-auto-focus": [event: Event]
    "rename": [item: Pick<LibraryItem, "uid" | "name">]
    "download": [file: { uid: string, format: DownloadFormat }]
    "download-zip": [uids: string[]]
    "delete-file": [item: Pick<LibraryItem, "uid" | "name">]
    "delete-files": [files: { uids: string[] }]
    "restore": [uids: string[]]
    "purge-file": [item: Pick<LibraryItem, "uid" | "name">]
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

        <!-- Preview -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && props.item.type !== 'folder'" @select="emit('preview', props.item.uid)">
            <Scan />
            <span>Preview</span>
        </ContextMenuItem>

        <!-- Rename -->
        <ContextMenuItem v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && !props.isTrash" :disabled="props.processingRename" @select="emit('rename', {uid: props.item.uid, name: props.item.name})">
            <Pencil />
            <span>Rename</span>
        </ContextMenuItem>

        <!-- Download -->
        <ContextMenuSub v-if="!(props.selectedUids.length > 1 && props.selectedUids.includes(props.item.uid)) && !props.isTrash && props.item.type !== 'folder'">
            <ContextMenuSubTrigger>
                <Download />
                <span>Download</span>
            </ContextMenuSubTrigger>

            <ContextMenuSubContent class="w-64">

                <!-- Source -->
                <ContextMenuItem @select="emit('download', {uid: props.item.uid, format: 'original'})">
                    <span class="sr-only">Source</span>
                    <component :is="mediaIcons[props.item.type]" />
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

                <template v-if="props.item.resolutions.length && !['jpg', 'jpeg'].includes(props.item.extension.toLowerCase())">

                    <!-- Separator -->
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
    </ContextMenuContent>
</template>

<style></style>
