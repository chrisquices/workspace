<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import {show as spaceShow} from "@/routes/spaces";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{ selectedCount: number }>();
const emit = defineEmits<{ close: [] }>();
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" side="right" :class="[transparentSurface, 'border-l border-border']" collapsible="none">
      <SidebarHeader>
        <SidebarHeaderTitle :icon="Info">
          {{ props.selectedCount > 1 ? `${props.selectedCount} items selected` : 'Details' }}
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
        <!-- No file selected -->
        <Empty v-if="props.selectedCount === 0">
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
