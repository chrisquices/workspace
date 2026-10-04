<script setup lang="ts">
import {Link, router, usePage} from "@inertiajs/vue3";
import {
  BookOpen,
  CodeXml,
  FileCheck,
  House,
  KeyRound,
  Settings,
  Sparkles,
} from "@lucide/vue";
import {useEventListener} from "@vueuse/core";
import {Button} from "workspace-packages/ui/button";
import {ref} from "vue";
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "workspace-packages/ui/sidebar";
import "vue-sonner/style.css";
import {Toaster} from "vue-sonner";
import {index as homeIndex} from "@/actions/App/Http/Controllers/HomeController";
import Topbar from "@/components/Topbar.vue";
import TerminalWidget from "@/components/widgets/Terminal.vue";
import {useModuleNavigation} from "@/composables/useModuleNavigation";
import {index} from "@/routes/code";
import {index as settingsIndex} from "@/routes/settings";

const sidebarFlyoutTarget = ref<HTMLElement | null>(null);
const {activeModule: activeSection, moduleUrl} = useModuleNavigation();
const navigationItems = [
  {id: "home", label: "Home", icon: House, href: homeIndex.url()},
  {id: "code", label: "Code", icon: CodeXml, href: index.url()},
  {id: "review", label: "Review", icon: FileCheck, href: null},
  {id: "generation", label: "Generation", icon: Sparkles, href: null},
  {id: "skills", label: "Skills", icon: BookOpen, href: null},
  {id: "secrets", label: "Secrets", icon: KeyRound, href: null},
  {id: "settings", label: "Settings", icon: Settings, href: settingsIndex.url()},
] as const;

</script>

<template>
  <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden ambient-background">

    <!-- Window Title Bar -->
    <Topbar class="pl-24 select-none [-webkit-app-region:drag]">
      <nav class="flex min-w-0 items-center gap-1 overflow-x-auto [-webkit-app-region:no-drag]">

        <!-- Navigation -->
        <Button
            v-for="item in navigationItems"
            :key="item.id"
            type="button"
            :as-child="!!item.href"
            variant="link"
            size="xs"
            :class="[activeSection === item.id ? '' : 'text-foreground-muted']">
          <Link v-if="item.href" :href="moduleUrl(item.id, item.href)">
            <component :is="item.icon"/>
            {{ item.label }}
          </Link>
          <template v-else>
            <component :is="item.icon"/>
            {{ item.label }}
          </template>
        </Button>
      </nav>
    </Topbar>

    <!-- Content -->
    <SidebarProvider :open="false" class="relative min-h-0 min-w-0 flex-1 overflow-hidden">

      <!-- Left Sidebar (Tools) -->
      <Sidebar collapsible="none" class="w-sidebar-width-compact">

        <!-- Navigation -->
        <SidebarContent class="overflow-hidden py-2">
          <SidebarMenu>
            <SidebarMenuItem v-for="item in navigationItems" :key="item.id">
              <SidebarMenuButton
                  type="button"
                  :as-child="!!item.href"
                  size="icon"
                  :is-active="activeSection === item.id"
                  :tooltip="item.label">
                <Link v-if="item.href" :href="moduleUrl(item.id, item.href)">
                  <component :is="item.icon"/>
                  <span class="sr-only">{{ item.label }}</span>
                </Link>
                <template v-else>
                  <component :is="item.icon"/>
                  <span class="sr-only">{{ item.label }}</span>
                </template>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>

      <!-- Content -->
      <div class="mb-4 min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl bg-surface-muted">
        <div class="h-full overflow-auto overscroll-contain">
          <slot/>
        </div>
      </div>

      <div ref="sidebarFlyoutTarget"
           class="pointer-events-none absolute inset-y-0 left-0 right-(--sidebar-width-compact) z-40 overflow-hidden"/>

      <!-- Global right sidebar -->
      <Sidebar
          collapsed
          side="right"
          collapsible="none"
          class="w-sidebar-width-compact">

        <!-- Content -->
        <SidebarContent class="overflow-hidden py-2 flex items-center flex-col">

          <TerminalWidget :sheet-target="sidebarFlyoutTarget"/>

        </SidebarContent>
      </Sidebar>
    </SidebarProvider>

    <Toaster/>
  </div>
</template>
