<script setup lang="ts">
import { blockedHotkeys, useFolderHover } from "@/pages/Spaces/space-navigation";
import { Link } from "@inertiajs/vue3";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { reorder } from "@/actions/App/Http/Controllers/CollectionController";
import { Folder, FolderOpen, Layers, Lens, MoreHorizontal, Trash2 } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import {
    ParagonSidebar,
    ParagonSidebarContent,
    ParagonSidebarFooter,
    ParagonSidebarHeader,
    ParagonSidebarHeaderAction,
    ParagonSidebarHeaderTitle,
    ParagonSidebarSection,
    ParagonSidebarSectionAction,
    ParagonSidebarSectionHeading,
    ParagonSidebarSeparator,
    ParagonSidebarTree,
} from "@/components/ParagonSidebar";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { download, getFolderPath, useSpaceFolderTree, type ParagonClipboard } from "@/lib/paragon";
import ActionCopy from "@/components/Actions/ActionCopy.vue";
import ActionDelete from "@/components/Actions/ActionDelete.vue";
import ActionDeleteCollection from "@/components/Actions/ActionDeleteCollection.vue";
import ActionDownload from "@/components/Actions/ActionDownload.vue";
import ActionEmptyTrash from "@/components/Actions/ActionEmptyTrash.vue";
import ActionMoveCollectionDown from "@/components/Actions/ActionMoveCollectionDown.vue";
import ActionMoveCollectionUp from "@/components/Actions/ActionMoveCollectionUp.vue";
import ActionNewCollection from "@/components/Actions/ActionNewCollection.vue";
import ActionNewFolder from "@/components/Actions/ActionNewFolder.vue";
import ActionRename from "@/components/Actions/ActionRename.vue";
import ActionRenameCollection from "@/components/Actions/ActionRenameCollection.vue";
import ActionSpaceSettings from "@/components/Actions/ActionSpaceSettings.vue";
import type { Space, SpaceCollection, SpaceFolder, SpaceItem } from "@/types/space";

const props = defineProps<{
    clipboard: ParagonClipboard
    hoveredFolderUid?: string
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    isTrash: boolean
}>();

const emit = defineEmits<{
    "open-file-picker": []
    "open-folder": [uid: string]
    "new-collection": []
    "space-settings": []
    "rename-collection": [collection: SpaceCollection]
    "delete-collection": [collection: SpaceCollection]
    "new-folder": [collection: SpaceCollection]
    "rename-folder": [folder: Pick<SpaceFolder, "uid" | "name"> & { type: "folder" }]
    "delete-folder": [folder: Pick<SpaceFolder, "uid" | "name"> & { returnToCollection: boolean }]
    "empty-trash": []
}>();

