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
import { collectionIcon } from "@/pages/Spaces/space-settings";
import { useSpaceFolderTree } from "@/pages/Spaces/space-folder-tree";
import type { SpaceCollection } from "@/pages/Spaces/space-browser";
import type { FolderEntry } from "../../../bridge";

const props = defineProps<{
    spaces: FolderEntry[]
    selectedSpace: FolderEntry & { uid: string; collections: SpaceCollection[] }
    selectedCollection: SpaceCollection | null
    selectedFolder: { uid: string } | null
}>();

const emit = defineEmits<{
    "select-space": [name: string]
    "select": [path: string]
}>();

const { roots, expandedPaths } = useSpaceFolderTree(props);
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
                                :key="space.name"
                                :value="space.name"
                                @select="emit('select-space', space.name)">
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
                            <small v-if="entry.recordId && roots.has(entry.recordId)" class="shrink-0 text-xs text-foreground-subtle">({{ roots.get(entry.recordId)?.itemCount }})</small>
                        </Button>
                    </ParagonSidebarSectionHeading>

                    <!-- Folder navigation -->
                    <ParagonSidebarTree
                        ref="paragonSidebarTree"
                        :key="`paragon-sidebar-tree-${entry.uid}`"
                        v-model:expanded-ids="expandedPaths"
                        :nodes="entry.recordId ? roots.get(entry.recordId)?.folders : []"
                        :selected-node-id="props.selectedFolder?.uid"
                        @contextmenu.stop
                        @activate="emit('select', $event.id)">
                    </ParagonSidebarTree>
                </ParagonSidebarSection>
            </template>
        </ParagonSidebarContent>
    </ParagonSidebar>
</template>
