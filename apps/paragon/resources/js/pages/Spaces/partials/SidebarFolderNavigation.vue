<script setup lang="ts">
import { Link, router } from "@inertiajs/vue3";
import type { QueryParams } from "@/wayfinder";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { reorder } from "@/actions/App/Http/Controllers/CollectionController";
import { ArrowDown, ArrowUp, Folder, FolderOpen, FolderPlus, LibraryBig, MoreHorizontal, Pencil, Trash2 } from "@lucide/vue";
import { reactive, shallowRef, useTemplateRef, watch } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { getFolderPath } from "@/lib/paragon";
import DialogEditSpace from "@/pages/Spaces/partials/DialogEditSpace.vue";
import DialogNewCollection from "@/pages/Spaces/partials/DialogNewCollection.vue";
import DialogRenameCollection from "@/pages/Spaces/partials/DialogRenameCollection.vue";
import AlertDialogDeleteCollection from "@/pages/Spaces/partials/AlertDialogDeleteCollection.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import type { Space, SpaceCollection, SpaceFolder, SpaceFolderMenuItem, SpaceFolderNode, SpaceItem } from "@/types/space";
import ContextMenuFileItems from "@/pages/Spaces/partials/ContextMenuFileItems.vue";

const props = defineProps<{
    config: Omit<InstanceType<typeof ContextMenuFileItems>["$props"], "item">
    space: Space
    collections: SpaceCollection[]
    collection: SpaceCollection | null
    folders: SpaceFolder[]
    selectedFolder: SpaceItem | null
    newFolderDisabled: boolean
    isTrash: boolean
}>();

const emit = defineEmits<{
    "new-folder": [collectionUid: string]
}>();

const editSpaceDialog = useTemplateRef<InstanceType<typeof DialogEditSpace>>("editSpaceDialog");
const newCollectionDialog = useTemplateRef<InstanceType<typeof DialogNewCollection>>("newCollectionDialog");
const spaceEditing = reactive({
    show(): void {
        editSpaceDialog.value?.show({
            uid: props.space.uid,
            name: props.space.name,
            allowedExtensions: props.space.allowedExtensions.join(", "),
        });
    },
});

const collectionActions = reactive({
    showNewCollection(): void {
        newCollectionDialog.value?.show();
    },
});

