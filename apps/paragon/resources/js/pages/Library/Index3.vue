<script setup lang="ts">
import {Head, Link} from '@inertiajs/vue3';
import {FileUp, FolderPlus, FolderUp, Plus, Trash2} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';
import {Sidebar, SidebarContent, SidebarFooter, SidebarHeader} from 'workspace-packages/ui/sidebar';
import {Tree} from 'workspace-packages/ui/tree';
import {useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import type {LibraryFolder, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types";
import {trash as libraryTrash} from "@/actions/App/Http/Controllers/LibraryController";
import {store} from "@/actions/App/Http/Controllers/FileController";

const props = defineProps<{
  items?: LibraryItem[];
  folders: LibraryFolder[];
  currentFolder: string | null;
  isTrash: boolean;
  search: string;
  sortBy: 'name' | 'type' | 'size' | 'created_at';
  sortDirection: 'asc' | 'desc';
  folderPath: LibraryItem[];
  breadcrumbs: BreadcrumbItemData[];
  albumPath?: { label: string; href?: string }[];
}>();

// region --- New Folder -------------------------------------------------------------------------------------------------------------------
const newFolderDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: true},
  form: {
    name: '',
    parentUid: null as string | null,

    handleSubmit(): void {
      if (this.processing) return;
      this.name = this.name.trim();
      this.parentUid = props.currentFolder;
      this.submit();
    },

    submit(): void {
      this.post(store.url(), {
        invalidateCacheTags: ['library'],
        onSuccess() {
          newFolderDialog.hide();
        },
      });
    },
  },
});

// endregion

</script>

<template>
  <div/>
</template>

<style>
</style>
