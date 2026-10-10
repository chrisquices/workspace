<script setup lang="ts">
import { Link, router, usePage } from "@inertiajs/vue3";
import { CodeXml, FileDiff, Library } from "@lucide/vue";
import { useInertiaPlus } from "workspace-packages/inertia-plus";
import { Button } from "workspace-packages/ui/button";
import { Kbd } from "workspace-packages/ui/kbd";
import { PreviewProvider } from "workspace-packages/ui/preview";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { computed, markRaw, ref } from "vue";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "workspace-packages/ui/sidebar";
import "vue-sonner/style.css";
import { Toaster } from "vue-sonner";
import { index as libraryIndex } from "@/actions/App/Http/Controllers/LibraryController";
import Topbar from "@/components/Topbar.vue";
import GlobalAlert from "@/components/GlobalAlert.vue";
import TerminalWidget from "@/components/widgets/Terminal.vue";
import { useModuleNavigation } from "@/composables/useModuleNavigation";
import { index as agentIndex } from "@/routes/agent";

const contentSheetTarget = ref<HTMLElement | null>(null);
const page = usePage();
const { activeModule: activeSection, moduleUrl } = useModuleNavigation();
const projectTabs = useInertiaPlus({
  active: "agent",
  items: [
    { id: "agent", label: "Agent", icon: markRaw(CodeXml) },
    { id: "review", label: "Review", icon: markRaw(FileDiff) },
  ],

  select(project: string): void {
    this.active = project;
  },
});
const activeProjectTab = computed(function () {
  return page.component.startsWith("generation/")
    ? "generation"
    : projectTabs.active === "generation" ? "agent" : projectTabs.active;
});

function selectProjectTab(project: string): void {
  projectTabs.select(project);

  if (page.component.startsWith("generation/")) {
    router.visit(agentIndex.url());
  }
}

const navigationItems = [
  { id: "library", label: "Library", icon: Library, href: libraryIndex.url() },
] as const;
</script>

<template>
  <PreviewProvider>
  <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden bg-background noise-texture">

    <!-- Window Title Bar -->
    <Topbar class=" hidden select-none [-webkit-app-region:drag] [&_button]:[-webkit-app-region:no-drag]">

    </Topbar>

    <GlobalAlert />

    <!-- Content -->
    <div class="flex min-h-0 min-w-0 flex-1">
      <Sidebar side="left" size="icon" collapsible="none" class=" shrink-0">
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem v-for="item in navigationItems" :key="item.id">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger as-child>
                    <SidebarMenuButton as-child size="icon" :is-active="activeSection === item.id">
                      <Link :href="item.href">
                        <component :is="item.icon" />
                        <span class="sr-only">{{ item.label }}</span>
                      </Link>
                    </SidebarMenuButton>
                  </TooltipTrigger>
                  <TooltipContent side="right">{{ item.label }}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <div class="min-h-0 min-w-0 flex-1 py-2">
        <div class="relative h-full">
          <slot />
        </div>
      </div>

      <Sidebar side="right" size="icon" collapsible="none" class=" shrink-0">
        <SidebarContent class="">
          <SidebarMenu>
            <SidebarMenuItem v-for="item in navigationItems" :key="item.id">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger as-child>
                    <SidebarMenuButton as-child size="icon" :is-active="activeSection === item.id">
                      <Link :href="item.href">
                        <component :is="item.icon" />
                        <span class="sr-only">{{ item.label }}</span>
                      </Link>
                    </SidebarMenuButton>
                  </TooltipTrigger>
                  <TooltipContent side="right">{{ item.label }}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
    </div>

    <Toaster />
  </div>
  </PreviewProvider>
</template>
