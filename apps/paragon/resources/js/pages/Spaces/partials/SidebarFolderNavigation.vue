<script setup lang="ts">
import { Link, router } from "@inertiajs/vue3";
import type { QueryParams } from "@/wayfinder";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { reorder } from "@/actions/App/Http/Controllers/CollectionController";
import { ArrowDown, ArrowUp, Folder, FolderPlus, LibraryBig, MoreHorizontal, Pencil, Plus, Search, Settings, Trash2 } from "@lucide/vue";
import { reactive, useTemplateRef, watch } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { getFolderPath } from "@/lib/paragon";
import EditSpaceDialog from "@/pages/Spaces/partials/EditSpaceDialog.vue";
import NewCollectionDialog from "@/pages/Spaces/partials/NewCollectionDialog.vue";
import RenameCollectionDialog from "@/pages/Spaces/partials/RenameCollectionDialog.vue";
import DeleteCollectionAlertDialog from "@/pages/Spaces/partials/DeleteCollectionAlertDialog.vue";
import type { Space, SpaceCollection, SpaceFolder, SpaceFolderMenuItem, SpaceFolderNode, SpaceItem } from "@/types/space";
import UtilityBar from "@/components/UtilityBar.vue";

const props = defineProps<{
    space: Space
    collections: SpaceCollection[]
    collection: SpaceCollection | null
    folders: SpaceFolder[]
    selectedFolder: SpaceItem | null
    isTrash: boolean
}>();

const emit = defineEmits<{ "new-folder": [collectionUid: string] }>();

const editSpaceDialog = useTemplateRef<InstanceType<typeof EditSpaceDialog>>("editSpaceDialog");
const newCollectionDialog = useTemplateRef<InstanceType<typeof NewCollectionDialog>>("newCollectionDialog");

function showNewCollection(): void {
    newCollectionDialog.value?.show();
}

const renameCollectionDialog = useTemplateRef<InstanceType<typeof RenameCollectionDialog>>("renameCollectionDialog");
const deleteCollectionAlertDialog = useTemplateRef<InstanceType<typeof DeleteCollectionAlertDialog>>("deleteCollectionAlertDialog");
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
            folderPrefetch.stop();

            return;
        }

        if (event.buttons || event.pointerType === "touch") {
            return;
        }

        const uid = folder.dataset.treeId ?? (props.isTrash ? undefined : folder.dataset.spaceFolder);

        if (uid) folderPrefetch.start(uid);
    },
});

watch(function () {
    return props.selectedFolder?.uid ?? null;
}, function (uid) {
    if (uid === null) return;

    const expandedNodeUids = new Set(folderNavigation.expandedNodeUids);

    for (const folder of getFolderPath(props.folders, uid)) {
        if (folder.children.length > 0) expandedNodeUids.add(folder.uid);
    }

    folderNavigation.expandedNodeUids = [...expandedNodeUids];
}, { immediate: true });

const folderPrefetch = useTimeoutFn(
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
);

defineExpose({
    open: folderNavigation.open,
    openCollection: folderNavigation.openCollection,
    prefetch: folderNavigation.prefetch,
    newCollection: showNewCollection,
});
</script>

