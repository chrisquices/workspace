<script setup lang="ts">
import { ChevronDown, Info, X } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { CardFan } from "workspace-packages/ui/card-fan";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "workspace-packages/ui/grid";
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FilePreview, FileProperties, FileTags } from "@/components/File";
import { formatFileSize } from "@/lib/file-size";
import { useLocalPreference } from "@/lib/local-preferences";
import type { SpaceItem } from "@/types/space";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{
    selectedFiles: SpaceItem[]
    selectedBytes: number
}>();
const emit = defineEmits<{ close: [] }>();
const selectedFile = computed(() => props.selectedFiles.length === 1 ? props.selectedFiles[0] : undefined);
const folderCount = computed(() => props.selectedFiles.filter(item => item.type === "folder").length);
const collapsedSections = useLocalPreference("spaces.sidebar-details.collapsed-sections");

function setSectionOpen(section: string, open: boolean): void {
    if (open) {
        collapsedSections.value = collapsedSections.value.filter(id => id !== section);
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

      <SidebarContent class="px-4 pb-4 gap-4">
        <Grid v-if="selectedFile">
          <GridItem class="pointer-events-none">
            <GridItemContent>
              <FilePreview :item="selectedFile" />
            </GridItemContent>
            <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
          </GridItem>
        </Grid>

        <div v-if="selectedFile" class="flex flex-col gap-4">
          <Collapsible
              v-for="(label, section) in { properties: 'Properties', tags: 'Tags' }"
              :key="section"
              :open="!collapsedSections.includes(section)"
              @update:open="setSectionOpen(section, $event)">
            <CollapsibleTrigger class="group flex h-4 w-full cursor-pointer items-center gap-3 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring">
              <Caption>{{ section === 'tags' ? `${label} (${selectedFile.tags.length})` : label }}</Caption>
              <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
              <ChevronDown class="size-4 shrink-0 text-foreground-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </CollapsibleTrigger>
            <CollapsibleContent class="pt-4 motion-reduce:animate-none">
              <FileProperties
                  v-if="section === 'properties'"
                  ref="fileProperties"
                  key="file-properties"
                  :properties="selectedFile.metadata" />
              <FileTags
                  v-if="section === 'tags'"
                  ref="fileTags"
                  :key="`file-tags-${selectedFile.uid}`"
                  :selected-file="selectedFile"
                  :tags="selectedFile.tags"
                  :is-active="false"
                  :disabled="false" />
            </CollapsibleContent>
          </Collapsible>
        </div>

        <CardFan
            v-if="props.selectedFiles.length > 1"
            v-slot="{ item }"
            :items="props.selectedFiles"
            :item-key="item => item.uid"
            :visible-previews="5"
            :show-item-count="true">
          <FilePreview :item="item" />
        </CardFan>

        <KeyValueList
            v-if="props.selectedFiles.length > 1"
            :entries="{
                Items: props.selectedFiles.length,
                Files: props.selectedFiles.length - folderCount,
                Folders: folderCount,
                'Total size': formatFileSize(props.selectedBytes),
            }" />

        <!-- No file selected -->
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
