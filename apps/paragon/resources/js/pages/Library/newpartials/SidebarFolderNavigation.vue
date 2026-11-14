<script setup lang="ts">
import { router } from "@inertiajs/vue3";
import type { QueryParams } from "@/wayfinder";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";
import { Folder, House, LibraryBig, Settings2, Trash2 } from "@lucide/vue";
import { computed, reactive, ref, useTemplateRef } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { ContextMenu, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import EditLibraryDialog from "@/pages/Library/newpartials/EditLibraryDialog.vue";
import type { Library, LibraryFolder, LibraryFolderMenuItem, LibraryFolderNode } from "@/types/library";

const props = defineProps<{
    library: Library;
    folders: LibraryFolder[];
    selectedFolder: LibraryFolder[];
}>();

// region --- Edit Library ---------------------------------------------------------------------------------------------
const editLibraryDialog = useTemplateRef<InstanceType<typeof EditLibraryDialog>>("editLibraryDialog");
// endregion

const folderTree = reactive({
    nodes: computed(function (): LibraryFolderNode[] {
        return props.folders.map(function buildNode(folder: LibraryFolder): LibraryFolderNode {
            return {
                id: folder.uid,
                label: folder.name,
                icon: folder.uid === "/" ? House : Folder,
                children: folder.children.map(buildNode),
            };
        });
    }),

    expandedNodeUids: ref<string[]>([]),

    contextItem: null as LibraryFolderMenuItem | null,

    contextmenu(event: MouseEvent): void {
        const uid = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tree-id]")?.dataset.treeId : undefined;
        const folder = uid && uid !== "/" ? findFolder(props.folders, uid) : null;
        if (!folder) {
            event.stopImmediatePropagation();
            return;
        }

        this.contextItem = {uid: folder.uid, name: folder.name, type: "folder"};
    },
});

function findFolder(folders: LibraryFolder[], uid: string): LibraryFolder | undefined {
    for (const folder of folders) {
        if (folder.uid === uid) return folder;
        const child = findFolder(folder.children, uid);
        if (child) return child;
    }
}

const folderNavigation = reactive({
    url(uid: string): string {
        const query: QueryParams = {folder: uid === "/" ? null : uid};
        if (props.selectedFolder.at(-1)?.uid === "trash") query.search = null;

        return libraryIndex.url(props.library.uid, {mergeQuery: query});
    },

    open(uid: string, preserveState: boolean = false): void {
        if (uid === "trash") {
            router.get(libraryTrash.url(props.library.uid, {
                mergeQuery: {
                    folder: null,
                    search: null,
                    types: null,
                },
            }), {}, {
                viewTransition: true,
                preserveState: true,
                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });

            return;
        }

        router.get(folderNavigation.url(uid), {}, {
            preserveState: true,
            viewTransition: !preserveState,
            onError: function (errors) {
                toastFirstValidationError(errors);
            },
        });
    },

    prefetch(event: PointerEvent): void {
        const folder = folderTarget(event.target);
        if (!folder || folder === folderTarget(event.relatedTarget)) return;

        if (event.type === "pointerout") {
            folderPrefetch.stop();
            return;
        }

        if (event.buttons || event.pointerType === "touch") return;

        const uid = folder.dataset.treeId ?? (props.selectedFolder.at(-1)?.uid === "trash" ? undefined : folder.dataset.libraryFolder);
        if (uid) folderPrefetch.start(uid);
    },
});

const folderPrefetch = useTimeoutFn(function (uid: string) {
    router.prefetch(folderNavigation.url(uid), {}, {cacheTags: ["library"]});
}, 75, {immediate: false});

function folderTarget(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element
        ? target.closest<HTMLElement>("[data-slot=grid] [data-library-folder], [data-library-folder-tree] [data-tree-id]")
        : null;
}

defineExpose({
    open: folderNavigation.open,
    prefetch: folderNavigation.prefetch,
});
</script>

<template>
    <Sidebar size="default" class="shrink-0 border-r border-border" collapsible="none">
        <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
            <div class="flex min-w-0 items-center gap-2">
                <LibraryBig class="size-4 shrink-0" />
                <h1 class="truncate font-semibold tracking-wide" :title="props.library.name">{{ props.library.name }}</h1>
            </div>

            <Button type="button" variant="ghost" size="icon-sm" title="Edit Library" @click="editLibraryDialog?.show({uid: props.library.uid, name: props.library.name, allowed_extensions: props.library.allowedExtensions.join(', ')})">
                <Settings2 />
                <span class="sr-only">Edit Library</span>
            </Button>
        </SidebarHeader>

        <SidebarContent data-library-folder-tree class="pt-0">

            <ContextMenu>
                <ContextMenuTrigger as-child>
                    <Tree v-model:expanded-ids="folderTree.expandedNodeUids" :nodes="folderTree.nodes" :selected-node-id="props.selectedFolder.at(-1)?.uid ?? '/'" @activate="folderNavigation.open($event.id)" @contextmenu.capture="folderTree.contextmenu($event)" />
                </ContextMenuTrigger>
                <slot v-if="folderTree.contextItem" name="context-menu" :item="folderTree.contextItem" />
            </ContextMenu>
        </SidebarContent>

        <SidebarFooter>

            <Button type="button" :variant="props.selectedFolder.at(-1)?.uid === 'trash' ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" title="Trash" aria-label="Trash" @click="folderNavigation.open('trash')">
                <Trash2 />
                <span>Trash</span>
            </Button>
        </SidebarFooter>
        <EditLibraryDialog ref="editLibraryDialog" />
    </Sidebar>
</template>
