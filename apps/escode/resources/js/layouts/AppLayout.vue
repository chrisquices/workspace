<script setup lang="ts">
import { Link } from "@inertiajs/vue3";
import { CodeXml, FileDiff, House, KeyRound, Sparkles } from "@lucide/vue";
import { useInertiaPlus } from "workspace-packages/inertia-plus";
import { Button } from "workspace-packages/ui/button";
import { Kbd } from "workspace-packages/ui/kbd";
import { PreviewProvider } from "workspace-packages/ui/preview";
import { Separator } from "workspace-packages/ui/separator";
import { markRaw, ref } from "vue";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "workspace-packages/ui/sidebar";
import "vue-sonner/style.css";
import { Toaster } from "vue-sonner";
import { index as homeIndex } from "@/actions/App/Http/Controllers/HomeController";
import Topbar from "@/components/Topbar.vue";
import GlobalAlert from "@/components/GlobalAlert.vue";
import TerminalWidget from "@/components/widgets/Terminal.vue";
import { useModuleNavigation } from "@/composables/useModuleNavigation";
import { index } from "@/routes/code";
import { index as settingsIndex } from "@/routes/settings";

const sidebarFlyoutTarget = ref<HTMLElement | null>(null);
const { activeModule: activeSection, moduleUrl } = useModuleNavigation();
const projectTabs = useInertiaPlus({
  active: "code",
  items: [
    { id: "code", label: "Code", icon: markRaw(CodeXml) },
    { id: "review", label: "Review", icon: markRaw(FileDiff) },
    { id: "generation", label: "Generation", icon: markRaw(Sparkles) },
  ],

  select(project: string): void {
    this.active = project;
  },
});
const navigationItems = [
  { id: "home", label: "Home", icon: House, href: homeIndex.url() },
  { id: "code", label: "Code", icon: CodeXml, href: index.url() },
  { id: "code3", label: "Code3", icon: CodeXml, href: index.url() },
  { id: "code4", label: "Code4", icon: CodeXml, href: index.url() },
] as const;
</script>

<template>
  <PreviewProvider>
  <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden bg-background solid-surface noise-texture">

    <!-- Window Title Bar -->
    <Topbar class=" select-none [-webkit-app-region:drag] bg-surface! border-b border-border">
      <div class="bg-surface h-full w-full pl-24 texture-noise flex items-center gap-1.5">
        <template v-for="(project, tabIndex) in projectTabs.items" :key="project.id">

          <!-- Project tabs -->
          <Button type="button" variant="secondary" :class="[
            'w-40 justify-start px-3! gap-2',
            projectTabs.active !== project.id && 'opacity-30',
          ]" size="xs" @click="projectTabs.select(project.id)">
            <component :is="project.icon" class="size-3.5" />
            {{ project.label }}
            <Kbd class="ml-auto bg-transparent">⌘ {{ tabIndex + 1 }}</Kbd>
          </Button>
        </template>
      </div>
    </Topbar>

    <GlobalAlert />

    <!-- Content -->
    <SidebarProvider :open="false" class="relative min-h-0 min-w-0 flex-1 py-4">

      <!-- Left Sidebar (Tools) -->
      <Sidebar collapsible="none" class="w-sidebar-width-compact">

        <!-- Navigation -->
        <SidebarContent class="overflow-hidden pt-[5px]">
          <SidebarMenu>
            <SidebarMenuItem v-for="item in navigationItems" :key="item.id">
              <SidebarMenuButton type="button" :as-child="!!item.href" size="icon" :is-active="activeSection === item.id" :tooltip="item.label">
                <Link v-if="item.href" :href="moduleUrl(item.id, item.href)">
                  <component :is="item.icon" />
                  <span class="sr-only">{{ item.label }}</span>
                </Link>
                <template v-else>
                  <component :is="item.icon" />
                  <span class="sr-only">{{ item.label }}</span>
                </template>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>


      <!-- Content -->
      <div class="min-h-0 min-w-0 flex-1 rounded-2xl">
        <div class="h-full">
          <slot />
        </div>
      </div>

      <div
        ref="sidebarFlyoutTarget"
        class="pointer-events-none absolute inset-y-0 left-0 right-(--sidebar-width-compact) z-40 overflow-hidden" />

      <!-- Global right sidebar -->
      <Sidebar collapsed side="right" collapsible="none" class="w-sidebar-width-compact">

        <!-- Content -->
        <SidebarContent class="overflow-hidden py-2 flex items-center flex-col">
          <TerminalWidget :sheet-target="sidebarFlyoutTarget" />
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>

    <Toaster />
  </div>
  </PreviewProvider>
</template>
