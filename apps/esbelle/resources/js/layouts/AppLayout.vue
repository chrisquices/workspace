<script setup lang="ts">
import {Link, usePage} from '@inertiajs/vue3';
import {Button} from 'workspace-packages/ui/button';
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuTrigger} from 'workspace-packages/ui/context-menu';
import {LayoutDashboard, LibraryBig, Plus, Trash2} from '@lucide/vue';
import {Toast} from 'workspace-packages/ui/toast';
import {Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider} from 'workspace-packages/ui/sidebar';
import {PreviewProvider} from '@/components/Preview';
import {providePreview} from '@/components/Preview/utils';
import {index as dashboard} from '@/routes/dashboard';
import {show as space} from '@/routes/spaces';
import esbelleLogo from '@/../img/esbelle.png';

// region --- Space Navigation ---------------------------------------------------------------------------------------
const page = usePage();
// endregion

// region --- Preview ----------------------------------------------------------------------------------------------------------------------
providePreview();

// endregion
</script>

<template>
  <SidebarProvider class="h-svh overflow-hidden bg-background solid-surface noise-texture">
    <Toast position="top-center"/>

    <PreviewProvider/>

    <!-- Navigation -->
    <div class="flex min-h-0 min-w-0 flex-1 flex-col p-4 relative">

      <main class="flex min-h-0 min-w-0 flex-1 rounded-xl bg-surface border-[0.5px] border-border shadow-surface overflow-hidden solid-surface noise-texture">
        <slot/>
      </main>
    </div>
  </SidebarProvider>
</template>
