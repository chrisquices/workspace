<script setup lang="ts">
import {Image, Plus, Trash2, Upload} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';

// region --- Empty Space ----------------------------------------------------------------------------------------------------------------

const props = defineProps<{
  isTrash: boolean;
  currentFolder: string | null;
  openNewFolder: () => void;
  openFilePicker: () => void;
}>();

// endregion
</script>

<template>

  <!-- Empty space -->
  <Empty>
    <EmptyHeader>
      <EmptyMedia>
        <Trash2 v-if="props.isTrash" class="size-10"/>
        <Image v-else class="size-10"/>
      </EmptyMedia>
        <EmptyTitle>{{ props.isTrash ? 'Trash is empty' : props.currentFolder ? 'The folder is empty' : 'The space is empty' }}</EmptyTitle>
        <EmptyDescription v-if="!props.isTrash">Upload files to get started</EmptyDescription>
    </EmptyHeader>

    <EmptyContent v-if="!props.isTrash" class="max-w-none flex-row justify-center">

      <!-- New Folder -->
      <Button type="button" variant="primary" size="default" @click="props.openNewFolder">
        <Plus/>
        New Folder
      </Button>

      <!-- Upload Files -->
      <Button type="button" variant="primary" size="default" @click="props.openFilePicker">
        <Upload/>
        Upload Files
      </Button>
    </EmptyContent>
  </Empty>
</template>
