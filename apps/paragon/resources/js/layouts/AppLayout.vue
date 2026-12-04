<script setup lang="ts">
import {Link, usePage} from '@inertiajs/vue3';
import {Button} from 'workspace-packages/ui/button';
import {LayoutDashboard, LibraryBig, LogOut} from '@lucide/vue';
import {Toast} from 'workspace-packages/ui/toast';
import {Sidebar, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider} from 'workspace-packages/ui/sidebar';
import {FileViewerProvider, provideFileViewer} from '@/components/FileViewer';
import {logout} from '@/routes';
import {index as dashboard} from '@/routes/dashboard';
import {show as space} from '@/routes/spaces';
import type {Space} from '@/types/space';

// region --- Space Navigation ---------------------------------------------------------------------------------------
const page = usePage<{selectedSpace?: Space}>();
// endregion

// region --- File Viewer ----------------------------------------------------------------------------------------------
provideFileViewer();

// endregion
</script>

<template>
  <Toast position="top-center"/>

  <FileViewerProvider/>

  <SidebarProvider class="h-svh overflow-hidden bg-sidebar solid-surface noise-texture">
    <Sidebar collapsible="none" size="icon" role="navigation" aria-label="Main navigation" class="bg-transparent solid-surface-none noise-texture-none border-r border-border">
      <SidebarContent>
        <SidebarMenu class="gap-4">
          <SidebarMenuItem>
            <SidebarMenuButton as-child variant="link" size="icon" tooltip="Dashboard">
              <Link :href="dashboard()" :aria-current="page.component === 'Dashboard/Index' ? 'page' : undefined" aria-label="Dashboard" class="[&:not([aria-current])]:opacity-50 [&:not([aria-current])]:hover:opacity-80">
                <LayoutDashboard aria-hidden="true"/>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem v-for="entry in page.props.spaces" :key="entry.uid">
            <SidebarMenuButton as-child variant="link" size="icon" :tooltip="entry.name">
              <Link :href="space(`sp-${entry.uid}`)" :aria-current="page.props.selectedSpace?.uid === entry.uid ? 'true' : undefined" :aria-label="entry.name" class="[&:not([aria-current])]:opacity-50 [&:not([aria-current])]:hover:opacity-80" preserve-state view-transition prefetch cache-tags="space">
                <LibraryBig aria-hidden="true"/>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter class="justify-center px-0">
        <Button as-child variant="link" size="icon-sm">
          <Link :href="logout()" as="button" aria-label="Log Out">
            <LogOut aria-hidden="true"/>
          </Link>
        </Button>
      </SidebarFooter>
    </Sidebar>

    <div class="flex min-h-0 min-w-0 flex-1">
      <main class="app-content relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg bg-background">
        <slot/>
      </main>
    </div>
  </SidebarProvider>
</template>
