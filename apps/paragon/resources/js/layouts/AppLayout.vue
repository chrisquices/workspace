<script setup lang="ts">
import {Link, usePage} from '@inertiajs/vue3';
import {useTemplateRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import NewSpaceDialog from '@/pages/Spaces/newpartials/NewSpaceDialog.vue';
import {LayoutDashboard, LibraryBig, Plus} from '@lucide/vue';
import {Toast} from 'workspace-packages/ui/toast';
import {Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider} from 'workspace-packages/ui/sidebar';
import {PreviewProvider} from '@/components/Preview';
import {providePreview} from '@/components/Preview/utils';
import {index as dashboard} from '@/routes/dashboard';
import {index as space} from '@/routes/spaces';
import paragonLogo from '@/../img/paragon.png';

// region --- Space Navigation ---------------------------------------------------------------------------------------
const page = usePage();
const newSpaceDialog = useTemplateRef<InstanceType<typeof NewSpaceDialog>>("newSpaceDialog");
// endregion

// region --- Preview ----------------------------------------------------------------------------------------------------------------------
providePreview();

// endregion
</script>

<template>
  <SidebarProvider class="bg-transparent solid-surface noise-texture relative h-svh">
    <Toast position="top-center"/>

    <PreviewProvider/>
    <NewSpaceDialog ref="newSpaceDialog"/>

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

          <SidebarMenuItem v-for="entry in page.props.spaces" :key="entry.uid">
            <SidebarMenuButton as-child size="icon" :is-active="page.component === 'Spaces/Index5' && page.props.space?.uid === entry.uid">
              <Link :href="space(`sp-${entry.uid}`)" :title="entry.name" preserve-state view-transition prefetch cache-tags="space">
                <LibraryBig/>
                <span class="sr-only">{{ entry.name }}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton as-child size="icon">
              <Button type="button" variant="ghost" size="icon" title="New Space" @click="newSpaceDialog?.show()">
                <Plus/>
                <span class="sr-only">New Space</span>
              </Button>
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
