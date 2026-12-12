<script setup lang="ts">
import { ChevronDown, Folder, FolderOpen, Layers, Lens } from "@lucide/vue";
import { computed, reactive, watch } from "vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Caption } from "workspace-packages/ui/caption";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import { Tree } from "workspace-packages/ui/tree";
import { getFolderPath } from "@/lib/paragon";
import type { Space, SpaceCollection, SpaceFolder, SpaceFolderNode } from "@/types/space";

const props = defineProps<{
    spaces: Space[]
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceFolder | null
}>();

const emit = defineEmits<{
    "select-space": [uid: string]
    select: [collectionUid: string, folderUid?: string]
}>();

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
</script>

<template>

    <!-- Navigation sidebar -->
    <Sidebar size="sm" :class="[transparentSurface, 'border-r border-border']" collapsible="none">
        <SidebarHeader>
            <SidebarHeaderTitle :icon="Lens" class="w-full [&>h2]:flex-1">
                <!-- Select space -->
                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="w-full justify-between px-0!" title="Select space">
                            <span class="truncate">{{ props.selectedSpace.name }}</span>
                            <ChevronDown aria-hidden="true" />
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="start">
                        <DropdownMenuRadioGroup :model-value="props.selectedSpace.uid">
                            <DropdownMenuRadioItem
                                v-for="space in props.spaces"
                                :key="space.uid"
                                :value="space.uid"
                                @select="emit('select-space', space.uid)">
                                {{ space.name }}
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarHeaderTitle>
        </SidebarHeader>

        <SidebarContent class="gap-2" data-space-folder-tree>
            <section v-for="entry in props.selectedSpace.collections" :key="entry.uid" class="min-w-0">
                <div class="relative flex items-center px-4 gap-1" :data-space-collection="entry.uid">

                    <!-- Collection -->
                    <Caption as-child class="min-w-0 flex-1 py-2 hover:text-foreground">
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="justify-start gap-2 px-0!" :aria-pressed="entry.uid === props.selectedCollection?.uid && !props.selectedFolder" @click="emit('select', entry.uid)">
                            <Layers class="size-4" aria-hidden="true" />
                            <span class="sr-only" aria-hidden="true">Collection</span>
                            <span class="truncate">{{ entry.name }}</span>
                        </Button>
                    </Caption>
                </div>

                <!-- Folder navigation -->
                <Tree
                    class="[--tree-base-indent:calc(var(--spacing)*4)] [&_[data-tree-id]]:relative [&_[data-tree-id]]:rounded-none"
                    v-model:expanded-ids="folderNavigation.expandedNodeUids"
                    :nodes="folderNavigation.nodes(entry.folders)"
                    :selected-node-id="props.selectedFolder?.uid"
                    @activate="emit('select', entry.uid, $event.id)"
                    @contextmenu.stop />
            </section>
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
