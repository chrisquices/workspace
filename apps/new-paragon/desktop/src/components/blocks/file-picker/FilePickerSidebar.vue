<script setup lang="ts">
import { ChevronDown, Lens } from "@lucide/vue";
import { Button } from "@/components/primitives/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import {
    ParagonSidebar,
    ParagonSidebarContent,
    ParagonSidebarHeader,
    ParagonSidebarHeaderTitle,
    ParagonSidebarSection,
    ParagonSidebarSectionHeading,
    ParagonSidebarSeparator,
    ParagonSidebarTree,
} from "@/components/blocks/paragon-sidebar";
import { collectionIcon, useSpaceFolderTree } from "@/lib/paragon";
import type { Space, SpaceCollection, SpaceFolder } from "@/types/space";

const props = defineProps<{
    spaces: Space[]
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceFolder | null
}>();

const emit = defineEmits<{
    "select-space": [uid: string]
    "select": [collectionUid: string, folderUid?: string]
}>();

const { expandedNodeUids, nodes } = useSpaceFolderTree(props);
</script>

<template>

    <!-- Space navigation -->
    <ParagonSidebar ref="paragonSidebar" key="paragon-sidebar" size="sm">
        <ParagonSidebarHeader ref="paragonSidebarHeader" key="paragon-sidebar-header">
            <ParagonSidebarHeaderTitle
                ref="paragonSidebarHeaderTitle"
                key="paragon-sidebar-header-title"
                :icon="Lens">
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
            </ParagonSidebarHeaderTitle>
        </ParagonSidebarHeader>

        <ParagonSidebarContent
            ref="paragonSidebarContent"
            key="paragon-sidebar-content"
            data-space-folder-tree>
            <template v-for="(entry, index) in props.selectedSpace.collections" :key="entry.uid">

                <!-- Separator -->
                <ParagonSidebarSeparator v-if="index > 0" ref="paragonSidebarSeparator">
                </ParagonSidebarSeparator>

                <ParagonSidebarSection ref="paragonSidebarSection">
                    <ParagonSidebarSectionHeading
                        ref="paragonSidebarSectionHeading"
                        :key="`paragon-sidebar-section-heading-${entry.uid}`"
                        as-child
                        :data-space-collection="entry.uid">

                        <!-- Collection -->
                        <Button
                            type="button"
                            variant="ghost"
                            variant-on-hover="ghost"
                            size="sm"
                            :aria-current="entry.uid === props.selectedCollection?.uid && !props.selectedFolder ? 'true' : undefined"
                            @click="emit('select', entry.uid)">
                            <component :is="collectionIcon(entry.icon)" class="size-4" aria-hidden="true" />
                            <span class="sr-only" aria-hidden="true">Collection</span>
                            <span class="truncate">{{ entry.name }}</span>
                            <small class="shrink-0 text-xs text-foreground-subtle">({{ entry.itemCount }})</small>
                        </Button>
                    </ParagonSidebarSectionHeading>

                    <!-- Folder navigation -->
                    <ParagonSidebarTree
                        ref="paragonSidebarTree"
                        :key="`paragon-sidebar-tree-${entry.uid}`"
                        v-model:expanded-ids="expandedNodeUids"
                        :nodes="nodes(entry.folders)"
                        :selected-node-id="props.selectedFolder?.uid"
                        @contextmenu.stop
                        @activate="emit('select', entry.uid, $event.id)">
                    </ParagonSidebarTree>
                </ParagonSidebarSection>
            </template>
        </ParagonSidebarContent>
    </ParagonSidebar>
</template>