const renameCollectionDialog = useTemplateRef<InstanceType<typeof DialogRenameCollection>>("renameCollectionDialog");
const deleteCollectionAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogDeleteCollection>>("deleteCollectionAlertDialog");
const emptyTrashAlertDialog = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("emptyTrashAlertDialog");
const moveCollection = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],

        handleSubmit(uid: string, direction: "up" | "down"): void {
            if (this.processing) return;

            const uids = props.collections.map(function (collection) {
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
            this.patch(reorder.url(props.space.uid), {
                only: ["collections"],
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
const folderNavigation = reactive({
    expandedNodeUids: [] as string[],
    contextItem: null as SpaceFolderMenuItem | null,

    nodes(collectionUid: string): SpaceFolderNode[] {
        return props.folders
            .filter(function (folder) {
                return folder.collectionUid === collectionUid;
            })
            .map(function buildNode(folder: SpaceFolder): SpaceFolderNode {
                return {
                    id: folder.uid,
                    label: folder.name,
                    icon: Folder,
                    activeIcon: FolderOpen,
                    children: folder.children.map(buildNode),
                };
            });
    },

    find(uid: string, folders: SpaceFolder[] = props.folders): SpaceFolder | undefined {
        for (const folder of folders) {
            if (folder.uid === uid) return folder;

            const child = folderNavigation.find(uid, folder.children);

            if (child) return child;
        }
    },

    contextmenu(event: MouseEvent): void {
        const uid = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tree-id]")?.dataset.treeId : undefined;
        const folder = uid ? folderNavigation.find(uid) : undefined;

        if (!folder) {
            event.stopImmediatePropagation();

            return;
        }

        folderNavigation.contextItem = {
            uid: folder.uid,
            name: folder.name,
            collectionUid: folder.collectionUid,
            type: "folder",
        };
    },

    url(uid: string): string | null {
        const folder = folderNavigation.find(uid);

        if (!folder) return null;

        const query: QueryParams = {};

        if (props.collection?.uid !== folder.collectionUid || props.isTrash) {
            query.search = null;
        }

        return spaceShow.url(`fo-${uid}`, {
            mergeQuery: query,
        });
    },

    openCollection(uid: string, dragging: boolean = false): void {
        if (!props.collections.some(function (collection) {
            return collection.uid === uid;
        })) {
            return;
        }

        router.get(spaceShow.url(`co-${uid}`), {}, {
            preserveState: true,
            viewTransition: !dragging,

            onError: function (errors) {
                toastFirstValidationError(errors);
            },
        });
    },

    open(uid: string | null, dragging: boolean = false): void {
        if (uid === null) {
            if (props.collection) {
                folderNavigation.openCollection(props.collection.uid, dragging);
            }

            return;
        }

        const url = folderNavigation.url(uid);

        if (!url) return;

        router.get(url, {}, {
            preserveState: true,
            viewTransition: false,

            onError: function (errors) {
                toastFirstValidationError(errors);
            },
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

watch(
    function () {
        return props.selectedFolder?.uid ?? null;
    },
    function (uid) {
        if (uid === null) return;

        const expandedNodeUids = new Set(folderNavigation.expandedNodeUids);

        for (const folder of getFolderPath(props.folders, uid)) {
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
    open: folderNavigation.open,
    openCollection: folderNavigation.openCollection,
    prefetch: folderNavigation.prefetch,
    newCollection: collectionActions.showNewCollection,
});
</script>

<template>

    <!-- Navigation sidebar -->
    <Sidebar size="default" class="bg-transparent solid-surface-none noise-texture-none border-r border-border" collapsible="none">
        <SidebarHeader>
            <div class="flex items-center gap-2">
                <LibraryBig class="text-foreground-muted"/>
                <h1 class="text-sm" :title="props.space.name">
                    <Link :href="spaceShow.url(`sp-${props.space.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError">{{ props.space.name }}</Link>
                </h1>
            </div>

            <!-- Edit Space -->
            <Tooltip>
                <TooltipTrigger as-child>
                    <Button type="button" variant="ghost" size="icon-sm" @click.exact="spaceEditing.show()">
                        <MoreHorizontal class="text-foreground-muted" />
                        <span class="sr-only">Edit Space</span>
                    </Button>
                </TooltipTrigger>

                <TooltipContent>Edit Space</TooltipContent>
            </Tooltip>
        </SidebarHeader>

        <SidebarContent class="gap-2" data-space-folder-tree>

            <!-- Trash -->
            <section class="flex min-w-0 items-center gap-1 px-4">

                <!-- Trash -->
                <Caption as-child :variant="props.isTrash ? 'foreground' : 'subtle'" class="min-w-0 flex-1 py-2 hover:text-foreground">
                    <Link :href="spaceTrash.url(`sp-${props.space.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError" :aria-current="props.isTrash ? 'page' : undefined">
                        <span>Trash</span>
                    </Link>
                </Caption>

                <!-- Trash Actions -->
                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="icon-sm" class="text-foreground-subtle" title="Trash Actions">
                            <MoreHorizontal aria-hidden="true" />
                            <span class="sr-only">Trash Actions</span>
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="start">

                        <!-- Empty Trash -->
                        <DropdownMenuItem variant="destructive" @select="emptyTrashAlertDialog?.show()">
                            <Trash2 aria-hidden="true" />
                            <span>Empty Trash</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </section>

            <section v-for="(entry, index) in props.collections" :key="entry.uid" class="min-w-0">
                <div class="flex items-center px-4 gap-1">

                    <!-- Collection -->
                    <Caption as-child class="min-w-0 flex-1 py-2 hover:text-foreground" :data-space-collection="entry.uid">
                        <Link :href="spaceShow.url(`co-${entry.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError">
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
                            <DropdownMenuItem :disabled="props.newFolderDisabled" @select="emit('new-folder', entry.uid)">
                                <FolderPlus />
                                <span>New Folder</span>
                            </DropdownMenuItem>

                            <!-- Rename Collection -->
                            <DropdownMenuItem @select="renameCollectionDialog?.show({uid: entry.uid, name: entry.name})">
                                <Pencil />
                                <span>Rename Collection</span>
                            </DropdownMenuItem>

                            <!-- Move Up -->
                            <DropdownMenuItem :disabled="index === 0 || moveCollection.processing" @select="moveCollection.handleSubmit(entry.uid, 'up')">
                                <ArrowUp />
                                <span>Move Up</span>
                            </DropdownMenuItem>

                            <!-- Move Down -->
                            <DropdownMenuItem :disabled="index === props.collections.length - 1 || moveCollection.processing" @select="moveCollection.handleSubmit(entry.uid, 'down')">
                                <ArrowDown />
                                <span>Move Down</span>
                            </DropdownMenuItem>

                            <!-- Delete Collection -->
                            <DropdownMenuItem :disabled="!entry.empty" @select="deleteCollectionAlertDialog?.show({uid: entry.uid, name: entry.name})">
                                <Trash2 />
                                <span>Delete Collection</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <!-- File context menu -->
                <ContextMenu>
                    <ContextMenuTrigger as-child>

                        <!-- Folder navigation -->
                        <Tree
                            class="[--tree-base-indent:calc(var(--spacing)*4)] [&_[data-tree-id]]:rounded-none"
                            v-model:expanded-ids="folderNavigation.expandedNodeUids"
                            :nodes="folderNavigation.nodes(entry.uid)"
                            :selected-node-id="props.selectedFolder?.uid"
                            @contextmenu.capture="folderNavigation.contextmenu($event)"
                            @activate="folderNavigation.open($event.id)">
                        </Tree>
                    </ContextMenuTrigger>

                    <ContextMenuFileItems v-if="folderNavigation.contextItem" v-bind="props.config" @close-auto-focus.prevent :item="folderNavigation.contextItem" />
                </ContextMenu>
            </section>
        </SidebarContent>
    </Sidebar>

    <DialogEditSpace ref="editSpaceDialog" />
    <DialogNewCollection ref="newCollectionDialog" :space-uid="props.space.uid" />
    <DialogRenameCollection ref="renameCollectionDialog" :space-uid="props.space.uid" />
    <AlertDialogDeleteCollection ref="deleteCollectionAlertDialog" :space-uid="props.space.uid" />
    <AlertDialogEmptyTrash ref="emptyTrashAlertDialog" :space-uid="props.space.uid" />
</template>

<style></style>
