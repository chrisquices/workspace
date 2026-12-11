<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import { FileSelectionPreview } from "@/components/File";
import { formatFileSize } from "@/lib/file-size";
import type { SpaceItem } from "@/types/space";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import FilePreview from "../../../components/File/FilePreview.vue";

const props = defineProps<{
    selectedItems: SpaceItem[]
    selectedBytes: number
}>();
const emit = defineEmits<{ close: [] }>();
const folderCount = computed(() => props.selectedItems.filter(item => item.type === "folder").length);
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" side="right" :class="[transparentSurface, 'border-l border-border']" collapsible="none">
      <SidebarHeader>
        <SidebarHeaderTitle :icon="Info">
          {{ props.selectedItems.length > 1 ? `${props.selectedItems.length} items selected` : 'Details' }}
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
        <CardFan
            v-if="props.selectedItems.length > 1"
            v-slot="{ item }"
            :items="props.selectedItems"
            :item-key="selectionPreview.itemKey"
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
