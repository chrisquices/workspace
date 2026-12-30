<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { editLibrary } from "@/lib/bridge";
import type { FolderEntry } from "@/types/bridge";
import { collectionIcon, spaceIcon } from "@/pages/Spaces/space-settings";
import DialogEditCollectionIcon from "@/pages/Spaces/partials/DialogEditCollectionIcon.vue";
import { files, useSpaceActions } from "@/lib/file-actions";
import { Folder, MoreHorizontal, Trash2 } from "@lucide/vue";
import { Button } from "@/components/primitives/button";
import { ContextMenu, ContextMenuContent, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "@/components/primitives/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { ParagonSidebar, ParagonSidebarContent, ParagonSidebarFooter, ParagonSidebarHeader, ParagonSidebarHeaderAction, ParagonSidebarHeaderTitle, ParagonSidebarSection, ParagonSidebarSectionAction, ParagonSidebarSectionHeading, ParagonSidebarSeparator, ParagonSidebarTree } from "@/components/blocks/paragon-sidebar";
import { useSpaceFolderTree } from "@/pages/Spaces/space-folder-tree";
import ActionCopy from "@/components/blocks/actions/ActionCopy.vue";
import ActionDelete from "@/components/blocks/actions/ActionDelete.vue";
import ActionDownload from "@/components/blocks/actions/ActionDownload.vue";

// import ActionEmptyTrash from "@/components/blocks/actions/ActionEmptyTrash.vue";
import ActionNewCollection from "@/components/blocks/actions/ActionNewCollection.vue";
import ActionRename from "@/components/blocks/actions/ActionRename.vue";
import ActionSpaceSettings from "@/components/blocks/actions/ActionSpaceSettings.vue";
import SpaceCollectionActions from "@/pages/Spaces/partials/SpaceCollectionActions.vue";
import type { SpaceCollection } from "@/types/space";

const props = defineProps<{
    selectedSpace: FolderEntry & { uid: string, collections: SpaceCollection[] }
    selectedCollection: SpaceCollection | null
    selectedFolder: { uid: string, name: string } | null
    hoveredFolderUid?: string
}>();

const emit = defineEmits<{ browse: [uid: string], settings: [] }>();

const actions = useSpaceActions();
const { roots, expandedPaths } = useSpaceFolderTree(props);
const dialogEditCollectionIcon = useTemplateRef<InstanceType<typeof DialogEditCollectionIcon>>("dialogEditCollectionIcon");

// region --- Collection order -----------------------------------------------------------------------------------------
const moving = ref(false);
const orderDisabled = computed(() => moving.value || !props.selectedSpace.recordId
    || props.selectedSpace.collections.some(function (item) { return (!item.recordId); }));

async function moveCollection(index: number, direction: "up" | "down") {
    const spaceUid = props.selectedSpace.recordId;
    const uids = props.selectedSpace.collections
        .map(function (entry) { return (entry.recordId); })
        .filter(function (uid): uid is string { return (!!uid); });
    const destination = index + (direction === "up" ? -1 : 1);

    if (moving.value || !spaceUid || uids.length !== props.selectedSpace.collections.length || !uids[destination]) {
        return;
    }

    const [uid] = uids.splice(index, 1);

    uids.splice(destination, 0, uid);

    moving.value = true;
    try {
        await editLibrary({
            order: {
                spaceUid: spaceUid,
                uids: uids,
            },
        });
    } catch (error) {
        files.error = error instanceof Error ? error.message : String(error);
    } finally {
        moving.value = false;
    }
}
// endregion

</script>

<template>

    <!-- Sidebar Background Actions -->
    <ContextMenu>
        <ContextMenuTrigger as-child>

            <!-- Space navigation -->
            <ParagonSidebar ref="paragonSidebar" key="paragon-sidebar" size="default">
                <ParagonSidebarHeader ref="paragonSidebarHeader" key="paragon-sidebar-header">
                    <ParagonSidebarHeaderTitle
                        ref="paragonSidebarHeaderTitle"
                        key="paragon-sidebar-header-title"
                        :icon="spaceIcon(props.selectedSpace.icon)">
                        <button type="button" class="block max-w-full truncate" :title="props.selectedSpace.name" @click="emit('browse', '')">{{ props.selectedSpace.name }}</button>
                    </ParagonSidebarHeaderTitle>

                    <!-- Space Actions -->
                    <ParagonSidebarHeaderAction ref="paragonSidebarHeaderAction" key="paragon-sidebar-header-action">

                        <!-- Space Actions -->
                        <DropdownMenu>
                            <DropdownMenuTrigger as-child>

                                <!-- Space Actions -->
                                <Button type="button" variant="ghost" size="icon-sm" title="Space Actions">
                                    <MoreHorizontal class="text-foreground-muted" />
                                    <span class="sr-only">Space Actions</span>
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="end">

                                <!-- New Collection -->
                                <ActionNewCollection
                                    ref="actionNewCollectionDropdown"
                                    key="action-new-collection-dropdown"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="actions.processing"
                                    title="New Collection"
                                    aria-label="New Collection"
                                    @trigger="actions.create('')" />

                                <!-- Space Settings -->
                                <ActionSpaceSettings
                                    ref="actionSpaceSettingsDropdown"
                                    key="action-space-settings-dropdown"
                                    type="dropdownMenuItem"
                                    :tooltip="false"
                                    :disabled="actions.processing || !props.selectedSpace.recordId"
                                    title="Space Settings"
                                    aria-label="Space Settings"
                                    @trigger="emit('settings')" />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </ParagonSidebarHeaderAction>
                </ParagonSidebarHeader>

                <ParagonSidebarContent
                    ref="paragonSidebarContent"
                    key="paragon-sidebar-content"
                    data-space-folder-tree>
                    <template v-for="(entry, index) in props.selectedSpace.collections" :key="entry.uid">

                        <!-- Separator -->
                        <ParagonSidebarSeparator v-if="index > 0" ref="paragonSidebarSeparator" />
                        <ParagonSidebarSection ref="paragonSidebarSection">

                            <!-- Collection Actions -->
                            <ContextMenu>
                                <ContextMenuTrigger as-child @contextmenu.stop>
                                    <ParagonSidebarSectionHeading
                                        ref="paragonSidebarSectionHeading"
                                        :key="`paragon-sidebar-section-heading-${entry.uid}`"
                                        as-child
                                        :data-space-collection="entry.uid">

                                        <!-- Collection -->
                                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" :aria-current="entry.uid === props.selectedCollection?.uid && !props.selectedFolder ? 'true' : undefined" @click="emit('browse', entry.uid)">
                                            <component :is="collectionIcon(entry.icon)" class="size-4" aria-hidden="true" />
                                            <span class="sr-only" aria-hidden="true">Collection</span>
                                            <span class="truncate">{{ entry.name }}</span>
                                            <span v-if="entry.recordId && roots.has(entry.recordId)" class="shrink-0 text-xs text-foreground-subtle">({{ roots.get(entry.recordId)?.itemCount }})</span>
                                        </Button>

                                        <template #action>

                                            <!-- Edit Icon -->
                                            <Button type="button" variant="ghost" variant-on-hover="ghost" size="icon-sm" class="absolute left-4 size-4" :disabled="!entry.recordId" title="Edit Icon" :aria-label="`Edit icon for ${entry.name}`" @click.exact="entry.recordId && dialogEditCollectionIcon?.show(entry.recordId, entry.icon)">
                                                <span class="sr-only">Edit Icon</span>
                                            </Button>

                                            <ParagonSidebarSectionAction ref="paragonSidebarSectionAction" :key="`paragon-sidebar-section-action-${entry.uid}`">

                                                <!-- Collection Actions -->
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger as-child>

                                                        <!-- Collection Actions -->
                                                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="icon-sm" class="text-foreground-subtle" title="Collection Actions">
                                                            <MoreHorizontal />
                                                            <span class="sr-only">Collection Actions</span>
                                                        </Button>
                                                    </DropdownMenuTrigger>

                                                    <DropdownMenuContent align="start">
                                                        <SpaceCollectionActions
                                                            ref="spaceCollectionActionsDropdown"
                                                            :key="`space-collection-actions-dropdown-${entry.uid}`"
                                                            type="dropdownMenuItem"
                                                            :count="props.selectedSpace.collections.length"
                                                            :index="index"
                                                            :collection="entry"
                                                            :moving="orderDisabled"
                                                            @move="moveCollection(index, $event)" />
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </ParagonSidebarSectionAction>
                                        </template>
                                    </ParagonSidebarSectionHeading>
                                </ContextMenuTrigger>

                                <ContextMenuContent @close-auto-focus.prevent>

                                    <!-- Labels -->
                                    <ContextMenuLabelContainer>

                                        <!-- Label -->
                                        <ContextMenuLabel>
                                            <component :is="collectionIcon(entry.icon)" aria-hidden="true" />
                                            <span>{{ entry.name }}</span>
                                        </ContextMenuLabel>
                                    </ContextMenuLabelContainer>

                                    <!-- Separator -->
                                    <ContextMenuSeparator />

                                    <SpaceCollectionActions
                                        ref="spaceCollectionActionsContext"
                                        :key="`space-collection-actions-context-${entry.uid}`"
                                        type="contextMenuItem"
                                        :count="props.selectedSpace.collections.length"
                                        :index="index"
                                        :collection="entry"
                                        :moving="orderDisabled"
                                        @move="moveCollection(index, $event)" />
                                </ContextMenuContent>
                            </ContextMenu>

                            <!-- Folder navigation -->
                            <ParagonSidebarTree
                                ref="paragonSidebarTree"
                                :key="`paragon-sidebar-tree-${entry.uid}`"
                                v-model:expanded-ids="expandedPaths"
                                :nodes="entry.recordId ? roots.get(entry.recordId)?.folders : []"
                                :selected-node-id="props.selectedFolder?.uid"
                                @contextmenu.stop
                                @activate="emit('browse', $event.id)">
                                <template #contextMenu="{ node }">
                                    <ContextMenuContent @close-auto-focus.prevent>
                                        <ContextMenuLabelContainer>
                                            <ContextMenuLabel>
                                                <Folder />
                                                <span>{{ node.label }}</span>
                                            </ContextMenuLabel>
                                        </ContextMenuLabelContainer>

                                        <ContextMenuSeparator />

                                        <!-- Copy -->
                                        <ActionCopy
                                            ref="actionCopy"
                                            :key="`action-copy-${node.id}`"
                                            type="contextMenuItem"
                                            :tooltip="false"
                                            :disabled="actions.processing"
                                            title="Copy"
                                            aria-label="Copy"
                                            @trigger="actions.copy([node.id])" />

                                        <!-- Download -->
                                        <ActionDownload
                                            ref="actionDownload"
                                            :key="`action-download-${node.id}`"
                                            type="contextMenuItem"
                                            :tooltip="false"
                                            disabled
                                            title="Download"
                                            aria-label="Download" />

                                        <!-- Rename -->
                                        <ActionRename
                                            ref="actionRename"
                                            :key="`action-rename-${node.id}`"
                                            type="contextMenuItem"
                                            :tooltip="false"
                                            :disabled="actions.processing"
                                            title="Rename"
                                            aria-label="Rename"
                                            @trigger="actions.rename(node.id)" />

                                        <!-- Delete -->
                                        <ActionDelete
                                            ref="actionDelete"
                                            :key="`action-delete-${node.id}`"
                                            type="contextMenuItem"
                                            :tooltip="false"
                                            :disabled="actions.processing"
                                            title="Delete"
                                            aria-label="Delete"
                                            @trigger="actions.remove([node.id])" />
                                    </ContextMenuContent>
                                </template>
                            </ParagonSidebarTree>
                        </ParagonSidebarSection>
                    </template>
                </ParagonSidebarContent>

                <ParagonSidebarFooter ref="paragonSidebarFooter" key="paragon-sidebar-footer">
                    <div class="flex h-header-height items-center justify-between">
                        <button type="button" class="flex items-center gap-2 text-sm" @click="files.openTrash()">
                            <Trash2 class="text-foreground-muted" aria-hidden="true" />
                            Trash
                        </button>

                        <!-- Trash Actions -->
                        <!--
                        <DropdownMenu>
                            <DropdownMenuTrigger as-child>

                                <Button type="button" variant="ghost" size="icon-sm" title="Trash Actions">
                                    <MoreHorizontal class="text-foreground-muted" aria-hidden="true" />
                                    <span class="sr-only">Trash Actions</span>
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent side="top" align="end">

                                <ActionEmptyTrash
                                    ref="actionEmptyTrash"
                                    key="action-empty-trash"
                                    type="dropdownMenuItem"
                                    title="Empty Trash"
                                    aria-label="Empty Trash"
                                    :tooltip="false"
                                    disabled />
                            </DropdownMenuContent>
                        </DropdownMenu>
                        -->
                    </div>
                </ParagonSidebarFooter>
            </ParagonSidebar>
        </ContextMenuTrigger>

        <ContextMenuContent @close-auto-focus.prevent>

            <!-- Labels -->
            <ContextMenuLabelContainer>

                <!-- Label -->
                <ContextMenuLabel>
                    <component :is="spaceIcon(props.selectedSpace.icon)" />
                    <span>{{ props.selectedSpace.name }}</span>
                </ContextMenuLabel>
            </ContextMenuLabelContainer>

            <!-- Separator -->
            <ContextMenuSeparator />

            <!-- New Collection -->
            <ActionNewCollection
                ref="actionNewCollection"
                key="action-new-collection"
                type="contextMenuItem"
                :tooltip="false"
                :disabled="actions.processing"
                title="New Collection"
                aria-label="New Collection"
                @trigger="actions.create('')" />

            <!-- Space Settings -->
            <ActionSpaceSettings
                ref="actionSpaceSettings"
                key="action-space-settings"
                type="contextMenuItem"
                :tooltip="false"
                :disabled="actions.processing || !props.selectedSpace.recordId"
                title="Space Settings"
                aria-label="Space Settings"
                @trigger="emit('settings')" />
        </ContextMenuContent>
    </ContextMenu>

    <DialogEditCollectionIcon ref="dialogEditCollectionIcon" />
</template>

<style></style>
