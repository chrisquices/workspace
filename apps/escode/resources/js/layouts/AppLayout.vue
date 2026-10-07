<script setup lang="ts">
import { Link, router, usePage } from "@inertiajs/vue3";
import { CodeXml, FileDiff, House, Sparkles } from "@lucide/vue";
import { useInertiaPlus } from "workspace-packages/inertia-plus";
import { Button } from "workspace-packages/ui/button";
import { Kbd } from "workspace-packages/ui/kbd";
import { PreviewProvider } from "workspace-packages/ui/preview";
import { TooltipProvider } from "workspace-packages/ui/tooltip";
import { computed, markRaw, ref } from "vue";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "workspace-packages/ui/sidebar";
import "vue-sonner/style.css";
import { Toaster } from "vue-sonner";
import { index as homeIndex } from "@/actions/App/Http/Controllers/HomeController";
import Topbar from "@/components/Topbar.vue";
import GlobalAlert from "@/components/GlobalAlert.vue";
import TerminalWidget from "@/components/widgets/Terminal.vue";
import { useModuleNavigation } from "@/composables/useModuleNavigation";
import { index as codeIndex } from "@/routes/code";
import { index as generationIndex } from "@/routes/generation";

const contentSheetTarget = ref<HTMLElement | null>(null);
const page = usePage();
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
const activeProjectTab = computed(function () {
  return page.component.startsWith("generation/")
    ? "generation"
    : projectTabs.active === "generation" ? "code" : projectTabs.active;
});

function selectProjectTab(project: string): void {
  projectTabs.select(project);

  if (project === "generation") {
    router.visit(generationIndex.url());
  } else if (page.component.startsWith("generation/")) {
    router.visit(codeIndex.url());
  }
}

const navigationItems = [
  { id: "home", label: "Home", icon: House, href: homeIndex.url() },
  { id: "code", label: "Code", icon: CodeXml, href: codeIndex.url() },
  { id: "code3", label: "Code3", icon: CodeXml, href: codeIndex.url() },
  { id: "code4", label: "Code4", icon: CodeXml, href: codeIndex.url() },
] as const;
</script>

<template>
  <PreviewProvider>
  <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden bg-background solid-surface noise-texture">

    <!-- Window Title Bar -->
    <Topbar class=" select-none [-webkit-app-region:drag] [&_button]:[-webkit-app-region:no-drag] pl-24 pr-4 pt-2">
        <template v-for="(project, tabIndex) in projectTabs.items" :key="project.id">

          <!-- Project tabs -->
          <Button type="button" :variant="activeProjectTab !== project.id ? 'secondary' : 'primary'" class="w-40 justify-start px-3! gap-2" size="xs" @click="selectProjectTab(project.id)">
            <component :is="project.icon" class="size-3.5" />
            {{ project.label }}
            <Kbd class="ml-auto bg-transparent">⌘ {{ tabIndex + 1 }}</Kbd>
          </Button>
        </template>

        <div class="ml-auto">
          <TooltipProvider>
            <TerminalWidget :sheet-target="contentSheetTarget" />
          </TooltipProvider>
        </div>
    </Topbar>

    <GlobalAlert />

    <!-- Content -->
      <div class="min-h-0 min-w-0 flex-1 rounded-2xl p-2">
        <div class="relative h-full">
          <slot />

          <div
            ref="contentSheetTarget"
            class="pointer-events-none absolute inset-0 z-40 overflow-hidden rounded-2xl" />
        </div>
      </div>

    <Toaster />
  </div>
  </PreviewProvider>
</template>
