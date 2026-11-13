<script setup lang="ts">
import { router, Link } from "@inertiajs/vue3";
import { Folder, FolderPlus, House, Plus, Trash2 } from "@lucide/vue";
import { computed, reactive, useTemplateRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuItem } from "workspace-packages/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarHeader, SidebarFooter } from "workspace-packages/ui/sidebar";
import { Tree } from "workspace-packages/ui/tree";
import { index as libraryIndex, trash as libraryTrash } from "@/actions/App/Http/Controllers/LibraryController";
import { useLocalPreference } from "@/lib/local-preferences";
import type { LibraryFolder, LibraryFolderNode } from "@/types/library";
import UploadPanel from "@/pages/Library/newpartials/UploadPanel.vue";

const props = defineProps<{
    folders: LibraryFolder[];
    selectedFolder: LibraryFolder[];
    isTrash: boolean;
    search: string;
    sortBy: "name" | "type" | "size" | "created_at";
    sortDirection: "asc" | "desc";
}>();

const emit = defineEmits<{
    "new-folder": [];
}>();

const uploadPanel = useTemplateRef<InstanceType<typeof UploadPanel>>("uploadPanel");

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
        const folder = uid === "/" ? null : uid;
        const search = props.isTrash ? null : props.search || null;

        router.get(libraryIndex.url({
            mergeQuery: {
                folder: folder,
                search: search,
            },
        }), {}, {
            viewTransition: true,
        });
    },
});

defineExpose({
    open: folderNavigation.open,
    pickFiles: function (): void {
        uploadPanel.value?.pickFiles();
    },
    canPickFiles: computed(function () {
        return uploadPanel.value?.canPickFiles ?? false;
    }),
});
// endregion
</script>

<template>
    <!-- Library sidebar -->
    <Sidebar size="default" class="shrink-0 border-r border-border" collapsible="none">
        <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
            <h1 class="font-semibold tracking-wide">Library</h1>

            <!-- New -->
            <DropdownMenu>
                <DropdownMenuTrigger as-child :disabled="props.isTrash">

                    <!-- New -->
                    <Button type="button" variant="ghost" size="icon" :disabled="props.isTrash" title="New" aria-label="New">
                        <Plus />
                        <span class="sr-only">New</span>
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">

                    <!-- New Folder -->
                    <DropdownMenuItem @select="emit('new-folder')">
                        <FolderPlus />
                        <span>New Folder</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </SidebarHeader>

        <!-- Library uploads -->
        <UploadPanel ref="uploadPanel" :selected-folder="props.selectedFolder" :disabled="props.isTrash" />

        <!-- Library content -->
        <SidebarContent data-library-folder-tree>

            <!-- Library folders -->
            <Tree v-model:expanded-ids="folderTree.expandedNodeUids" :data="folderTree.nodes" :selected-id="props.isTrash ? undefined : props.selectedFolder.at(-1)?.uid ?? '/'" @activate="folderNavigation.open($event.id)" />
        </SidebarContent>

        <!-- Trash navigation -->
        <SidebarFooter>

            <!-- Trash -->
            <Button :as="Link" type="button" :href="libraryTrash({query: {sortBy: props.sortBy, sortDirection: props.sortDirection}})" view-transition prefetch cache-tags="library" :variant="props.isTrash ? 'secondary' : 'ghost'" size="default" class="w-full justify-start" title="Trash" aria-label="Trash">
                <Trash2 />
                <span>Trash</span>
            </Button>
        </SidebarFooter>
    </Sidebar>
</template>
