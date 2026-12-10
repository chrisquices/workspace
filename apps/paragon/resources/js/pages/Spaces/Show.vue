<script setup lang="ts">
import { useTemplateRef } from "vue";
import { ChevronDown, Trash2, Layers } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SelectedSpace, Space, SpaceCollection, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import SidebarSpace from "@/pages/Spaces/partials/SidebarSpace.vue";
import ActionUploadFiles from "@/pages/Spaces/partials/ActionUploadFiles.vue";
import ActionUploadFolder from "@/pages/Spaces/partials/ActionUploadFolder.vue";
import ActionNewFolder from "@/pages/Spaces/partials/ActionNewFolder.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import UploadPanel from "@/pages/Spaces/partials/UploadPanel.vue";
import { Folder } from "@lucide/vue";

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
</script>

<template>
    <div class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <PageAside>
            <SidebarSpace
                ref="sidebarSpace"
                :key="`sidebar-space-${props.selectedSpace.uid}`"
                :selected-space="props.selectedSpace"
                :selected-collection="props.selectedCollection"
                :selected-folder="props.selectedFolder"
                :is-trash="props.isTrash" />
        </PageAside>

        <PageMain :key="props.selectedSpace.uid">

            <!-- Space files -->
            <Page>

                <!-- Space actions -->
                <PageSection>
                    <PageSectionHeading>
                        <PageSectionHeadingTitle>

                            <!-- Space actions -->
                            <DropdownMenu>
                                <DropdownMenuTrigger as-child>
                                    <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 p-0! text-sm" title="Space actions" aria-label="Space actions">
                                        <Layers v-if="!props.selectedFolder" class="size-4 text-foreground-muted" />
                                        <Folder v-else-if="props.selectedCollection" class="size-4 text-foreground-muted" />
                                        <span class="sr-only">Space actions</span>
                                        <span v-if="!props.selectedCollection && !props.selectedFolder">No Collections</span>
                                        <span v-if="props.selectedCollection && !props.selectedFolder">{{ props.selectedCollection.name }}</span>
                                        <span v-if="props.selectedCollection && props.selectedFolder">{{ props.selectedCollection.name }} / {{ props.selectedFolder.name }}</span>
                                        <Trash2 v-if="props.isTrash" class="size-4 text-foreground-muted" />
                                        <span v-if="props.isTrash">Trash</span>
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
                                        :key="`action-new-folder-${props.selectedFolder?.uid ?? props.selectedCollection.uid}`"
                                        type="dropdownMenuItem"
                                        :selected-space="props.selectedSpace"
                                        :selected-collection="props.selectedCollection"
                                        :selected-folder="props.selectedFolder" />

                                    <!-- Empty Trash -->
                                    <DropdownMenuItem v-if="props.isTrash" @select="alertDialogEmptyTrash?.show()">
                                        <Trash2 />
                                        <span>Empty Trash</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </PageSectionHeadingTitle>
                    </PageSectionHeading>

                    <PageSectionContent>
                        <AlertDialogEmptyTrash
                            ref="alertDialogEmptyTrash"
                            :key="`alert-dialog-empty-trash-${props.selectedSpace.uid}`"
                            :selected-space="props.selectedSpace" />
                    </PageSectionContent>
                </PageSection>
            </Page>
        </PageMain>

        <UploadPanel
            ref="uploadPanel"
            key="upload-panel"
            :selected-space="props.selectedSpace"
            :selected-collection="props.selectedCollection"
            :selected-folder="props.selectedFolder"
            :can-upload="!props.isTrash && props.selectedCollection !== null" />
    </div>
</template>

<style scoped>
</style>
