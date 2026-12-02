<script setup lang="ts">
import {Link, usePage} from '@inertiajs/vue3';
import {useTemplateRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import NewSpaceDialog from '@/pages/Spaces/partials/NewSpaceDialog.vue';
import {LayoutDashboard, LibraryBig, Plus} from '@lucide/vue';
import {Toast} from 'workspace-packages/ui/toast';
import {SidebarProvider} from 'workspace-packages/ui/sidebar';
import {FileViewerProvider, provideFileViewer} from '@/components/FileViewer';
import {index as dashboard} from '@/routes/dashboard';
import {show as space} from '@/routes/spaces';
import type {Space} from '@/types/space';
import paragonLogo from '@/../img/paragon.png';

// region --- Space Navigation ---------------------------------------------------------------------------------------
const page = usePage<{selectedSpace?: Space}>();
const newSpaceDialog = useTemplateRef<InstanceType<typeof NewSpaceDialog>>("newSpaceDialog");
// endregion

// region --- File Viewer ----------------------------------------------------------------------------------------------
provideFileViewer();

// endregion
</script>

<template>
  <Toast position="top-center"/>

  <FileViewerProvider/>
  <NewSpaceDialog ref="newSpaceDialog"/>

  <SidebarProvider class="h-svh flex-col overflow-hidden bg-topbar solid-surface noise-texture">
    <nav aria-label="Main navigation" class="flex h-topbar-height shrink-0 items-center overflow-x-auto px-6">
      <img :src="paragonLogo" alt="Paragon" class="size-6 shrink-0 object-contain"/>

      <Button as-child :variant="page.component === 'Dashboard/Index' ? 'link' : 'link'">
        <Link :href="dashboard()" :aria-current="page.component === 'Dashboard/Index' ? 'page' : undefined" class="[&:not([aria-current])]:opacity-50 [&:not([aria-current])]:hover:opacity-80 bg-transparent!">
          <LayoutDashboard/>
          <span>Dashboard</span>
        </Link>
      </Button>

      <Button v-for="entry in page.props.spaces" :key="entry.uid" as-child :variant="page.props.selectedSpace?.uid === entry.uid ? 'link' : 'link'">
        <Link :href="space(`sp-${entry.uid}`)" :aria-current="page.props.selectedSpace?.uid === entry.uid ? 'true' : undefined" class="[&:not([aria-current])]:opacity-50 [&:not([aria-current])]:hover:opacity-80" preserve-state view-transition prefetch cache-tags="space">
          <LibraryBig/>
          <span>{{ entry.name }}</span>
        </Link>
      </Button>

      <Button type="button" variant="link" @click="newSpaceDialog?.show()">
        <Plus/>
        <span>New Space</span>
      </Button>
    </nav>

    <div class="flex min-h-0 min-w-0 flex-1 px-2 pb-2">
      <main class="app-content ambient-background relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg bg-background">
        <slot/>
      </main>
    </div>
  </SidebarProvider>
</template>
