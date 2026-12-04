<script setup lang="ts">
import {Link, usePage} from '@inertiajs/vue3';
import {Button} from 'workspace-packages/ui/button';
import {LayoutDashboard, LibraryBig, LogOut} from '@lucide/vue';
import {Toast} from 'workspace-packages/ui/toast';
import {SidebarProvider} from 'workspace-packages/ui/sidebar';
import {FileViewerProvider, provideFileViewer} from '@/components/FileViewer';
import {logout} from '@/routes';
import {index as dashboard} from '@/routes/dashboard';
import {show as space} from '@/routes/spaces';
import type {Space} from '@/types/space';
import paragonLogo from '@/../img/paragon.png';
import {index as home} from "@/routes/home";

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

  <SidebarProvider class="h-svh flex-col overflow-hidden bg-topbar solid-surface noise-texture">
    <nav aria-label="Main navigation" class="flex h-topbar-height shrink-0 items-center px-6">
      <div class="flex h-full min-w-0 flex-1 items-center overflow-x-auto gap-4">

        <Button as-child :variant="page.component === 'Dashboard/Index' ? 'link' : 'link'" class="px-0!" size="sm">
          <Link :href="dashboard()" :aria-current="page.component === 'Dashboard/Index' ? 'page' : undefined" class="[&:not([aria-current])]:opacity-50 [&:not([aria-current])]:hover:opacity-80 bg-transparent!">
            <LayoutDashboard/>
            <span>Dashboard</span>
          </Link>
        </Button>

        <Button size="sm" v-for="entry in page.props.spaces" :key="entry.uid" as-child :variant="page.props.selectedSpace?.uid === entry.uid ? 'link' : 'link'" class="px-0!">
          <Link :href="space(`sp-${entry.uid}`)" :aria-current="page.props.selectedSpace?.uid === entry.uid ? 'true' : undefined" class="[&:not([aria-current])]:opacity-50 [&:not([aria-current])]:hover:opacity-80" preserve-state view-transition prefetch cache-tags="space">
            <LibraryBig/>
            <span>{{ entry.name }}</span>
          </Link>
        </Button>

      </div>

      <Button as-child variant="link" size="icon-sm">
        <Link :href="logout()" as="button" aria-label="Log Out">
          <LogOut aria-hidden="true"/>
        </Link>
      </Button>
    </nav>

    <div class="flex min-h-0 min-w-0 flex-1 px-1 pb-1">
      <main class="app-content ambient-background relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg bg-background">
        <slot/>
      </main>
    </div>
  </SidebarProvider>
</template>
