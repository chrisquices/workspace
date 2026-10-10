<script setup lang="ts">
import { Library } from '@lucide/vue'
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from 'workspace-packages/ui/sidebar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'workspace-packages/ui/tooltip'
</script>

<template>
  <TooltipProvider>
    <div
      class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden bg-background noise-texture"
    >
      <div class="flex min-h-0 min-w-0 flex-1">
        <!-- Left sidebar -->
        <Sidebar side="left" size="icon" collapsible="none" class="shrink-0">
          <SidebarContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <!-- Library tooltip -->
                <Tooltip>
                  <TooltipTrigger as-child>
                    <SidebarMenuButton size="icon" aria-disabled="true">
                      <Library />
                      <span class="sr-only">Library</span>
                    </SidebarMenuButton>
                  </TooltipTrigger>

                  <TooltipContent side="right">Library</TooltipContent>
                </Tooltip>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>
        </Sidebar>

        <div class="min-h-0 min-w-0 flex-1 py-2">
          <div class="relative h-full space-y-2">
            <slot />
          </div>
        </div>

        <!-- Right sidebar -->
        <Sidebar side="right" size="icon" collapsible="none" class="shrink-0">
          <SidebarContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <!-- Library tooltip -->
                <Tooltip>
                  <TooltipTrigger as-child>
                    <SidebarMenuButton size="icon" aria-disabled="true">
                      <Library />
                      <span class="sr-only">Library</span>
                    </SidebarMenuButton>
                  </TooltipTrigger>

                  <TooltipContent side="right">Library</TooltipContent>
                </Tooltip>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>
        </Sidebar>
      </div>
    </div>
  </TooltipProvider>
</template>
