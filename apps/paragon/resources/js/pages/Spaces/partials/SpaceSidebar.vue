<script setup lang="ts">
import {Link} from '@inertiajs/vue3';
import {Trash2} from '@lucide/vue';
import {useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {Button} from 'workspace-packages/ui/button';
import {Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Field, FieldContent, FieldError, FieldGroup, FieldLabel} from 'workspace-packages/ui/field';
import {Input} from 'workspace-packages/ui/input';
import {Sidebar, SidebarContent, SidebarFooter, SidebarHeader} from 'workspace-packages/ui/sidebar';
import {Tree} from 'workspace-packages/ui/tree';
import {store} from '@/actions/App/Http/Controllers/FileController';
import {trash as spaceTrash} from '@/actions/App/Http/Controllers/SpaceController';
import {useLocalPreference} from '@/lib/local-preferences';
import SpaceActions from '@/pages/Spaces/partials/SpaceActions.vue';
import type {SpaceFolderNode} from '@/types/space';

// region --- Space Sidebar --------------------------------------------------------------------------------------------------------------

const props = defineProps<{
  spaceUid: string;
  folderNodes: SpaceFolderNode[];
  initialExpandedFolderUids: string[];
  currentFolder: string | null;
  isTrash: boolean;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  openFolder: (uid: string) => void;
  uploadPicker: {openFilePicker: () => void; openFolderPicker: () => void} | null;
}>();

const expandedFolderUids = useLocalPreference('space.expanded-folder-uids', props.initialExpandedFolderUids);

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
        invalidateCacheTags: ['space'],
        onSuccess() {
          newFolderDialog.hide();
        },
      });
    },
  },
});

function openNewFolder(): void {
  newFolderDialog.show();
}

defineExpose({openNewFolder: openNewFolder});

// endregion
</script>

<template>

  <!-- Space sidebar -->
  <Sidebar collapsible="none" size="default" class="shrink-0 border-r border-border">
    <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
        <h1 class="font-semibold tracking-wide">Space</h1>

      <!-- Space actions -->
      <SpaceActions :disabled="props.isTrash" @new-folder="openNewFolder" @upload-files="props.uploadPicker?.openFilePicker()" @upload-folder="props.uploadPicker?.openFolderPicker()"/>

    </SidebarHeader>

    <!-- Space content -->
    <SidebarContent data-space-folder-tree>

      <!-- Space folders -->
      <Tree v-model:expanded-ids="expandedFolderUids" :data="props.folderNodes" :selected-id="props.isTrash ? undefined : props.currentFolder ?? '/'" @activate="props.openFolder($event.id)">
      </Tree>
    </SidebarContent>

    <!-- Trash navigation -->
    <SidebarFooter>

      <!-- Open Trash -->
      <Button as-child type="button" size="default" :variant="props.isTrash ? 'secondary' : 'ghost'" class="w-full justify-start">
        <Link :href="spaceTrash(props.spaceUid, {query: {sortBy: props.sortBy, sortDirection: props.sortDirection}})" view-transition prefetch cache-tags="space">
          <Trash2/>
          Trash
        </Link>
      </Button>
    </SidebarFooter>
  </Sidebar>

  <!-- New Folder -->
  <Dialog
    :open="newFolderDialog.isOpen"
    :dismissible="!newFolderDialog.processing"
    :processing="newFolderDialog.processing"
    @update:open="newFolderDialog.setOpen">
    <DialogContent>
      <DialogHeader>
          <DialogTitle>New Folder</DialogTitle>
      </DialogHeader>

      <div>
        <form id="new-folder-form" @submit.prevent="newFolderDialog.handleSubmit()">
          <FieldGroup>

            <!-- Folder Name -->
            <Field orientation="vertical" :data-invalid="Boolean(newFolderDialog.errors.name)">
                <FieldLabel for="folder-name">Folder Name</FieldLabel>
              <FieldContent>

                <!-- Folder Name -->
                <Input
                  id="folder-name"
                  type="text"
                  v-model="newFolderDialog.name"
                  required
                  maxlength="255"
                  :disabled="newFolderDialog.processing" />
                <FieldError v-if="newFolderDialog.errors.name" :errors="[newFolderDialog.errors.name]"/>
              </FieldContent>
            </Field>
          </FieldGroup>
        </form>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>

          <!-- Cancel -->
            <Button type="button" variant="outline" size="default" :disabled="newFolderDialog.processing">
            Cancel
          </Button>
        </DialogClose>

        <!-- Save -->
          <Button type="submit" form="new-folder-form" variant="primary" size="default" :loading="newFolderDialog.processing" :disabled="newFolderDialog.processing">
          Save
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