const moveCollection = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],

        handleSubmit(uid: string, direction: "up" | "down"): void {
            if (this.processing) return;

            const uids = props.selectedSpace.collections.map(function (collection) {
                return collection.uid;
            });
            const index = uids.indexOf(uid);
            const destination = index + (direction === "up" ? -1 : 1);

            if (index < 0 || destination < 0 || destination >= uids.length) {
                return;
            }

            uids.splice(index, 1);
            uids.splice(destination, 0, uid);

            this.uids = uids;

            this.submit();
        },

        submit(): void {
            this.patch(reorder.url(props.selectedSpace.uid), {
                only: ["selectedSpace"],
                invalidateCacheTags: ["space"],
                preserveState: true,
                preserveScroll: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

const { expandedNodeUids, nodes, rootFolders, selectedFolderPath } = useSpaceFolderTree(props, folder => ({
    href: spaceShow.url(`fo-${folder.uid}`, {
        mergeQuery: props.selectedCollection?.uid === folder.collectionUid && !props.isTrash ? {} : { search: null },
    }),
    preserveState: true,
    cacheTags: "space",
    onError: toastFirstValidationError,
}));

useFolderHover(
    function () {
        const uid = props.hoveredFolderUid;

        return uid && !expandedNodeUids.value.includes(uid) && getFolderPath(rootFolders.value, uid).at(-1)?.children.length ? uid : null;
    },
    function (uid) { return (expandedNodeUids.value.push(uid)); },
);
</script>

<template>

    <!-- Sidebar background actions -->
    <ContextMenu>
        <ContextMenuTrigger as-child>

            <!-- Space navigation -->
            <ParagonSidebar ref="paragonSidebar" key="paragon-sidebar" size="default">
                <ParagonSidebarHeader ref="paragonSidebarHeader" key="paragon-sidebar-header">
                    <ParagonSidebarHeaderTitle
                        ref="paragonSidebarHeaderTitle"
                        key="paragon-sidebar-header-title"
                        :icon="Lens">
                        <Link :href="spaceShow.url(`sp-${props.selectedSpace.uid}`)" preserve-state view-transition prefetch cache-tags="space" :on-error="toastFirstValidationError" :title="props.selectedSpace.name">{{ props.selectedSpace.name }}</Link>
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

                            <DropdownMenuContent align="end" :data-block-hotkeys="blockedHotkeys.overlay">

                                <!-- New Collection -->
                                <ActionNewCollection
                                    ref="actionNewCollectionDropdown"
                                    key="action-new-collection-dropdown"
                                    type="dropdownMenuItem"
                                    title="New Collection"
                                    aria-label="New Collection"
                                    :tooltip="false"
                                    @trigger="emit('new-collection')" />

                                <!-- Space Settings -->
                                <ActionSpaceSettings
                                    ref="actionSpaceSettingsDropdown"
                                    key="action-space-settings-dropdown"
                                    type="dropdownMenuItem"
                                    title="Space Settings"
                                    aria-label="Space Settings"
                                    :tooltip="false"
                                    @trigger="emit('space-settings')" />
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
                        <ParagonSidebarSeparator
                            v-if="index > 0"
                            ref="paragonSidebarSeparator"
                            :key="`paragon-sidebar-separator-${entry.uid}`">
                        </ParagonSidebarSeparator>

                        <ParagonSidebarSection ref="paragonSidebarSection" :key="`paragon-sidebar-section-${entry.uid}`">
                            <ParagonSidebarSectionHeading
                                ref="paragonSidebarSectionHeading"
                                :key="`paragon-sidebar-section-heading-${entry.uid}`"
                                as-child
                                :data-space-collection="entry.uid">

                                <!-- Collection -->
                                <Button
                                    :as="Link"
                                    variant="ghost"
                                    variant-on-hover="ghost"
                                    size="sm"
                                    :aria-current="entry.uid === props.selectedCollection?.uid && !props.selectedFolder ? 'true' : undefined"
                                    :href="spaceShow.url(`co-${entry.uid}`)"
                                    preserve-state
                                    view-transition
                                    prefetch
                                    cache-tags="space"
                                    :on-error="toastFirstValidationError">
                                    <Layers class="size-4" aria-hidden="true" />
                                    <span class="sr-only" aria-hidden="true">Collection</span>
                                    <span class="truncate">{{ entry.name }}</span>
                                </Button>

                                <template #action>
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

                                                <!-- New Folder -->
                                                <ActionNewFolder
                                                    ref="actionNewFolder"
                                                    :key="`action-new-folder-${entry.uid}`"
                                                    type="dropdownMenuItem"
                                                    title="New Folder"
                                                    aria-label="New Folder"
                                                    :tooltip="false"
                                                    @trigger="emit('new-folder', entry)" />

                                                <!-- Rename Collection -->
                                                <ActionRenameCollection
                                                    ref="actionRenameCollection"
                                                    :key="`action-rename-collection-${entry.uid}`"
                                                    type="dropdownMenuItem"
                                                    title="Rename Collection"
                                                    aria-label="Rename Collection"
                                                    :tooltip="false"
                                                    @trigger="emit('rename-collection', entry)" />

                                                <!-- Move Up -->
                                                <ActionMoveCollectionUp
                                                    ref="actionMoveCollectionUp"
                                                    :key="`action-move-collection-up-${entry.uid}`"
                                                    type="dropdownMenuItem"
                                                    title="Move Up"
                                                    aria-label="Move Up"
                                                    :tooltip="false"
                                                    :disabled="index === 0 || moveCollection.processing"
                                                    @trigger="moveCollection.handleSubmit(entry.uid, 'up')" />

                                                <!-- Move Down -->
                                                <ActionMoveCollectionDown
                                                    ref="actionMoveCollectionDown"
                                                    :key="`action-move-collection-down-${entry.uid}`"
                                                    type="dropdownMenuItem"
                                                    title="Move Down"
                                                    aria-label="Move Down"
                                                    :tooltip="false"
                                                    :disabled="index === props.selectedSpace.collections.length - 1 || moveCollection.processing"
                                                    @trigger="moveCollection.handleSubmit(entry.uid, 'down')" />

                                                <!-- Delete Collection -->
                                                <ActionDeleteCollection
                                                    ref="actionDeleteCollection"
                                                    :key="`action-delete-collection-${entry.uid}`"
                                                    type="dropdownMenuItem"
                                                    title="Delete Collection"
                                                    aria-label="Delete Collection"
                                                    :tooltip="false"
                                                    :disabled="!entry.empty"
                                                    @trigger="emit('delete-collection', entry)" />
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </ParagonSidebarSectionAction>
                                </template>
                            </ParagonSidebarSectionHeading>

                            <!-- Folder navigation -->
                            <ParagonSidebarTree
                                ref="paragonSidebarTree"
                                :key="`paragon-sidebar-tree-${entry.uid}`"
                                :prefetch="true"
                                v-model:expanded-ids="expandedNodeUids"
                                :nodes="nodes(entry.folders)"
                                :selected-node-id="props.selectedFolder?.uid"
                                @contextmenu.stop
                                @activate="emit('open-folder', $event.id)">
                                <template #contextMenu="{ node }">
                                    <ContextMenuContent :data-block-hotkeys="blockedHotkeys.overlay" @close-auto-focus.prevent>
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
                                            title="Copy"
                                            aria-label="Copy"
                                            :tooltip="false"
                                            :disabled="!props.clipboard.canCopy"
                                            @trigger="props.clipboard.copy([node.id], getFolderPath(entry.folders, node.id).at(-2)?.uid ?? `co-${entry.uid}`)" />

                                        <!-- Download -->
                                        <ActionDownload
                                            ref="actionDownload"
                                            :key="`action-download-${node.id}`"
                                            type="contextMenuItem"
                                            title="Download"
                                            aria-label="Download"
                                            :tooltip="false"
                                            @trigger="download([node.id])" />

                                        <!-- Rename -->
                                        <ActionRename
                                            ref="actionRename"
                                            :key="`action-rename-${node.id}`"
                                            type="contextMenuItem"
                                            title="Rename"
                                            aria-label="Rename"
                                            :tooltip="false"
                                            @trigger="emit('rename-folder', { uid: node.id, name: node.label, type: 'folder' })" />

                                        <!-- Delete -->
                                        <ActionDelete
                                            ref="actionDelete"
                                            :key="`action-delete-${node.id}`"
                                            type="contextMenuItem"
                                            title="Delete"
                                            aria-label="Delete"
                                            :tooltip="false"
                                            @trigger="emit('delete-folder', { uid: node.id, name: node.label, returnToCollection: selectedFolderPath.some(folder => folder.uid === node.id) })" />
                                    </ContextMenuContent>
                                </template>
                            </ParagonSidebarTree>
                        </ParagonSidebarSection>
                    </template>
                </ParagonSidebarContent>

                <ParagonSidebarFooter ref="paragonSidebarFooter" key="paragon-sidebar-footer">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton type="button" size="icon" tooltip="Open FilePicker" aria-label="Open FilePicker" @click.stop="emit('open-file-picker')">
                                <FolderOpen aria-hidden="true" />
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>

                    <div class="flex h-header-height items-center justify-between">
                        <div class="flex items-center gap-2">
                            <Trash2 class="text-foreground-muted" aria-hidden="true" />
                            <Link :href="spaceTrash.url(`sp-${props.selectedSpace.uid}`)" preserve-state view-transition prefetch cache-tags="space" class="text-sm" :on-error="toastFirstValidationError" :aria-current="props.isTrash ? 'page' : undefined">Trash</Link>
                        </div>

                        <!-- Trash Actions -->
                        <DropdownMenu>
                            <DropdownMenuTrigger as-child>

                                <!-- Trash Actions -->
                                <Button type="button" variant="ghost" size="icon-sm" title="Trash Actions">
                                    <MoreHorizontal class="text-foreground-muted" aria-hidden="true" />
                                    <span class="sr-only">Trash Actions</span>
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent side="top" align="end">

                                <!-- Empty Trash -->
                                <ActionEmptyTrash
                                    ref="actionEmptyTrash"
                                    key="action-empty-trash"
                                    type="dropdownMenuItem"
                                    title="Empty Trash"
                                    aria-label="Empty Trash"
                                    :tooltip="false"
                                    @trigger="emit('empty-trash')" />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </ParagonSidebarFooter>
            </ParagonSidebar>
        </ContextMenuTrigger>

        <ContextMenuContent :data-block-hotkeys="blockedHotkeys.overlay" @close-auto-focus.prevent>

            <!-- Labels -->
            <ContextMenuLabelContainer>

                <!-- Label -->
                <ContextMenuLabel>
                    <Lens />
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
                title="New Collection"
                aria-label="New Collection"
                :tooltip="false"
                @trigger="emit('new-collection')" />

            <!-- Space Settings -->
            <ActionSpaceSettings
                ref="actionSpaceSettings"
                key="action-space-settings"
                type="contextMenuItem"
                title="Space Settings"
                aria-label="Space Settings"
                :tooltip="false"
                :disabled="true"
                @trigger="emit('space-settings')" />
        </ContextMenuContent>
    </ContextMenu>
</template>

<style></style>
