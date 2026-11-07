<script setup lang="ts">
import {Download, Files, FolderInput, Image, LibraryBig, Pencil, Plus, RotateCcw, Scan, Trash2} from '@lucide/vue';
import {ContextMenuGroup, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger} from 'workspace-packages/ui/context-menu';
import {Tree} from 'workspace-packages/ui/tree';
import {TruncateMiddle} from 'workspace-packages/ui/truncate-middle';
import {mediaIcons} from '@/lib/media';
import type {LibraryFolderNode, LibraryItem, LibraryResolution} from '@/types/library';

const props = defineProps<{
  contextItem: LibraryItem | null;
  selectedUids: string[];
  isTrash: boolean;
  currentFolder: string | null;
  movingFiles: boolean;
  moveFolderNodes: LibraryFolderNode[];
  expandedFolderUids: string[];
  trashActionProcessing: boolean;
  deleteFileProcessing: boolean;
  deleteMultipleFilesProcessing: boolean;
  showPreview: (item: LibraryItem) => void;
  openRenameDialog: (item: LibraryItem) => void;
  openNewFolder: () => void;
  moveContextItems: (node: {id: string}) => void;
  downloadFile: (item: LibraryItem, format: 'original' | `${LibraryResolution['value']}-${'source' | 'jpg'}`) => void;
  downloadArchive: (uids: string[]) => void;
  restoreFile: (uid: string) => void;
  confirmDeleteFile: (item: LibraryItem) => void;
  showDeleteMultipleFilesAlertDialog: () => void;
}>();

function confirmTrashDeletion(item: LibraryItem): void {
  if (props.selectedUids.length > 1 && props.selectedUids.includes(item.uid)) {
    props.showDeleteMultipleFilesAlertDialog();
    return;
  }

  props.confirmDeleteFile(item);
}
</script>

