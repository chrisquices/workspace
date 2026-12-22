<script setup lang="ts">
import { Info } from "@lucide/vue";
import { computed } from "vue";
import { CardFan } from "lib-strata/ui/blocks/card-fan";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "@/components/primitives/grid";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "@/components/primitives/sidebar";
import { transparentSurface } from "@/lib/ui";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import FileDetails from "@/components/blocks/file/FileDetails.vue";
import FilePreview from "@/components/blocks/file/FilePreview.vue";
import ActionCloseDetails from "@/components/blocks/actions/ActionCloseDetails.vue";
import EmptySelection from "@/pages/Spaces/partials/EmptySelection.vue";
import type { SpaceItem } from "../space-browser";
import type { SpaceSelectionSummary } from "../space-grid";

const props = defineProps<{
    selectedFiles: SpaceItem[]
    selectionSummary?: SpaceSelectionSummary
    isTrash: boolean
}>();

const emit = defineEmits<{
    close: []
    open: [file: SpaceItem]
    openInParagonAgent: [file: SpaceItem]
    rename: [file: SpaceItem]
    download: [file: SpaceItem]
    delete: []
}>();

const selectedFile = computed(() => props.selectedFiles.length === 1 ? props.selectedFiles[0] : undefined);
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" size="default" side="right" :class="[transparentSurface, 'border-l border-border']" collapsible="none">
        <SidebarHeader class="border-b border-border">
            <SidebarHeaderTitle :icon="Info">

                <!-- File name -->
                <TruncateMiddle v-if="selectedFile" optimize>{{ selectedFile.name }}</TruncateMiddle>

                <span v-if="!selectedFile">{{ props.selectedFiles.length > 1 ? `${props.selectedFiles.length} items selected` : 'Details' }}</span>
            </SidebarHeaderTitle>

            <!-- Close Details -->
            <SidebarHeaderAction>

                <!-- Close Details -->
                <ActionCloseDetails
                    ref="actionCloseDetails"
                    key="action-close-details"
                    type="button"
                    variant="ghost"
                    variant-on-hover="ghost"
                    size="icon-sm"
                    title="Close Details"
                    :tooltip="true"
                    @trigger="emit('close')" />
            </SidebarHeaderAction>
        </SidebarHeader>

        <SidebarContent class="px-4 py-4 gap-4 overscroll-y-contain">

            <!-- File preview -->
            <Grid v-if="selectedFile">
                <GridItem>

                    <!-- Preview -->
                    <GridItemContent>
                        <FilePreview :item="selectedFile" />
                    </GridItemContent>

                    <!-- Preview texture -->
                    <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
                </GridItem>
            </Grid>

            <!-- Selected files -->
            <CardFan
                v-if="!selectedFile && props.selectedFiles.length > 1"
                v-slot="{ item }"
                :items="props.selectedFiles"
                :item-key="item => item.uid"
                :visible-previews="5"
                :show-item-count="false">
                <FilePreview :item="item" />
            </CardFan>

            <FileDetails
                v-if="props.selectedFiles.length"
                ref="fileDetails"
                key="file-details"
                :selected-file="selectedFile"
                :selection-summary="props.selectionSummary"
                @open="emit('open', $event)"
                @open-in-paragon-agent="emit('openInParagonAgent', $event)"
                :is-trash="props.isTrash"
                @rename="emit('rename', $event)"
                @download="emit('download', $event)"
                @delete="emit('delete')" />

            <EmptySelection
                v-if="props.selectedFiles.length === 0"
                ref="emptySelection"
                key="empty-selection" />
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
