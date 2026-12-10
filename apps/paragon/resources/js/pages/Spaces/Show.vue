<script setup lang="ts">
import { useTemplateRef } from "vue";
import { ChevronDown, Trash2, Layers } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SelectedSpace, Space, SpaceCollection, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import SidebarSpace from "@/pages/Spaces/partials/SidebarSpace.vue";
import ActionUploadFiles from "@/pages/Spaces/partials/ActionUploadFiles.vue";
import ActionUploadFolder from "@/pages/Spaces/partials/ActionUploadFolder.vue";
import ActionNewFolder from "@/pages/Spaces/partials/ActionNewFolder.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import UploadPanel from "@/pages/Spaces/partials/UploadPanel.vue";
import { ArrowDown, ArrowUp, Folder, FolderOpen, LibraryBig, MoreHorizontal, Pencil } from "@lucide/vue";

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
const alertDialogEmptyTrash = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("alertDialogEmptyTrash");
const dialogNewFolder = useTemplateRef<InstanceType<typeof DialogNewFolder>>("dialogNewFolder");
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
                :is-trash="props.isTrash" />
        </PageAside>

        <PageMain :key="props.selectedSpace.uid">
            <PageSection>
                <PageSectionHeading>
                    <PageSectionHeadingTitle>
                        <DropdownMenu>
                            <DropdownMenuTrigger as-child>
                                <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 p-0! text-sm">
                                    <h1 v-if="!props.selectedCollection && !props.selectedFolder" class="flex items-center gap-2">
                                        <Layers class="size-4 text-foreground-muted" />
                                        <span>No Collections</span>
                                    </h1>
                                    <h1 v-if="props.selectedCollection && !props.selectedFolder" class="flex items-center gap-2">
                                        <Layers class="size-4 text-foreground-muted" />
                                        <span>{{ props.selectedCollection.name }}</span>
                                    </h1>
                                    <h1 v-if="props.selectedCollection && props.selectedFolder" class="flex items-center gap-2">
                                        <Folder class="size-4 text-foreground-muted" />
                                        <span>{{ props.selectedCollection.name }} / {{ props.selectedFolder.name }}</span>
                                    </h1>
                                    <h1 v-if="props.isTrash" class="flex items-center gap-2">
                                        <Trash2 class="size-4 text-foreground-muted" />
                                        <span>Trash</span>
                                    </h1>
                                    <ChevronDown class="text-foreground-muted" />
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent>

                                <!-- New Collection -->
                                <DropdownMenuItem v-if="!props.selectedCollection && !props.selectedFolder && !props.isTrash">
                                    <Layers />
                                    <span>New Collection</span>
                                </DropdownMenuItem>

                                <!-- Upload Files -->
                                <ActionUploadFiles
                                    v-if="props.selectedCollection && !props.isTrash"
                                    ref="actionUploadFiles"
                                    key="action-upload-files"
                                    type="dropdownMenuItem"
                                    :disabled="!uploadPanel?.canPick"
                                    @trigger="uploadPanel?.openFilePicker()" />

                                <!-- Upload Folder -->
                                <ActionUploadFolder
                                    v-if="props.selectedCollection && !props.isTrash"
                                    ref="actionUploadFolder"
                                    key="action-upload-folder"
                                    type="dropdownMenuItem"
                                    :disabled="!uploadPanel?.canPick"
                                    @trigger="uploadPanel?.openFolderPicker()" />

                                <!-- New Folder -->
                                <ActionNewFolder
                                    v-if="props.selectedCollection && !props.isTrash"
                                    ref="actionNewFolder"
                                    key="action-new-folder"
                                    type="dropdownMenuItem"
                                    @trigger="dialogNewFolder?.show()" />

                                <!-- Empty Trash -->
                                <DropdownMenuItem v-if="props.isTrash" @select="alertDialogEmptyTrash?.show()">
                                    <Trash2 />
                                    <span>Empty Trash</span>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </PageSectionHeadingTitle>
                </PageSectionHeading>
            </PageSection>
        </PageMain>

        <UploadPanel
            ref="uploadPanel"
            :selected-space="props.selectedSpace"
            :selected-collection="props.selectedCollection"
            :selected-folder="props.selectedFolder"
            :can-upload="!props.isTrash && props.selectedCollection !== null" />

        <AlertDialogEmptyTrash
            ref="alertDialogEmptyTrash"
            :key="`trash-${props.selectedSpace.uid}`"
            :selected-space="props.selectedSpace" />

        <template v-if="!props.isTrash">
            <DialogNewFolder
                ref="dialogNewFolder"
                :key="`dialog-new-folder-new-folder-${props.selectedFolder?.uid ?? props.selectedCollection?.uid ?? props.selectedSpace.uid}`"
                :selected-space="props.selectedSpace"
                :selected-collection="props.selectedCollection"
                :selected-folder="props.selectedFolder" />
        </template>
    </Page>
</template>

<style scoped>
</style>
