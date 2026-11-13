<script setup lang="ts">
import {router} from "@inertiajs/vue3";
import {toastFirstValidationError} from "workspace-packages/inertia-helper";
import {index as libraryIndex, trash as libraryTrash} from "@/actions/App/Http/Controllers/LibraryController";
import {ArrowDownAZ, ArrowUpAZ, ArrowUpDown, FolderPlus, FolderUp, Plus, Upload, Search} from "@lucide/vue";
import {reactive} from "vue";
import type {LibraryFolder} from "@/types/library";
import {Badge} from "workspace-packages/ui/badge";
import {Button} from "workspace-packages/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuItem} from "workspace-packages/ui/dropdown-menu";

const props = defineProps<{
  selectedFolder: LibraryFolder[];
  uploadBlocked: boolean;
  uploadDisabled: boolean;
  sortBy: "name" | "type" | "size" | "created_at";
  sortDirection: "asc" | "desc";
}>();

const emit = defineEmits<{
  "new-folder": [];
  "upload-files": [];
  "upload-folder": [];
}>();

// region --- Sorting -----------------------------------------------------------------------------------------
const sorting = reactive({
  labels: {
    name: "Name",
    type: "Type",
    size: "Size",
    created_at: "Created",
  },

  apply(sortBy: typeof props.sortBy, sortDirection?: typeof props.sortDirection): void {
    let direction = sortDirection ?? props.sortDirection;

    if (sortDirection === undefined && sortBy === props.sortBy) {
      direction = direction === "asc" ? "desc" : "asc";
    }

    const route = props.selectedFolder.at(-1)?.uid === "trash" ? libraryTrash : libraryIndex;

    router.get(route.url({
      mergeQuery: {
        sortBy: sortBy,
        sortDirection: direction,
      },
    }), {}, {
      only: ["items", "sortBy", "sortDirection"],
      preserveState: true,
      preserveScroll: true,
      replace: true,

      onError: function (errors) {
        toastFirstValidationError(errors);
      },
    });
  },
});

defineExpose({
  apply: sorting.apply,
});
// endregion
</script>

<template>
  <!-- Library toolbar -->
  <div class="flex w-full basis-full flex-wrap items-center gap-2">

    <!-- Search -->
    <Button type="button" variant="secondary" size="xs" title="Search" aria-label="Search" class="rounded-full">
      <Search/>
      <span>Search</span>
    </Button>

    <!-- New -->
    <DropdownMenu>
      <DropdownMenuTrigger as-child :disabled="props.selectedFolder.at(-1)?.uid === 'trash'">

        <!-- New -->
        <Button type="button" variant="secondary" size="xs" :disabled="props.selectedFolder.at(-1)?.uid === 'trash'" title="New" aria-label="New" class="rounded-full">
          <Plus/>
          <span>New</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">

        <!-- New Folder -->
        <DropdownMenuItem @select="emit('new-folder')">
          <FolderPlus/>
          <span>New Folder</span>
        </DropdownMenuItem>

        <!-- Upload files -->
        <DropdownMenuItem :disabled="props.uploadDisabled" @select="emit('upload-files')">
          <Upload/>
          <span>Upload files</span>
        </DropdownMenuItem>

        <!-- Upload folder -->
        <DropdownMenuItem :disabled="props.uploadDisabled" @select="emit('upload-folder')">
          <FolderUp/>
          <span>Upload folder</span>
        </DropdownMenuItem>

        <p v-if="props.uploadBlocked" class="px-2 py-1 text-xs text-foreground-muted">Clear the upload list before uploading to another folder.</p>
      </DropdownMenuContent>
    </DropdownMenu>

    <!-- Sort by -->
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <!-- Sort by -->
        <Badge as-child variant="secondary" size="default">
          <!-- Sort by -->
          <Button type="button" variant="secondary" size="xs" class="rounded-full">
            <ArrowUpDown/>
            <span>Sort by</span>
            <span>{{ sorting.labels[props.sortBy] }}</span>
          </Button>
        </Badge>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup :model-value="props.sortBy">
          <!-- Name -->
          <DropdownMenuRadioItem value="name" @select="sorting.apply('name', props.sortDirection)">
            <span>Name</span>
          </DropdownMenuRadioItem>
          <!-- Type -->
          <DropdownMenuRadioItem value="type" @select="sorting.apply('type', props.sortDirection)">
            <span>Type</span>
          </DropdownMenuRadioItem>
          <!-- Size -->
          <DropdownMenuRadioItem value="size" @select="sorting.apply('size', props.sortDirection)">
            <span>Size</span>
          </DropdownMenuRadioItem>
          <!-- Created -->
          <DropdownMenuRadioItem value="created_at" @select="sorting.apply('created_at', props.sortDirection)">
            <span>Created</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <!-- Sort direction -->
    <Badge as-child variant="secondary" size="default">
      <!-- Sort direction -->
      <Button type="button" variant="secondary" size="xs" class="rounded-full" @click="sorting.apply(props.sortBy)">
        <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>
        <ArrowUpAZ v-else/>
        <span class="sr-only">Sort direction</span>
        <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
      </Button>
    </Badge>
  </div>
</template>
