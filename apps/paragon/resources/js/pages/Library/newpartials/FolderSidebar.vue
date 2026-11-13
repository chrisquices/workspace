<script setup lang="ts">
import { router } from "@inertiajs/vue3";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";
import { Folder, House, Trash2 } from "@lucide/vue";
import { computed, reactive } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { useLocalPreference } from "@/lib/local-preferences";
import type { LibraryFolder, LibraryFolderNode } from "@/types/library";

const props = defineProps<{
    folders: LibraryFolder[];
    selectedFolder: LibraryFolder[];
}>();

// region --- Folder Tree ----------------------------------------------------------------------------------------------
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

    expandedNodeUids: useLocalPreference("library.expanded-folder-uids"),
});
// endregion

// region --- Folder Navigation --------------------------------------------------------------------------------------
const folderNavigation = reactive({
    open(uid: string): void {
        if (uid === "trash") {
            router.get(libraryTrash.url({
                mergeQuery: {
                    folder: null,
                    search: null,
                    types: null,
                },
            }), {}, {
                viewTransition: true,
            });

            return;
        }

        const folder = uid === "/" ? null : uid;

        router.get(libraryIndex.url({
            mergeQuery: props.selectedFolder.at(-1)?.uid === "trash" ? {
                folder: folder,
                search: null,
            } : {
                folder: folder,
            },
        }), {}, {
            viewTransition: true,
        });
    },
});

defineExpose({
    open: folderNavigation.open,
});
// endregion
</script>

<template>
    <!-- Library sidebar -->
    <Sidebar size="default" class="shrink-0 border-r border-border" collapsible="none">
        <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
            <h1 class="font-semibold tracking-wide">Library</h1>

        </SidebarHeader>

        <!-- Library content -->
        <SidebarContent data-library-folder-tree>

            <!-- Library folders -->
            <Tree v-model:expanded-ids="folderTree.expandedNodeUids" :data="folderTree.nodes" :selected-id="props.selectedFolder.at(-1)?.uid ?? '/'" @activate="folderNavigation.open($event.id)" />
        </SidebarContent>

        <!-- Trash navigation -->
        <SidebarFooter>

            <!-- Trash -->
            <Button type="button" :variant="props.selectedFolder.at(-1)?.uid === 'trash' ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" title="Trash" aria-label="Trash" @click="folderNavigation.open('trash')">
                <Trash2 />
                <span>Trash</span>
            </Button>
        </SidebarFooter>
    </Sidebar>
</template>