<template>
  <!-- Labels -->
  <ContextMenuLabelContainer v-if="props.contextItem">

    <!-- Label -->
    <ContextMenuLabel v-if="props.isTrash || !props.selectedUids.length">
      <component :is="mediaIcons[props.contextItem.type]"/>

      <!-- File name -->
      <TruncateMiddle>{{ props.contextItem.name }}</TruncateMiddle>
    </ContextMenuLabel>

    <!-- Label -->
    <ContextMenuLabel v-else>
      <Files/>
      Selected ({{ props.selectedUids.length }}) files
    </ContextMenuLabel>

  </ContextMenuLabelContainer>

  <!-- Labels -->
  <ContextMenuLabelContainer v-if="!props.contextItem">

    <!-- Label -->
    <ContextMenuLabel>
      <LibraryBig/>
      {{ props.isTrash ? 'Trash' : 'Library Actions' }}
    </ContextMenuLabel>
  </ContextMenuLabelContainer>

  <!-- Preview -->
  <ContextMenuItem v-if="props.contextItem && props.contextItem.type !== 'folder' && props.selectedUids.length <= 1" @select="props.showPreview(props.contextItem)">
    <Scan/>
    Preview
  </ContextMenuItem>

  <template v-if="props.isTrash">
    <ContextMenuItem v-if="props.contextItem" :disabled="props.trashActionProcessing" @select="props.restoreFile(props.contextItem.uid)">
      <RotateCcw/>
      Restore
    </ContextMenuItem>
    <ContextMenuItem v-if="props.contextItem" :disabled="props.trashActionProcessing" @select="confirmTrashDeletion(props.contextItem)">
      <Trash2/>
      Delete permanently
    </ContextMenuItem>
  </template>

  <template v-else>
    <!-- Rename -->
    <ContextMenuItem v-if="props.contextItem && !props.selectedUids.length" @select="props.openRenameDialog(props.contextItem)">
      <Pencil/>
      Rename
    </ContextMenuItem>

    <!-- Move to -->
    <ContextMenuSub v-if="props.contextItem">
      <ContextMenuSubTrigger :disabled="props.movingFiles">
        <FolderInput/>
        Move to
      </ContextMenuSubTrigger>

      <!-- Destination folders -->
      <ContextMenuSubContent class="w-72 max-h-80 overflow-y-auto" @keydown.left.stop @keydown.right.stop @keydown.up.stop @keydown.down.stop @keydown.home.stop @keydown.end.stop>

        <!-- Folder tree -->
        <Tree :data="props.moveFolderNodes" :default-expanded-ids="props.expandedFolderUids" :selected-id="props.currentFolder ?? '/'" @activate="props.moveContextItems">
        </Tree>
      </ContextMenuSubContent>
    </ContextMenuSub>

    <!-- Download -->
    <ContextMenuSub v-if="props.contextItem && props.contextItem.type !== 'folder' && !props.selectedUids.length">
      <ContextMenuSubTrigger>
        <Download/>
        Download
      </ContextMenuSubTrigger>

      <!-- Download Menu -->
      <ContextMenuSubContent class="w-80">

        <!-- Download Menu - Source -->
        <ContextMenuItem @select="props.downloadFile(props.contextItem, 'original')">
          <component :is="mediaIcons[props.contextItem.type]"/>
          Source
          <template v-if="props.contextItem.dimensions">
            &nbsp; · &nbsp;
            {{ props.contextItem.dimensions }}
          </template>
          &nbsp; · &nbsp;
          {{ props.contextItem.extension.toUpperCase() }}
        </ContextMenuItem>

        <!-- Separator -->
        <ContextMenuSeparator v-if="props.contextItem.resolutions.length"/>

        <!-- Download Menu - Variants -->
        <ContextMenuItem v-for="resolution in props.contextItem.resolutions" :key="`${resolution.value}-source`"
                         @select="props.downloadFile(props.contextItem, `${resolution.value}-source`)">
          <Image/>
          {{ resolution.value.toUpperCase() }}
          &nbsp; · &nbsp;
          {{ resolution.width }} × {{ resolution.height }}
          &nbsp; · &nbsp;
          {{ props.contextItem.extension.toUpperCase() }}
        </ContextMenuItem>

        <ContextMenuGroup v-if="props.contextItem.resolutions.length && !['jpg', 'jpeg'].includes(props.contextItem.extension.toLowerCase())">

          <!-- Separator -->
          <ContextMenuSeparator/>

          <!-- Label -->
          <ContextMenuLabel>
            <Image/>
            JPG variants for max compatibility
          </ContextMenuLabel>

          <!-- Context Menu Item -->
          <ContextMenuItem v-for="resolution in props.contextItem.resolutions"
                           :key="`${resolution.value}-jpg`" @select="props.downloadFile(props.contextItem, `${resolution.value}-jpg`)">
            <Image/>
            {{ resolution.value.toUpperCase() }}
            &nbsp; · &nbsp;
            {{ resolution.width }} × {{ resolution.height }}
            &nbsp; · &nbsp;
            JPG
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuSubContent>
    </ContextMenuSub>

    <!-- Download ZIP -->
    <ContextMenuItem v-if="props.contextItem && (props.selectedUids.length || props.contextItem.type === 'folder')" @select="props.downloadArchive(props.selectedUids.length ? props.selectedUids : [props.contextItem.uid])">
      <Download/>
      Download ({{ props.selectedUids.length || 1 }})
    </ContextMenuItem>

    <!-- Move to Trash -->
    <ContextMenuItem v-if="props.contextItem && !props.selectedUids.length" :disabled="props.deleteFileProcessing" @select="props.confirmDeleteFile(props.contextItem)">
      <Trash2/>
      Move to Trash
    </ContextMenuItem>

    <!-- Move to Trash -->
    <ContextMenuItem v-if="props.contextItem && props.selectedUids.length" :disabled="props.deleteMultipleFilesProcessing" @select="props.showDeleteMultipleFilesAlertDialog()">
      <Trash2/>
      Move to Trash ({{ props.selectedUids.length }})
    </ContextMenuItem>

    <!-- New Folder -->
    <ContextMenuItem v-if="!props.contextItem" @select="props.openNewFolder">
      <Plus/>
      New Folder
    </ContextMenuItem>
  </template>
</template>
