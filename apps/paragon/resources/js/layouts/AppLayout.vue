<script setup lang="ts">
import {Link} from '@inertiajs/vue3';
import {LayoutDashboard, LibraryBig} from '@lucide/vue';
import {Toaster} from 'vue-sonner';
import {Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider} from 'workspace-packages/ui/sidebar';
import {PreviewProvider} from '@/components/Preview';
import {providePreview} from '@/components/Preview/utils';
import {index as dashboard} from '@/routes/dashboard';
import {index as library} from '@/routes/library';
import paragonLogo from '@/../img/paragon.png';

// region --- Preview ----------------------------------------------------------------------------------------------------------------------
providePreview();

// endregion
</script>

<template>
  <SidebarProvider class="bg-transparent solid-surface noise-texture relative h-svh">
    <Toaster/>

    <PreviewProvider/>

    <!-- Navigation -->
    <Sidebar collapsible="none" size="icon" class=" bg-transparent py-2">
      <SidebarHeader>
        <img :src="paragonLogo" alt="Paragon" class="h-topbar-height-xs w-full object-contain py-1.25"/>
      </SidebarHeader>

      <!-- Main navigation -->
      <SidebarContent>
        <SidebarMenu class="gap-4">
          <SidebarMenuItem>
            <SidebarMenuButton as-child size="icon" :is-active="$page.component === 'Dashboard/Index'">
              <Link :href="dashboard()">
                <LayoutDashboard/>
                <span class="sr-only">Dashboard</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton as-child size="icon" :is-active="$page.component === 'Library/Index'">
              <Link :href="library()" :view-transition="$page.component === 'Library/Index'" prefetch cache-tags="library">
                <LibraryBig/>
                <span class="sr-only">Library</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col py-1 pr-1 relative">

      <main class="flex min-h-0 min-w-0 flex-1 rounded-xl bg-surface-muted border-[0.5px] border-border overflow-hidden solid-surface noise-texture">
        <slot/>
      </main>

    </div>
  </SidebarProvider>
</template>
