<script setup lang="ts">
import { blockedHotkeys, useFolderHover } from "@/pages/Spaces/space-navigation";
import { Link, router } from "@inertiajs/vue3";
import type { QueryParams } from "@/wayfinder";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { reorder } from "@/actions/App/Http/Controllers/CollectionController";
import { Folder, FolderOpen, Layers, LibraryBig, MoreHorizontal, Trash2 } from "@lucide/vue";
import { computed, reactive, shallowRef, useTemplateRef, watch } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { ContextMenu, ContextMenuContent, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import { Tree } from "workspace-packages/ui/tree";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { download, getFolderPath, type ParagonClipboard } from "@/lib/paragon";
import DialogRenameCollection from "@/pages/Spaces/partials/DialogRenameCollection.vue";
import AlertDialogDeleteCollection from "@/pages/Spaces/partials/AlertDialogDeleteCollection.vue";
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
import type { SelectedSpace, SpaceCollection, SpaceFolder, SpaceFolderNode, SpaceItem } from "@/types/space";

const props = defineProps<{
    clipboard: ParagonClipboard
    hoveredFolderUid?: string
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    isTrash: boolean
}>();

const emit = defineEmits<{
    "open-folder": [uid: string]
    "new-collection": []
    "new-folder": [collection: SpaceCollection]
    "rename-folder": [folder: Pick<SpaceFolder, "uid" | "name"> & { type: "folder" }]
    "delete-folder": [folder: Pick<SpaceFolder, "uid" | "name">]
    "empty-trash": []
}>();

const dialogRenameCollection = useTemplateRef<InstanceType<typeof DialogRenameCollection>>("dialogRenameCollection");
const alertDialogDeleteCollection = useTemplateRef<InstanceType<typeof AlertDialogDeleteCollection>>("alertDialogDeleteCollection");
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
const rootFolders = computed(() => props.selectedSpace.collections.flatMap(function (collection) { return (collection.folders); }));
const folderNavigation = reactive({
    expandedNodeUids: [] as string[],

    nodes(folders: SpaceFolder[]): SpaceFolderNode[] {
        return folders.map(function buildNode(folder: SpaceFolder): SpaceFolderNode {
            return {
                id: folder.uid,
                label: folder.name,
                icon: Folder,
                activeIcon: FolderOpen,
                children: folder.children.map(buildNode),
            };
        });
    },

    find(uid: string, folders: SpaceFolder[] = rootFolders.value): SpaceFolder | undefined {
        for (const folder of folders) {
            if (folder.uid === uid) return folder;

            const child = folderNavigation.find(uid, folder.children);

            if (child) return child;
        }
    },

    url(uid: string): string | null {
        const folder = folderNavigation.find(uid);

        if (!folder) return null;

        const query: QueryParams = {};

        if (props.selectedCollection?.uid !== folder.collectionUid || props.isTrash) {
            query.search = null;
        }

        return spaceShow.url(`fo-${uid}`, {
            mergeQuery: query,
        });
    },

    target(target: EventTarget | null): HTMLElement | null {
        return target instanceof Element ? target.closest<HTMLElement>("[data-slot=grid] [data-space-folder], [data-space-folder-tree] [data-tree-id]") : null;
    },

    prefetch(event: PointerEvent): void {
        const folder = folderNavigation.target(event.target);

        if (!folder || folder === folderNavigation.target(event.relatedTarget)) {
            return;
        }

        if (event.type === "pointerout") {
            prefetching.timer.stop();

            return;
        }

        if (event.buttons || event.pointerType === "touch") {
            return;
        }

        const uid = folder.dataset.treeId ?? (props.isTrash ? undefined : folder.dataset.spaceFolder);

        if (uid) prefetching.timer.start(uid);
    },
});

useFolderHover(
    function () {
        const uid = props.hoveredFolderUid;

        return uid && !folderNavigation.expandedNodeUids.includes(uid) && folderNavigation.find(uid)?.children.length ? uid : null;
    },
    function (uid) { return (folderNavigation.expandedNodeUids.push(uid)); },
);

watch(
    function () {
        return props.selectedFolder?.uid ?? null;
    },
    function (uid) {
        if (uid === null) return;

        const expandedNodeUids = new Set(folderNavigation.expandedNodeUids);

        for (const folder of getFolderPath(rootFolders.value, uid)) {
            if (folder.children.length > 0) {
                expandedNodeUids.add(folder.uid);
            }
        }

        folderNavigation.expandedNodeUids = [...expandedNodeUids];
    },
    {
        immediate: true,
    },
);

const prefetching = reactive({
    timer: shallowRef(useTimeoutFn(
        function (uid: string) {
            const url = folderNavigation.url(uid);

            if (url) {
                router.prefetch(url, {}, {
                    cacheTags: ["space"],
                });
            }
        },
        75,
        {
            immediate: false,
        },
    )),
});

defineExpose({
    prefetch: folderNavigation.prefetch,
});
</script>

<template>

    <!-- Sidebar background actions -->
    <ContextMenu>
        <ContextMenuTrigger as-child>
            <!-- Navigation sidebar -->
            <Sidebar :class="[transparentSurface, 'border-r border-border']" collapsible="none">
                <SidebarHeader>
                    <SidebarHeaderTitle :icon="LibraryBig">
                        <Link :href="spaceShow.url(`sp-${props.selectedSpace.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError" :title="props.selectedSpace.name">{{ props.selectedSpace.name }}</Link>
                    </SidebarHeaderTitle>

                    <!-- Space Actions -->
                    <SidebarHeaderAction>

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
                                    :disabled="true" />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </SidebarHeaderAction>
                </SidebarHeader>

                <SidebarContent class="gap-2" data-space-folder-tree>
                    <section v-for="(entry, index) in props.selectedSpace.collections" :key="entry.uid" class="min-w-0">
                        <div class="relative flex items-center px-4 gap-1" :data-space-collection="entry.uid">

                            <!-- Collection -->
                            <Caption as-child class="min-w-0 flex-1 py-2 hover:text-foreground">
                                <Link :href="spaceShow.url(`co-${entry.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError">
                                    <Layers class="mr-1.5 shrink-0" aria-hidden="true" />
                                    <span class="sr-only" aria-hidden="true">Collection</span>
                                    <span class="truncate">{{ entry.name }}</span>
                                </Link>
                            </Caption>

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
                                        @trigger="dialogRenameCollection?.show({ spaceUid: props.selectedSpace.uid, uid: entry.uid, name: entry.name })" />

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
                                        @trigger="alertDialogDeleteCollection?.show({ spaceUid: props.selectedSpace.uid, uid: entry.uid, name: entry.name })" />
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        <!-- Folder navigation -->
                        <Tree
                            class="[--tree-base-indent:calc(var(--spacing)*4)] [&_[data-tree-id]]:relative [&_[data-tree-id]]:rounded-none"
                            v-model:expanded-ids="folderNavigation.expandedNodeUids"
                            :nodes="folderNavigation.nodes(entry.folders)"
                            :selected-node-id="props.selectedFolder?.uid"
                            @activate="emit('open-folder', $event.id)"
                            @contextmenu.stop>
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
                                        @trigger="props.clipboard.copy([node.id])" />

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
                                        @trigger="emit('delete-folder', { uid: node.id, name: node.label })" />
                                </ContextMenuContent>
                            </template>
                        </Tree>
                    </section>
                </SidebarContent>

                <SidebarFooter class="h-header-height shrink-0 py-0">
                    <div class="flex items-center gap-2">
                        <Trash2 class="text-foreground-muted" aria-hidden="true" />
                        <Link :href="spaceTrash.url(`sp-${props.selectedSpace.uid}`)" preserve-state view-transition class="text-sm" :on-error="toastFirstValidationError" :aria-current="props.isTrash ? 'page' : undefined">Trash</Link>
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
                </SidebarFooter>
            </Sidebar>
        </ContextMenuTrigger>

        <ContextMenuContent :data-block-hotkeys="blockedHotkeys.overlay" @close-auto-focus.prevent>
            <ContextMenuLabelContainer>
                <ContextMenuLabel>
                    <LibraryBig />
                    <span>{{ props.selectedSpace.name }}</span>
                </ContextMenuLabel>
            </ContextMenuLabelContainer>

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
                :disabled="true" />
        </ContextMenuContent>
    </ContextMenu>

    <DialogRenameCollection ref="dialogRenameCollection" key="dialog-rename-collection" />
    <AlertDialogDeleteCollection ref="alertDialogDeleteCollection" key="alert-dialog-delete-collection" />
</template>

<style></style>
