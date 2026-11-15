<script setup lang="ts">
import {Link} from "@inertiajs/vue3";
import {computed} from "vue";
import {Folder, FolderPlus, FolderUp, Upload} from "@lucide/vue";
import {show as spaceShow, trash as spaceTrash} from "@/routes/spaces";
import {getFolderPath} from "@/lib/paragon";
import type {Space, SpaceCollection, SpaceFolder, SpaceItem} from "@/types/space";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types/navigation";
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from "workspace-packages/ui/breadcrumb";

import {DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuItem} from "workspace-packages/ui/dropdown-menu";

const props = defineProps<{
  selectedSpace: Space
  selectedCollection: SpaceCollection | null
  selectedFolder: SpaceItem | null
  folders: SpaceFolder[]
  isTrash: boolean
  uploadBlocked: boolean
  uploadDisabled: boolean
  uploadFolderDisabled: boolean
  sortBy: "name" | "type" | "size" | "created_at"
  sortDirection: "asc" | "desc"
}>();

const emit = defineEmits<{
  "new-folder": [];
  "upload-files": [];
  "upload-folder": [];
}>();

// region --- Breadcrumbs ----------------------------------------------------------------------------------------------
const breadcrumbs = computed(function (): BreadcrumbItemData[] {
  const entries: BreadcrumbItemData[] = [{
    title: props.selectedSpace.name,
    href: spaceShow.url(`sp-${props.selectedSpace.uid}`),
  }];

  if (props.isTrash) {
    entries.push({
      title: "Trash",
      href: spaceTrash.url(`sp-${props.selectedSpace.uid}`),
    });

    return entries;
  }

  if (props.selectedCollection) {
    entries.push({
      title: props.selectedCollection.name,
      href: spaceShow.url(`co-${props.selectedCollection.uid}`),
    });
  }

  for (const folder of getFolderPath(props.folders, props.selectedFolder?.uid ?? null)) {
    entries.push({
      title: folder.name,
      href: spaceShow.url(`fo-${folder.uid}`),
    });
  }

  return entries;
});
// endregion
</script>

<template>
  <Breadcrumb class="flex items-center gap-2 text-foreground-muted">
    <Folder />
    <BreadcrumbList class="text-base">
      <template v-for="breadcrumb in breadcrumbs.slice(0, -1)" :key="String(breadcrumb.href)">
        <BreadcrumbItem>
          <BreadcrumbLink as-child class="font-normal text-foreground-muted">
            <Link :href="breadcrumb.href" preserve-state view-transition prefetch cache-tags="space" :data="{sortBy: props.sortBy, sortDirection: props.sortDirection}">{{ breadcrumb.title }}</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>

        <BreadcrumbSeparator/>
      </template>

      <BreadcrumbItem>
        <BreadcrumbPage>{{ breadcrumbs.at(-1)?.title }}</BreadcrumbPage>
      </BreadcrumbItem>

      <BreadcrumbSeparator/>

      <BreadcrumbItem>
        <DropdownMenu>
          <BreadcrumbLink as-child class="font-normal cursor-pointer">
            <DropdownMenuTrigger :disabled="props.isTrash || !props.selectedCollection">New</DropdownMenuTrigger>
          </BreadcrumbLink>

          <DropdownMenuContent side="bottom" align="start">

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
      </BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>
</template>
