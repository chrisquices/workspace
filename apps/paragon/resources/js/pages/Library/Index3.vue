<script setup lang="ts">
import {Head, Link} from '@inertiajs/vue3';
import {FileUp, FolderPlus, FolderUp, Trash2} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Field, FieldContent, FieldError, FieldGroup, FieldLabel} from 'workspace-packages/ui/field';
import {Form} from 'workspace-packages/ui/form';
import {InputGroup, InputGroupAddon, InputGroupInput} from 'workspace-packages/ui/input-group';
import {Sidebar, SidebarContent, SidebarFooter, SidebarHeader} from 'workspace-packages/ui/sidebar';
import {Tree} from 'workspace-packages/ui/tree';
import {useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import type {LibraryFolder, LibraryItem} from "@/types/library";
import type {BreadcrumbItem as BreadcrumbItemData} from "@/types";
import {trash as libraryTrash} from "@/actions/App/Http/Controllers/LibraryController";
import FileController, {store} from "@/actions/App/Http/Controllers/FileController";

// region --- Types ------------------------------------------------------------------------------------------------------------------------
type FolderNode = {
  id: string;
  label: string;
  children: FolderNode[];
};

// endregion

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

// region --- Rename Item ------------------------------------------------------------------------------------------------------------------
const renameItemDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: true},
  form: {
    uid: '',
    name: '',
    newName: '',

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {
      this.patch(FileController.update(this.uid).url, {
        invalidateCacheTags: ['library'],
        preserveScroll: true,
        preserveState: true,
        onSuccess: function () {
          renameItemDialog.hide();
        },
      });
    },
  },
});

// endregion

</script>

<template>
  <Head :title="props.isTrash ? 'Trash' : 'Library'"/>

  <!-- Right Sidebar -->
  <Sidebar collapsible="none" size="default" class="border-r border-border">
    <SidebarHeader class="h-auto gap-4 px-4 py-4">
      <h1 class="font-semibold tracking-wide">Library</h1>

      <!-- New Folder -->
      <Button type="button" variant="secondary" size="icon" :disabled="props.isTrash" @click="newFolderDialog.show()">
        <FolderPlus/>
        <span class="sr-only">New Folder</span>
      </Button>

      <!-- Upload File -->
      <Button type="button" variant="secondary" size="icon" :disabled="props.isTrash" @click="dropzone?.value?.openFilePicker()">
        <FileUp/>
        <span class="sr-only">Upload File</span>
      </Button>

      <!-- Upload Folder -->
      <Button type="button" variant="secondary" size="icon" :disabled="props.isTrash" @click="dropzone?.value?.openFolderPicker()">
        <FolderUp/>
        <span class="sr-only">Upload Folder</span>
      </Button>
    </SidebarHeader>

    <SidebarContent data-library-folder-tree>

      <!-- Folders -->
      <Tree
        persistenceKey="library.right-sidebar"
        :nodes="(function () {
            const mapFolder = function (folder: LibraryFolder): FolderNode {
              return {
                id: folder.uid,
                label: folder.name,
                children: folder.children.map(mapFolder),
              };
            };

            return folders.map(mapFolder);
          })()"
        :selectedNodeId="props.isTrash ? undefined : props.currentFolder ?? '/'"
        @activate="openFolder($event.id)">
      </Tree>
    </SidebarContent>

    <SidebarFooter>

      <!-- Trash -->
      <Button as-child type="button" size="default" :variant="props.isTrash ? 'secondary' : 'ghost'" class="w-full justify-start">
        <Link :href="libraryTrash({query: {sortBy: props.sortBy, sortDirection: props.sortDirection}})" view-transition prefetch cache-tags="library">
          <Trash2/>
          Trash
        </Link>
      </Button>
    </SidebarFooter>
  </Sidebar>

  <!-- Rename Item Dialog -->
  <Dialog
    :open="renameItemDialog.isOpen"
    :dismissible="!renameItemDialog.processing"
    :processing="renameItemDialog.processing"
    @update:open="renameItemDialog.setOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Rename {{ renameItemDialog.name }}</DialogTitle>
      </DialogHeader>

      <!-- Rename item -->
      <Form id="rename-item-dialog-form" @submit.prevent="renameItemDialog.handleSubmit()">
        <FieldGroup>

          <!-- File name -->
          <Field orientation="vertical" :data-invalid="Boolean(renameItemDialog.errors.name)">
            <FieldLabel for="rename-item-dialog-form-name">File name</FieldLabel>
            <FieldContent>

              <!-- File name -->
              <InputGroup>
                <InputGroupInput
                  id="rename-item-dialog-form-name"
                  type="text"
                  v-model="renameItemDialog.name"
                  required
                  :maxlength="255 - renameSuffix.length"
                  :disabled="renameItemDialog.processing" />

                <InputGroupAddon v-if="renameSuffix" align="inline-end">{{ renameSuffix }}</InputGroupAddon>
              </InputGroup>
              <FieldError v-if="renameItemDialog.errors.name" :errors="[renameItemDialog.errors.name]"/>
            </FieldContent>
          </Field>
        </FieldGroup>
      </Form>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>

          <!-- Cancel -->
          <Button type="button" variant="outline" size="default" :disabled="renameItemDialog.processing">
            Cancel
          </Button>
        </DialogClose>

        <!-- Save -->
        <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameItemDialog.processing" :disabled="renameItemDialog.processing">
          Save
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style>
</style>
