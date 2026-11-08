<script setup lang="ts">
import {computed, shallowRef} from 'vue';
import type {SelectionEngine} from 'workspace-packages/ui-engines/selection';
import {Avatar, AvatarFallback, AvatarImage} from 'workspace-packages/ui/avatar';
import {Checkbox} from 'workspace-packages/ui/checkbox';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from 'workspace-packages/ui/table';
import type {tableSizes} from 'workspace-packages/ui/table';
import FileName from '@/components/FileName.vue';
import {mediaIcons} from '@/lib/media';
import type {LibraryItem} from '@/types/library';

// region --- Item Table -------------------------------------------------------------------------------------------------------------------

type SortField = 'name' | 'type' | 'size' | 'created_at';
type SortDirection = 'asc' | 'desc';

const props = defineProps<{
  items: LibraryItem[];
  size: keyof typeof tableSizes;
  selection: SelectionEngine<string> | null;
  allSelected: boolean;
  selectedUids: string[];
  detailsUid: string | null;
  sortBy: SortField;
  sortDirection: SortDirection;
  updateSort: (field: SortField, direction: SortDirection) => void;
  activateItem: (index: number, event: MouseEvent) => void;
  showPreview: (item: LibraryItem) => void;
  showContextMenu: (item: LibraryItem) => void;
}>();

const body = shallowRef<InstanceType<typeof TableBody> | null>(null);
const element = computed(function () {
  return body.value?.$el as HTMLElement | undefined;
});

defineExpose({element: element});

function sortTableColumn(field: SortField): void {
  const direction = props.sortBy === field
    ? (props.sortDirection === 'asc' ? 'desc' : 'asc')
    : props.sortDirection;

  props.updateSort(field, direction);
}

function focusItemFromCheckbox(event: MouseEvent): void {
  if (!event.detail || !(event.currentTarget instanceof HTMLElement)) {
    return;
  }

  event.currentTarget.closest<HTMLElement>('[data-library-item]')?.focus({preventScroll: true});
}

// endregion
</script>

<template>

  <!-- Library files -->
  <Table>
    <TableHeader>
      <TableRow>

        <!-- Selection -->
        <TableHead :size="props.size" class="w-10">

          <!-- Select all -->
          <Checkbox :model-value="props.allSelected" @update:model-value="props.allSelected ? props.selection?.clear() : props.selection?.selectAll()"/>
        </TableHead>

        <!-- Name -->
          <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'name'" @click="sortTableColumn('name')">
          Name
        </TableHead>

        <!-- Type -->
          <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'type'" @click="sortTableColumn('type')">
          Type
        </TableHead>

        <!-- Size -->
          <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'size'" @click="sortTableColumn('size')">
          Size
        </TableHead>

        <!-- Created -->
          <TableHead :size="props.size" sortable :sort-direction="props.sortDirection" :sorted="props.sortBy === 'created_at'" @click="sortTableColumn('created_at')">
          Created
        </TableHead>
      </TableRow>
    </TableHeader>

    <TableBody ref="body" tabindex="0">

      <!-- Files -->
      <TableRow v-for="(item, index) in props.items" :key="item.uid" :data-library-index="index" data-library-item :data-library-file="item.uid" :data-library-folder="item.type === 'folder' ? item.uid : undefined" tabindex="0"
        :data-state="props.selectedUids.includes(item.uid) || props.detailsUid === item.uid ? 'selected' : undefined" class="cursor-pointer" @contextmenu="props.showContextMenu(item)" @click="props.activateItem(index, $event)"
        @dblclick="props.showPreview(item)">

        <!-- Selection -->
        <TableCell :size="props.size">

          <!-- Select file -->
          <Checkbox :model-value="props.selectedUids.includes(item.uid)" @click.stop="focusItemFromCheckbox" @dblclick.stop @update:model-value="props.selection?.toggle(index)"/>
        </TableCell>

        <!-- Name -->
        <TableCell :size="props.size" class="max-w-80">
          <div class="flex min-w-0 items-center gap-2">

            <!-- File thumbnail -->
            <Avatar class="rounded-[4px]">
              <AvatarImage v-if="!item.thumbnailPending && item.thumbnailUrl" :src="item.thumbnailUrl" :alt="item.name"/>
              <AvatarFallback>
                <component :is="mediaIcons[item.type]" class="size-4"/>
              </AvatarFallback>
            </Avatar>
              <FileName class="min-w-0 flex-1" optimize>{{ item.name }}</FileName>
          </div>
        </TableCell>

        <!-- Type -->
        <TableCell :size="props.size" class="capitalize">
          {{ item.type }}
        </TableCell>

        <!-- Size -->
        <TableCell :size="props.size" class="whitespace-nowrap">
          {{ item.type === 'folder' ? '—' : item.sizeFormatted }}
        </TableCell>

        <!-- Created -->
        <TableCell :size="props.size" class="whitespace-nowrap">
          {{ item.createdAtFormatted }}
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
