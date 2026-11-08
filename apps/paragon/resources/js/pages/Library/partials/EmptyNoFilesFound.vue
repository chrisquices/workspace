<script setup lang="ts">
import {Search} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';

// region --- Empty No Files Found ---------------------------------------------------------------------------------------------------------

const props = defineProps<{
  search: string;
  hasFileTypeFilter: boolean;
  canClearSearch: boolean;
  clearSearch: () => void;
}>();

// endregion
</script>

<template>

  <!-- No files found -->
  <Empty>
    <EmptyHeader>
      <EmptyMedia>
        <Search class="size-10"/>
      </EmptyMedia>
        <EmptyTitle>No files found</EmptyTitle>
        <EmptyDescription>{{ props.search && !props.hasFileTypeFilter ? `Nothing matches “${props.search}” in this folder.` : 'No files match the current filters.' }}</EmptyDescription>
    </EmptyHeader>

    <EmptyContent v-if="props.canClearSearch">

      <!-- Clear search -->
        <Button type="button" variant="secondary" size="default" @click="props.clearSearch">
        Clear search
      </Button>
    </EmptyContent>
  </Empty>
</template>
