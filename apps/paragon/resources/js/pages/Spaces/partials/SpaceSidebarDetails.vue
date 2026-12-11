<script setup lang="ts">
import { ChevronDown, Info, X } from "@lucide/vue";
import { computed } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { CardFan } from "workspace-packages/ui/card-fan";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "workspace-packages/ui/grid";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { Spinner } from "workspace-packages/ui/spinner";
import { transparentSurface } from "workspace-packages/ui/utils";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview, FileProperties, FileSelectionSummary, FileTags } from "@/components/File";
import ActionOpenFolder from "@/components/Actions/ActionOpenFolder.vue";
import ActionOpenInParagonAgent from "@/components/Actions/ActionOpenInParagonAgent.vue";
import ActionOpenPreview from "@/components/Actions/ActionOpenPreview.vue";
import ActionRename from "@/components/Actions/ActionRename.vue";
import ActionDownload from "@/components/Actions/ActionDownload.vue";
import ActionDelete from "@/components/Actions/ActionDelete.vue";
import ActionDeletePermanently from "@/components/Actions/ActionDeletePermanently.vue";
import { formatFileSize } from "@/lib/file-size";
import { useLocalPreference } from "@/lib/local-preferences";
import type { SpaceItem } from "@/types/space";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{
    selectedFiles: SpaceItem[]
    selectedBytes: number
    isTrash: boolean
}>();

const emit = defineEmits<{
    close: []
    open: [file: SpaceItem]
    rename: [file: SpaceItem]
    download: [file: SpaceItem]
    delete: [uid: string]
}>();

const selectedFile = computed(() => props.selectedFiles.length === 1 ? props.selectedFiles[0] : undefined);
const generatingTags = computed(() => selectedFile.value?.tagStatus === "queued" || selectedFile.value?.tagStatus === "generating");
const folderCount = computed(() => props.selectedFiles.filter(function (item) { return (item.type === "folder"); }).length);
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

            <!-- Close Details -->
            <SidebarHeaderAction>

                <!-- Close Details -->
                <Tooltip>
                    <TooltipTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="icon-sm" title="Close Details" aria-label="Close Details" @click.exact="emit('close')">
                            <X class="text-foreground-muted" />
                            <span class="sr-only">Close Details</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent>Close Details</TooltipContent>
                </Tooltip>
            </SidebarHeaderAction>
        </SidebarHeader>

        <SidebarContent class="px-4 pb-4 gap-4 overscroll-y-contain">
            <Grid
                v-if="selectedFile">
                <GridItem
                    class="pointer-events-none">
                    <GridItemContent>
                        <FilePreview :item="selectedFile" />
                    </GridItemContent>

                    <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
                </GridItem>
            </Grid>

            <CardFan
                v-if="!selectedFile && props.selectedFiles.length > 1"
                v-slot="{ item }"
                :items="props.selectedFiles"
                :item-key="item => item.uid"
                :visible-previews="5"
                :show-item-count="false">
                <FilePreview :item="item" />
            </CardFan>

            <div v-if="props.selectedFiles.length" class="flex flex-col gap-4">
                <Collapsible v-for="(label, section) in selectedFile ? { actions: 'Actions', properties: 'Properties', tags: `Tags (${selectedFile.tags.length})` } : { selectionSummary: 'Summary' }" :key="section" :open="!collapsedSections.includes(section)" @update:open="setSectionOpen(section, $event)">
                    <CollapsibleTrigger class="group flex h-4 w-full cursor-pointer items-center gap-3 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring">
                        <Caption>{{ label }}</Caption>

                        <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
                        <ChevronDown class="size-4 shrink-0 text-foreground-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    </CollapsibleTrigger>

                    <CollapsibleContent class="pt-4 motion-reduce:animate-none">
                        <div v-if="section === 'actions' && selectedFile" class="grid grid-cols-5 gap-2">

                            <!-- Open Folder -->
                            <ActionOpenFolder
                                v-if="selectedFile.type === 'folder'"
                                ref="actionOpenFolder"
                                key="action-open-folder"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Open Folder"
                                :tooltip="true"
                                :disabled="props.isTrash"
                                @trigger="emit('open', selectedFile)" />

                            <!-- Open Preview -->
                            <ActionOpenPreview
                                v-if="selectedFile.type !== 'folder'"
                                ref="actionOpenPreview"
                                key="action-open-preview"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Open Preview"
                                :tooltip="true"
                                @trigger="emit('open', selectedFile)" />

                            <!-- Rename -->
                            <ActionRename
                                ref="actionRename"
                                key="action-rename"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Rename"
                                :tooltip="true"
                                :disabled="props.isTrash"
                                @trigger="emit('rename', selectedFile)" />

                            <!-- Open in Paragon Agent -->
                            <ActionOpenInParagonAgent
                                ref="actionOpenInParagonAgent"
                                key="action-open-in-paragon-agent"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Open in Paragon Agent"
                                :tooltip="true" />

                            <!-- Download -->
                            <ActionDownload
                                ref="actionDownload"
                                key="action-download"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Download"
                                :tooltip="true"
                                :disabled="props.isTrash"
                                @trigger="emit('download', selectedFile)" />

                            <!-- Delete -->
                            <ActionDelete
                                v-if="!props.isTrash"
                                ref="actionDelete"
                                key="action-delete"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Delete"
                                :tooltip="true"
                                @trigger="emit('delete', selectedFile.uid)" />

                            <!-- Delete Permanently -->
                            <ActionDeletePermanently
                                v-if="props.isTrash"
                                ref="actionDeletePermanently"
                                key="action-delete-permanently"
                                type="button"
                                variant="secondary"
                                size="icon"
                                class="w-full"
                                title="Delete Permanently"
                                :tooltip="true"
                                @trigger="emit('delete', selectedFile.uid)" />
                        </div>

                        <FileSelectionSummary
                            v-if="section === 'selectionSummary' && !selectedFile && props.selectedFiles.length > 1"
                            ref="fileSelectionSummary"
                            key="file-selection-summary"
                            :summary="{
                                'Items': props.selectedFiles.length,
                                'Files': props.selectedFiles.length - folderCount,
                                'Folders': folderCount,
                                'Total size': formatFileSize(props.selectedBytes),
                            }" />

                        <FileProperties
                            v-if="section === 'properties' && selectedFile"
                            ref="fileProperties"
                            key="file-properties"
                            :selected-file="selectedFile" />

                        <!-- Generating Tags -->
                        <Badge v-if="section === 'tags' && generatingTags" as="span" variant="outline" role="status">
                            <Spinner aria-hidden="true" />
                            <span>Generating Tags</span>
                        </Badge>

                        <FileTags
                            v-if="section === 'tags' && selectedFile && !generatingTags"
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
