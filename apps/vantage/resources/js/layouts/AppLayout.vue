<script setup lang="ts">
import {UserGroup} from '@lucide/vue';
import {Toaster} from 'vue-sonner';
import {Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider} from 'workspace-packages/ui/sidebar';
import vantageLogo from '@/../img/vantage.png';
</script>

<template>
  <SidebarProvider class="ambient-background relative h-svh">
    <Toaster/>

    <!-- Navigation -->
    <Sidebar collapsible="none" size="icon" class="border-r border-border bg-transparent!">
      <SidebarHeader>
        <img :src="vantageLogo" alt="Vantage" class="h-topbar-height-xs w-full object-contain py-2"/>
      </SidebarHeader>

      <!-- Navigation -->
      <SidebarContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton type="button" size="icon">
              <UserGroup/>
              <span class="sr-only">Staff</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">

      <main class="flex min-h-0 min-w-0 flex-1">
        <slot/>
      </main>

    </div>

  </SidebarProvider>
</template>
