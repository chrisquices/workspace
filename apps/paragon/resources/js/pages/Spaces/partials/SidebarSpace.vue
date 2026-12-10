<script setup lang="ts">
import { Link, router } from "@inertiajs/vue3";
import type { QueryParams } from "@/wayfinder";
import { show as spaceShow, trash as spaceTrash } from "@/routes/spaces";
import { reorder } from "@/actions/App/Http/Controllers/CollectionController";
import { ArrowDown, ArrowUp, Folder, FolderOpen, LibraryBig, MoreHorizontal, Pencil, Trash2 } from "@lucide/vue";
import { computed, reactive, shallowRef, useTemplateRef, watch } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { getFolderPath } from "@/lib/paragon";
import DialogEditSpace from "@/pages/Spaces/partials/DialogEditSpace.vue";
import DialogNewCollection from "@/pages/Spaces/partials/DialogNewCollection.vue";
import DialogRenameCollection from "@/pages/Spaces/partials/DialogRenameCollection.vue";
import AlertDialogDeleteCollection from "@/pages/Spaces/partials/AlertDialogDeleteCollection.vue";
import AlertDialogEmptyTrash from "@/pages/Spaces/partials/AlertDialogEmptyTrash.vue";
import type { SelectedSpace, SpaceCollection, SpaceFolder, SpaceFolderNode, SpaceItem } from "@/types/space";

const props = defineProps<{
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    isTrash: boolean
}>();

const dialogEditSpace = useTemplateRef<InstanceType<typeof DialogEditSpace>>("dialogEditSpace");
const dialogNewCollection = useTemplateRef<InstanceType<typeof DialogNewCollection>>("dialogNewCollection");
const spaceEditing = reactive({
    show(): void {
        dialogEditSpace.value?.show({
            uid: props.selectedSpace.uid,
            name: props.selectedSpace.name,
            allowedExtensions: props.selectedSpace.allowedExtensions.join(", "),
        });
    },
});

const collectionActions = reactive({
    showNewCollection(): void {
        dialogNewCollection.value?.show();
    },
});

const dialogRenameCollection = useTemplateRef<InstanceType<typeof DialogRenameCollection>>("dialogRenameCollection");
const alertDialogDeleteCollection = useTemplateRef<InstanceType<typeof AlertDialogDeleteCollection>>("alertDialogDeleteCollection");
const alertDialogEmptyTrash = useTemplateRef<InstanceType<typeof AlertDialogEmptyTrash>>("alertDialogEmptyTrash");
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

    openCollection(uid: string, dragging: boolean = false): void {
        if (!props.selectedSpace.collections.some(function (collection) {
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
            if (props.selectedCollection) {
                folderNavigation.openCollection(props.selectedCollection.uid, dragging);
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
                <LibraryBig class="text-foreground-muted" />
                <span class="text-sm" :title="props.selectedSpace.name">
                    <Link :href="spaceShow.url(`sp-${props.selectedSpace.uid}`)" preserve-state view-transition :on-error="toastFirstValidationError">{{ props.selectedSpace.name }}</Link>
                </span>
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
            <section v-for="(entry, index) in props.selectedSpace.collections" :key="entry.uid" class="min-w-0">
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

                            <!-- Rename Collection -->
                            <DropdownMenuItem @select="dialogRenameCollection?.show({uid: entry.uid, name: entry.name})">
                                <Pencil />
                                <span>Rename Collection</span>
                            </DropdownMenuItem>

                            <!-- Move Up -->
                            <DropdownMenuItem :disabled="index === 0 || moveCollection.processing" @select="moveCollection.handleSubmit(entry.uid, 'up')">
                                <ArrowUp />
                                <span>Move Up</span>
                            </DropdownMenuItem>

                            <!-- Move Down -->
                            <DropdownMenuItem :disabled="index === props.selectedSpace.collections.length - 1 || moveCollection.processing" @select="moveCollection.handleSubmit(entry.uid, 'down')">
                                <ArrowDown />
                                <span>Move Down</span>
                            </DropdownMenuItem>

                            <!-- Delete Collection -->
                            <DropdownMenuItem :disabled="!entry.empty" @select="alertDialogDeleteCollection?.show({uid: entry.uid, name: entry.name})">
                                <Trash2 />
                                <span>Delete Collection</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <!-- Folder navigation -->
                <Tree
                    class="[--tree-base-indent:calc(var(--spacing)*4)] [&_[data-tree-id]]:rounded-none"
                    v-model:expanded-ids="folderNavigation.expandedNodeUids"
                    :nodes="folderNavigation.nodes(entry.folders)"
                    :selected-node-id="props.selectedFolder?.uid"
                    @activate="folderNavigation.open($event.id)">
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
                    <DropdownMenuItem @select="alertDialogEmptyTrash?.show()">
                        <Trash2 aria-hidden="true" />
                        <span>Empty Trash</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </SidebarFooter>
    </Sidebar>

    <DialogEditSpace ref="dialogEditSpace" key="dialog-edit-space" />
    <DialogNewCollection
        ref="dialogNewCollection"
        key="dialog-new-collection"
        :space-uid="props.selectedSpace.uid" />

    <DialogRenameCollection
        ref="dialogRenameCollection"
        key="dialog-rename-collection"
        :space-uid="props.selectedSpace.uid" />

    <AlertDialogDeleteCollection
        ref="alertDialogDeleteCollection"
        key="alert-dialog-delete-collection"
        :space-uid="props.selectedSpace.uid" />

    <AlertDialogEmptyTrash
        ref="alertDialogEmptyTrash"
        key="alert-dialog-empty-trash"
        :selected-space="props.selectedSpace" />
</template>

<style></style>
