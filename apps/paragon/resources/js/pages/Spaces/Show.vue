<script setup lang="ts">
import { useTemplateRef } from "vue";
import { ChevronDown, FolderPlus, FolderUp, Upload } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SelectedSpace, Space, SpaceCollection, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import SidebarSpace from "@/pages/Spaces/partials/SidebarSpace.vue";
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
            <DropdownMenu v-if="props.selectedCollection && !props.isTrash">
              <DropdownMenuTrigger as-child>
                <Button type="button" variant="ghost" size="sm" class="min-w-0">
                  <span class="truncate">{{ props.selectedCollection.name }}<template v-if="props.selectedFolder"> / {{ props.selectedFolder.name }}</template></span>
                  <ChevronDown aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem :disabled="!uploadPanel?.canPick" @select="uploadPanel?.openFilePicker()">
                  <Upload aria-hidden="true" />
                  <span>Upload Files</span>
                </DropdownMenuItem>
                <DropdownMenuItem :disabled="!uploadPanel?.canPick" @select="uploadPanel?.openFolderPicker()">
                  <FolderUp aria-hidden="true" />
                  <span>Upload Folder</span>
                </DropdownMenuItem>
                <DropdownMenuItem @select="newFolderDialog?.show()">
                  <FolderPlus aria-hidden="true" />
                  <span>New Folder</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <span v-else>{{ props.isTrash ? "Trash" : props.selectedSpace.name }}</span>
          </PageSectionHeadingTitle>
        </PageSectionHeading>
      </PageSection>
    </PageMain>

    <UploadPanel ref="uploadPanel" :space="props.selectedSpace" :collection="props.selectedCollection"
                 :selected-folder="props.selectedFolder" :disabled="props.isTrash || !props.selectedCollection" />
    <DialogNewFolder ref="newFolderDialog" :key="props.selectedSpace.uid" :space-uid="props.selectedSpace.uid"
                     :collection-uid="props.selectedCollection?.uid ?? null" :selected-folder="props.selectedFolder" :is-trash="props.isTrash" />
  </Page>
</template>

<style scoped>
</style>
