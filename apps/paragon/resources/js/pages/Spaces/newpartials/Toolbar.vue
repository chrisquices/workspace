<script setup lang="ts">
import {router} from "@inertiajs/vue3";
import {toastFirstValidationError} from "workspace-packages/inertia-helper";
import {index as spaceIndex, trash as spaceTrash} from "@/actions/App/Http/Controllers/SpaceController";
import {ArrowDownAZ, ArrowUpAZ, ArrowUpDown, FolderPlus, FolderUp, Plus, Upload} from "@lucide/vue";
import {reactive} from "vue";
import type {SpaceFolder} from "@/types/space";
import {Badge} from "workspace-packages/ui/badge";
import {Button} from "workspace-packages/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuItem} from "workspace-packages/ui/dropdown-menu";

const props = defineProps<{
    spaceUid: string;
  selectedFolder: SpaceFolder[];
  uploadBlocked: boolean;
  uploadDisabled: boolean;
  uploadFolderDisabled: boolean;
  hasCollection: boolean;
  sortBy: "name" | "type" | "size" | "created_at";
  sortDirection: "asc" | "desc";
}>();

const emit = defineEmits<{
  "new-folder": [];
  "upload-files": [];
  "upload-folder": [];
}>();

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

    const route = props.selectedFolder.at(-1)?.uid === "trash" ? spaceTrash : spaceIndex;

    router.get(route.url(props.spaceUid, {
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
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">

    <DropdownMenu>
      <DropdownMenuTrigger as-child :disabled="props.selectedFolder.at(-1)?.uid === 'trash' || !props.hasCollection">

        <Button type="button" variant="secondary" size="sm" :disabled="props.selectedFolder.at(-1)?.uid === 'trash' || !props.hasCollection" title="New" aria-label="New" class="rounded-full">
          <Plus/>
          <span>New</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">

        <DropdownMenuItem @select="emit('new-folder')">
          <FolderPlus/>
          <span>New Folder</span>
        </DropdownMenuItem>

        <DropdownMenuItem :disabled="props.uploadDisabled" @select="emit('upload-files')">
          <Upload/>
          <span>Upload files</span>
        </DropdownMenuItem>

        <DropdownMenuItem :disabled="props.uploadFolderDisabled" @select="emit('upload-folder')">
          <FolderUp/>
          <span>Upload folder</span>
        </DropdownMenuItem>

        <p v-if="props.uploadBlocked" class="px-2 py-1 text-xs text-foreground-muted">Clear the upload list before uploading to another folder.</p>
      </DropdownMenuContent>
    </DropdownMenu>

    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Badge as-child variant="secondary" size="default">
          <Button type="button" variant="secondary" size="sm" class="rounded-full">
            <ArrowUpDown/>
            <span>Sort by</span>
            <span>{{ sorting.labels[props.sortBy] }}</span>
          </Button>
        </Badge>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup :model-value="props.sortBy">
          <DropdownMenuRadioItem value="name" @select="sorting.apply('name', props.sortDirection)">
            <span>Name</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="type" @select="sorting.apply('type', props.sortDirection)">
            <span>Type</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="size" @select="sorting.apply('size', props.sortDirection)">
            <span>Size</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="created_at" @select="sorting.apply('created_at', props.sortDirection)">
            <span>Created</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <Badge as-child variant="secondary" size="default">
      <Button type="button" variant="secondary" size="sm" class="rounded-full" @click="sorting.apply(props.sortBy)">
        <ArrowDownAZ v-if="props.sortDirection === 'asc'"/>
        <ArrowUpAZ v-else/>
        <span class="sr-only">Sort direction</span>
        <span>{{ props.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
      </Button>
    </Badge>
  </div>
</template>
