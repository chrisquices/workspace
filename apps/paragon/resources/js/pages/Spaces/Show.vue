<script setup lang="ts">
import {useTemplateRef} from "vue";
import {ChevronDown, FolderPlus, FolderUp, Trash2, Upload} from "@lucide/vue";
import {Button} from "workspace-packages/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from "workspace-packages/ui/dropdown-menu";
import type {SelectedSpace, Space, SpaceCollection, SpaceItem} from "@/types/space";
import {Page, PageAside, PageMain, PageSection, PageSectionHeading, PageSectionHeadingTitle} from "@/components/Page";
import SidebarSpace from "@/pages/Spaces/partials/SidebarSpace.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import UploadPanel from "@/pages/Spaces/partials/UploadPanel.vue";

const props = defineProps<{
  spaces: Space[]
  selectedSpace: SelectedSpace
  selectedCollection: SpaceCollection | null
  selectedFolder: SpaceItem | null
  items: SpaceItem[]
  filters: {
    search: string
    sortBy: "name" | "type" | "size" | "created_at"
    sortDirection: "asc" | "desc"
    types: string[]
  }
  isTrash: boolean
}>();

const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");
const emptyTrashDialog = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("emptyTrashDialog");
const newFolderDialog = useTemplateRef<InstanceType<typeof DialogNewFolder>>("newFolderDialog");
</script>

<template>
  <Page>
    <PageAside>
      <SidebarSpace
          ref="sidebarSpace"
          :key="props.selectedSpace.uid"
          :selected-space="props.selectedSpace"
          :selected-collection="props.selectedCollection"
          :selected-folder="props.selectedFolder"
          :is-trash="props.isTrash"/>
    </PageAside>

    <PageMain :key="props.selectedSpace.uid">
      <PageSection>
        <PageSectionHeading>
          <PageSectionHeadingTitle>
            <DropdownMenu v-if="props.selectedCollection || props.selectedFolder || props.isTrash">
              <DropdownMenuTrigger as-child>
                <Button type="button" variant="ghost" size="sm" class="min-w-0">
                  <span v-if="!props.selectedCollection && !props.selectedFolder">No Collection Available</span>
                  <span v-if="props.selectedCollection && !props.selectedFolder">{{ props.selectedCollection.name }}</span>
                  <span v-if="props.selectedCollection && props.selectedFolder">{{ props.selectedCollection.name }} / {{ props.selectedFolder.name }}</span>
                  <span v-if="props.isTrash">Trash</span>
                  <ChevronDown aria-hidden="true"/>
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent>

                <!-- Upload Files -->
                <DropdownMenuItem v-if="!props.selectedCollection && !props.selectedFolder && !props.isTrash">
                  <Upload/>
                  <span>New Collection</span>
                </DropdownMenuItem>

                <!-- Upload Files -->
                <DropdownMenuItem v-if="props.selectedCollection || props.selectedFolder && !props.isTrash" :disabled="!uploadPanel?.canPick" @select="uploadPanel?.openFilePicker()">
                  <Upload/>
                  <span>Upload Files</span>
                </DropdownMenuItem>

                <!-- Upload Folder -->
                <DropdownMenuItem v-if="props.selectedCollection || props.selectedFolder && !props.isTrash" :disabled="!uploadPanel?.canPick" @select="uploadPanel?.openFolderPicker()">
                  <FolderUp/>
                  <span>Upload Folder</span>
                </DropdownMenuItem>

                <!-- New Folder -->
                <DropdownMenuItem v-if="props.selectedCollection || props.selectedFolder && !props.isTrash" @select="newFolderDialog?.show()">
                  <FolderPlus/>
                  <span>New Folder</span>
                </DropdownMenuItem>

                <!-- Empty Trash -->
                <DropdownMenuItem v-if="props.isTrash" @select="emptyTrashDialog?.show()">
                  <Trash2/>
                  <span>Empty Trash</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <span v-else>{{ props.selectedSpace.name }}</span>
          </PageSectionHeadingTitle>
        </PageSectionHeading>
      </PageSection>
    </PageMain>

    <UploadPanel ref="uploadPanel" :space="props.selectedSpace" :collection="props.selectedCollection"
                 :selected-folder="props.selectedFolder" :disabled="props.isTrash || !props.selectedCollection"/>

    <AlertDialogEmptyTrash v-if="props.isTrash" ref="emptyTrashDialog" :key="`trash-${props.selectedSpace.uid}`" :space-uid="props.selectedSpace.uid"/>

    <DialogNewFolder ref="newFolderDialog" :key="props.selectedSpace.uid" :collection-uid="props.selectedCollection?.uid ?? null"
                     :space-uid="props.selectedSpace.uid" :selected-folder="props.selectedFolder" :is-trash="props.isTrash"/>
  </Page>
</template>

<style scoped>
</style>
