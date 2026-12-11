<script setup lang="ts">
import { Files, Info, X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import {show as spaceShow} from "@/routes/spaces";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{ selectedCount: number }>();
const emit = defineEmits<{ close: [] }>();
</script>

<template>

    <!-- Details sidebar -->
    <Sidebar id="space-details-sidebar" size="default" side="right" class="bg-transparent solid-surface-none noise-texture-none border-l border-border" collapsible="none">
      <SidebarHeader>
        <div class="flex items-center gap-2">
            <Info class="text-foreground-muted" aria-hidden="true" />
            <h2 class="text-sm">{{ props.selectedCount > 1 ? `${props.selectedCount} items selected` : 'Details' }}</h2>
        </div>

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