<template>
    <Sidebar size="default" class="shrink-0 bg-transparent solid-surface-none noise-texture-none border-r border-border" collapsible="none">
        <SidebarHeader class="pr-2">
            <div class="flex items-center gap-2">
                <LibraryBig />
                <h1 :title="props.space.name">
                    <Link :href="spaceShow.url(`sp-${props.space.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError">{{ props.space.name }}</Link>
                </h1>
            </div>

            <!-- Edit Space -->
            <Tooltip>
                <TooltipTrigger as-child>
                    <Button type="button" variant="ghost" size="icon-sm" @click.exact="editSpaceDialog?.show({uid: props.space.uid, name: props.space.name, allowed_extensions: props.space.allowedExtensions.join(', ')})">
                        <Settings />
                        <span class="sr-only">Edit Space</span>
                    </Button>
                </TooltipTrigger>

                <TooltipContent>Edit Space</TooltipContent>
            </Tooltip>
        </SidebarHeader>

        <SidebarContent class="gap-3 pt-0" data-space-folder-tree>
            <UtilityBar>

                <!-- New Collection -->
                <Tooltip>
                    <TooltipTrigger as-child>

                        <!-- New Collection -->
                        <Button type="button" variant="ghost" size="icon-sm" class="text-foreground-muted transition-opacity hover:text-foreground focus-visible:text-foreground" @click.exact="showNewCollection()">
                            <Plus />
                            <span class="sr-only">New Collection</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent>New Collection</TooltipContent>
                </Tooltip>

                <!-- Search in Space -->
                <Tooltip>
                    <TooltipTrigger as-child>

                        <!-- Search in Space -->
                        <Button type="button" variant="ghost" size="icon-sm" class="text-foreground-muted transition-opacity hover:text-foreground focus-visible:text-foreground">
                            <Search />
                            <span class="sr-only">Search in Space</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent>Search in Space</TooltipContent>
                </Tooltip>

            </UtilityBar>

            <section v-for="(collection, index) in props.collections" :key="collection.uid" class="min-w-0">
                <div class="flex items-center gap-1 px-2">

                    <!-- Open Collection -->
                    <Caption as-child class="min-w-0 flex-1 px-3 py-2 hover:text-foreground" :data-space-collection="collection.uid">
                        <Link :href="spaceShow.url(`co-${collection.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError">
                            <span class="truncate">{{ collection.name }}</span>
                        </Link>
                    </Caption>

                    <!-- Collection Actions -->
                    <DropdownMenu>
                        <DropdownMenuTrigger as-child>

                            <!-- Collection Actions -->
                            <Button type="button" variant="ghost" size="icon-sm" class="text-foreground-subtle" title="Collection Actions">
                                <MoreHorizontal />
                                <span class="sr-only">Collection Actions</span>
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="start">

                            <!-- New Folder -->
                            <DropdownMenuItem @select="emit('new-folder', collection.uid)">
                                <FolderPlus />
                                <span>New Folder</span>
                            </DropdownMenuItem>

                            <!-- Rename Collection -->
                            <DropdownMenuItem @select="renameCollectionDialog?.show({uid: collection.uid, name: collection.name})">
                                <Pencil />
                                <span>Rename Collection</span>
                            </DropdownMenuItem>

                            <!-- Move Up -->
                            <DropdownMenuItem :disabled="index === 0 || moveCollection.processing" @select="moveCollection.handleSubmit(collection.uid, 'up')">
                                <ArrowUp />
                                <span>Move Up</span>
                            </DropdownMenuItem>

                            <!-- Move Down -->
                            <DropdownMenuItem :disabled="index === props.collections.length - 1 || moveCollection.processing" @select="moveCollection.handleSubmit(collection.uid, 'down')">
                                <ArrowDown />
                                <span>Move Down</span>
                            </DropdownMenuItem>

                            <!-- Delete Collection -->
                            <DropdownMenuItem :disabled="!collection.empty" @select="deleteCollectionAlertDialog?.show({uid: collection.uid, name: collection.name})">
                                <Trash2 />
                                <span>Delete Collection</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <ContextMenu>
                    <ContextMenuTrigger as-child>
                        <Tree
                            v-model:expanded-ids="folderNavigation.expandedNodeUids"
                            :nodes="folderNavigation.nodes(collection.uid)"
                            :selected-node-id="props.selectedFolder?.uid"
                            @contextmenu.capture="folderNavigation.contextmenu($event)"
                            @activate="folderNavigation.open($event.id)">
                        </Tree>
                    </ContextMenuTrigger>

                    <slot v-if="folderNavigation.contextItem" name="context-menu" :item="folderNavigation.contextItem" />
                </ContextMenu>
            </section>
        </SidebarContent>

        <SidebarFooter class="px-0">
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton as-child :is-active="props.isTrash">
                        <Link :href="spaceTrash.url(`sp-${props.space.uid}`)" preserve-state view-transition :aria-current="props.isTrash ? 'page' : undefined" :on-error="toastFirstValidationError">
                            <Trash2 aria-hidden="true" />
                            <span>Trash</span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        </SidebarFooter>

        <EditSpaceDialog ref="editSpaceDialog" />

        <NewCollectionDialog ref="newCollectionDialog" :space-uid="props.space.uid" />

        <RenameCollectionDialog ref="renameCollectionDialog" :space-uid="props.space.uid" />

        <DeleteCollectionAlertDialog ref="deleteCollectionAlertDialog" :space-uid="props.space.uid" />
    </Sidebar>
</template>

<style></style>
