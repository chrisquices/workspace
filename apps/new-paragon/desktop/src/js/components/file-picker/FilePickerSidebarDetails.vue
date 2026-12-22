<script setup lang="ts">
import { ChevronDown, Info } from "@lucide/vue";
import { computed } from "vue";
import { Badge } from "@/components/primitives/badge";
import { Caption } from "@/components/primitives/caption";
import { CardFan } from "lib-strata/ui/blocks/card-fan";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/primitives/collapsible";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "@/components/primitives/grid";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderTitle } from "@/components/primitives/sidebar";
import { Spinner } from "@/components/primitives/spinner";
import { transparentSurface } from "@/lib/ui";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import { FilePreview, FileProperties, FileTags } from "@/components/blocks/file";
import { useLocalPreference } from "@/lib/local-preferences";
import EmptySelection from "@/pages/Spaces/partials/EmptySelection.vue";
import type { SpaceItem } from "@/pages/Spaces/space-browser";
import { useFileTags } from "@/lib/file-tags";

const props = defineProps<{
    selectedFiles: SpaceItem[]
}>();

// region --- Selected File
const selectedFile = computed(() => props.selectedFiles.length === 1 ? props.selectedFiles[0] : undefined);
const { tags, generatingTags, tagError } = useFileTags(() => selectedFile.value?.recordId);
// endregion

// region --- Collapsed Sections
const collapsedSections = useLocalPreference("spaces.sidebar-details.collapsed-sections");

function setSectionOpen(section: string, open: boolean): void {
    if (open) {
        collapsedSections.value = collapsedSections.value.filter(function (id) { return (id !== section); });
    } else if (!collapsedSections.value.includes(section)) {
        collapsedSections.value.push(section);
    }
}
// endregion
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" size="sm" side="right" :class="[transparentSurface, 'border-l border-border']" collapsible="none">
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
                <Collapsible v-for="(label, section) in { properties: 'Properties', tags: `Tags (${tags.length})` }" :key="section" :open="!collapsedSections.includes(section)" @update:open="setSectionOpen(section, $event)">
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

                        <p v-if="section === 'tags' && tagError" role="alert" class="text-sm">{{ tagError }}</p>
                        <FileTags
                            v-if="section === 'tags' && selectedFile.recordId && !generatingTags"
                            ref="fileTags"
                            :key="`file-tags-${selectedFile.uid}`"
                            :selected-file="{ uid: selectedFile.recordId, tags }" />
                    </CollapsibleContent>
                </Collapsible>
            </div>

            <EmptySelection
                v-if="props.selectedFiles.length === 0"
                ref="emptySelection"
                key="empty-selection" />
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
