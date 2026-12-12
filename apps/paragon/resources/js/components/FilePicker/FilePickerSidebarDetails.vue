<script setup lang="ts">
import { ChevronDown, Info } from "@lucide/vue";
import { computed } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { Caption } from "workspace-packages/ui/caption";
import { CardFan } from "workspace-packages/ui/card-fan";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "workspace-packages/ui/grid";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { Spinner } from "workspace-packages/ui/spinner";
import { transparentSurface } from "workspace-packages/ui/utils";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview, FileProperties, FileTags } from "@/components/File";
import { useLocalPreference } from "@/lib/local-preferences";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    selectedFiles: SpaceItem[]
}>();

const selectedFile = computed(() => props.selectedFiles.length === 1 ? props.selectedFiles[0] : undefined);
const generatingTags = computed(() => selectedFile.value?.tagStatus === "queued" || selectedFile.value?.tagStatus === "generating");
const collapsedSections = useLocalPreference("spaces.sidebar-details.collapsed-sections");

function setSectionOpen(section: string, open: boolean): void {
    if (open) {
        collapsedSections.value = collapsedSections.value.filter(function (id) { return (id !== section); });
    } else if (!collapsedSections.value.includes(section)) {
        collapsedSections.value.push(section);
    }
}
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" side="right" :class="[transparentSurface, 'border-l border-border']" collapsible="none">
        <SidebarHeader>
            <SidebarHeaderTitle :icon="Info">
                <TruncateMiddle v-if="selectedFile" optimize>{{ selectedFile.name }}</TruncateMiddle>

                <span v-if="!selectedFile">{{ props.selectedFiles.length > 1 ? `${props.selectedFiles.length} items selected` : 'Details' }}</span>
            </SidebarHeaderTitle>
        </SidebarHeader>

        <SidebarContent class="px-4 pb-4 gap-4 overscroll-y-contain">
            <Grid v-if="selectedFile">
                <GridItem>
                    <GridItemContent>
                        <FilePreview :item="selectedFile" />
                    </GridItemContent>

                    <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
                </GridItem>
            </Grid>

            <CardFan
                v-if="props.selectedFiles.length > 1"
                v-slot="{ item }"
                :items="props.selectedFiles"
                :item-key="item => item.uid"
                :visible-previews="5"
                :show-item-count="false">
                <FilePreview :item="item" />
            </CardFan>

            <div v-if="selectedFile" class="flex flex-col gap-4">
                <Collapsible v-for="(label, section) in { properties: 'Properties', tags: `Tags (${selectedFile.tags.length})` }" :key="section" :open="!collapsedSections.includes(section)" @update:open="setSectionOpen(section, $event)">
                    <CollapsibleTrigger class="group flex h-4 w-full cursor-pointer items-center gap-3 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring">
                        <Caption>{{ label }}</Caption>

                        <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
                        <ChevronDown class="size-4 shrink-0 text-foreground-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    </CollapsibleTrigger>

                    <CollapsibleContent class="pt-4 motion-reduce:animate-none">
                        <FileProperties
                            v-if="section === 'properties'"
                            ref="fileProperties"
                            key="file-properties"
                            :selected-file="selectedFile" />

                        <!-- Generating Tags -->
                        <Badge v-if="section === 'tags' && generatingTags" as="span" variant="outline" role="status">
                            <Spinner aria-hidden="true" />
                            <span>Generating Tags</span>
                        </Badge>

                        <FileTags
                            v-if="section === 'tags' && !generatingTags"
                            ref="fileTags"
                            :key="`file-tags-${selectedFile.uid}`"
                            :selected-file="selectedFile" />
                    </CollapsibleContent>
                </Collapsible>
            </div>

            <!-- Nothing Selected -->
            <Empty v-if="props.selectedFiles.length === 0">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <Info aria-hidden="true" />
                    </EmptyMedia>

                    <EmptyTitle>Nothing Selected</EmptyTitle>
                    <EmptyDescription>Select a file to view its details.</EmptyDescription>
                </EmptyHeader>
            </Empty>
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
