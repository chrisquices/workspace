<script setup lang="ts">
import {FileUp, FolderPlus, FolderUp, Plus} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';

const props = defineProps<{disabled?: boolean}>();

// region --- Events -----------------------------------------------------------------------------------------------------------------------
const emit = defineEmits<{
  newFolder: [];
  uploadFiles: [];
  uploadFolder: [];
}>();

// endregion
</script>

<template>

  <!-- Library actions -->
  <DropdownMenu>
    <DropdownMenuTrigger as-child :disabled="props.disabled">

      <!-- New -->
      <Button type="button" variant="ghost" size="icon" :disabled="props.disabled">
        <Plus/>
      </Button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end">

      <!-- New Folder -->
      <DropdownMenuItem @select="emit('newFolder')">
        <FolderPlus/>
        New Folder
      </DropdownMenuItem>

      <!-- Upload File -->
      <DropdownMenuItem @select="emit('uploadFiles')">
        <FileUp/>
        Upload File
      </DropdownMenuItem>

      <!-- Upload Folder -->
      <DropdownMenuItem @select="emit('uploadFolder')">
        <FolderUp/>
        Upload Folder
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
