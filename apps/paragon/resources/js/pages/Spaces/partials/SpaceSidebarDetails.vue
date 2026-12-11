<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { CardFan } from "workspace-packages/ui/card-fan";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "workspace-packages/ui/grid";
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview, FileProperties, FileTags } from "@/components/File";
import DialogAddFileTags from "@/components/File/DialogAddFileTags.vue";
import { formatFileSize } from "@/lib/file-size";
import type { SpaceItem } from "@/types/space";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{
    selectedItems: SpaceItem[]
    selectedBytes: number
}>();
const emit = defineEmits<{ close: [] }>();
const singleItem = computed(() => props.selectedItems.length === 1 ? props.selectedItems[0] : undefined);
const folderCount = computed(() => props.selectedItems.filter(item => item.type === "folder").length);
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" side="right" :class="[transparentSurface, 'border-l border-border']" collapsible="none">
      <SidebarHeader>
        <SidebarHeaderTitle :icon="Info">
          <TruncateMiddle v-if="singleItem" optimize>{{ singleItem.name }}</TruncateMiddle>
          <span v-if="!singleItem">{{ props.selectedItems.length > 1 ? `${props.selectedItems.length} items selected` : 'Details' }}</span>
        </SidebarHeaderTitle>

        <!-- Close Details -->
        <SidebarHeaderAction>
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

      <SidebarContent>
        <Grid v-if="singleItem">
          <GridItem class="pointer-events-none">
            <GridItemContent>
              <FilePreview :item="singleItem" />
            </GridItemContent>
            <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
          </GridItem>
        </Grid>

        <Caption v-if="singleItem">Properties</Caption>
        <FileProperties
            v-if="singleItem"
            ref="fileProperties"
            key="file-properties"
            :properties="singleItem.metadata" />

        <div v-if="singleItem" class="flex items-center justify-between">
          <Caption>Tags</Caption>
          <DialogAddFileTags
              ref="dialogAddFileTags"
              :key="`dialog-add-file-tags-${singleItem.uid}`"
              :uid="singleItem.uid"
              :disabled="false" />
        </div>
        <FileTags
            v-if="singleItem"
            ref="fileTags"
            :key="`file-tags-${singleItem.uid}`"
            :tags="singleItem.tags"
            collapsible
            :is-active="false"
            :disabled="false" />

        <CardFan
            v-if="props.selectedItems.length > 1"
            v-slot="{ item }"
            :items="props.selectedItems"
            :item-key="item => item.uid"
            :visible-previews="5"
            :show-item-count="true">
          <FilePreview :item="item" />
        </CardFan>

        <KeyValueList
            v-if="props.selectedItems.length > 1"
            :entries="{
                Items: props.selectedItems.length,
                Files: props.selectedItems.length - folderCount,
                Folders: folderCount,
                'Total size': formatFileSize(props.selectedBytes),
            }" />

        <!-- No file selected -->
        <Empty v-if="props.selectedItems.length === 0">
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
