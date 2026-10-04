<script setup lang="ts">
import { Link, router, usePage } from "@inertiajs/vue3";
import {
  BookOpen,
  CodeXml,
  FileCheck,
  KeyRound,
  Settings,
  Sparkles,
  SquareTerminal,
} from "@lucide/vue";
import { useEventListener } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { Sidebar, SidebarContent, SidebarProvider } from "workspace-packages/ui/sidebar";
import { cloneVNode, computed, h, KeepAlive, ref, useSlots } from "vue";
import "vue-sonner/style.css";
import { Toaster } from "vue-sonner";
import { index as homeIndex } from "@/actions/App/Http/Controllers/HomeController";
import Topbar from "@/components/Topbar.vue";
import { useModuleNavigation } from "@/composables/useModuleNavigation";
import { useNativeModuleViews } from "@/composables/useNativeModuleViews";
import { index } from "@/routes/code";
import { index as settingsIndex } from "@/routes/settings";
import { index as terminalIndex } from "@/routes/terminal";
import type { ModuleName } from "@/types/modules";

const page = usePage<{ preloadModules?: ModuleName[] }>();
const slots = useSlots();
const { activeModule, moduleUrl } = useModuleNavigation();
const moduleViewport = ref<HTMLElement>();
const {
  isNativeShell,
  isModuleView,
  state: moduleState,
  error: moduleError,
  openModule,
} = useNativeModuleViews(
  moduleViewport,
  function () {
    return moduleUrl("code", index.url());
  },
  function () {
    return page.props.preloadModules ?? [];
  },
);
const activeSection = computed(function () {
  return isNativeShell ? (moduleState.value?.activeModule ?? "code") : activeModule.value;
});
const navigationShortcuts: Record<string, () => string> = {
  "1": function () {
    return moduleUrl("terminal", terminalIndex.url());
  },
  "2": function () {
    return moduleUrl("code", index.url());
  },
};

function ModulePages() {
  const child = slots.default?.()[0];

  if (!child) return null;

  // Inertia changes its page key on visits; keep one instance per destination.
  const cachedPage = cloneVNode(child, {
    ...page.props,
    key: `${page.component}:${page.url}`,
  });

  return h(KeepAlive, null, {
    default: function () {
      return cachedPage;
    },
  });
}

function onModuleClick(event: MouseEvent, module: ModuleName): void {
  if (!isNativeShell) return;

  event.preventDefault();
  void openModule(module);
}

useEventListener(
  "keydown",
  function (event) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.isComposing) {
      return;
    }

    const key = event.code.startsWith("Digit") ? event.code.slice(5) : event.key;
    const getUrl = navigationShortcuts[key];

    if (!getUrl) return;

    event.preventDefault();
    event.stopPropagation();

    if (event.repeat) return;

    const url = getUrl();

    if (isNativeShell || isModuleView) {
      void openModule(key === "1" ? "terminal" : "code");
    } else if (page.url !== url) {
      router.visit(url);
    }
  },
  { capture: true },
);
</script>

<template>
  <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden">

    <!-- Window Title Bar -->
    <Topbar v-if="!isModuleView" class="pl-24 select-none [-webkit-app-region:drag]">
      <nav class="flex min-w-0 items-center gap-1 overflow-x-auto [-webkit-app-region:no-drag]">

        <!-- Home -->
        <Button
          type="button"
          as-child
          variant="ghost"
          size="xs"
          :class="[activeSection === 'home' ? 'opacity-100' : 'opacity-50']">
          <Link
              :href="moduleUrl('home', homeIndex.url())"
              @click.capture="onModuleClick($event, 'home')">
            <SquareTerminal />
            Home
          </Link>
        </Button>

        <!-- Terminal -->
        <Button
          type="button"
          as-child
          variant="ghost"
          size="xs"
          :class="[activeSection === 'terminal' ? 'opacity-100' : 'opacity-50']">
          <Link
              :href="moduleUrl('terminal', terminalIndex.url())"
              @click.capture="onModuleClick($event, 'terminal')">
            <SquareTerminal />
            Terminal
          </Link>
        </Button>

        <!-- Code -->
        <Button
          type="button"
          as-child
          variant="ghost"
          size="xs"
          :class="[activeSection === 'code' ? 'opacity-100' : 'opacity-50']">
          <Link
            :href="moduleUrl('code', index.url())"
            @click.capture="onModuleClick($event, 'code')">
            <CodeXml />
            Code
          </Link>
        </Button>

        <!-- Review -->
        <Button
          type="button"
          variant="ghost"
          size="xs"
          :class="[activeSection === 'review' ? 'opacity-100' : 'opacity-50']">
          <FileCheck />
          Review
        </Button>

        <!-- Generation -->
        <Button
          type="button"
          variant="ghost"
          size="xs"
          :class="[activeSection === 'generation' ? 'opacity-100' : 'opacity-50']">
          <Sparkles />
          Generation
        </Button>

        <!-- Skills -->
        <Button
          type="button"
          variant="ghost"
          size="xs"
          :class="[activeSection === 'skills' ? 'opacity-100' : 'opacity-50']">
          <BookOpen />
          Skills
        </Button>

        <!-- Secrets -->
        <Button
          type="button"
          variant="ghost"
          size="xs"
          :class="[activeSection === 'secrets' ? 'opacity-100' : 'opacity-50']">
          <KeyRound />
          Secrets
        </Button>

        <!-- Settings -->
        <Button
          type="button"
          as-child
          variant="ghost"
          size="xs"
          :class="[activeSection === 'settings' ? 'opacity-100' : 'opacity-50']">
          <Link
            :href="moduleUrl('settings', settingsIndex.url())"
            @click.capture="onModuleClick($event, 'settings')">
            <Settings />
            Settings
          </Link>
        </Button>
      </nav>
    </Topbar>

    <!-- Content -->
    <SidebarProvider :open="false" class="min-h-0 min-w-0 flex-1 overflow-hidden">

      <!-- Left Sidebar (Tools) -->

      <!--      <Sidebar collapsible="none" class="w-sidebar-width-compact shrink-0">-->

      <!--        <SidebarContent class="overflow-hidden py-2">-->

      <!--          <SidebarMenu>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Terminal &ndash;&gt;-->

      <!--              <SidebarMenuButton as-child size="icon" :is-active="activeSection === 'terminal'" tooltip="Terminal">-->

      <!--                <Link :href="moduleUrl('terminal', terminalIndex.url())" @click.capture="onModuleClick($event, 'terminal')">-->

      <!--                  <SquareTerminal/>-->

      <!--                </Link>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Code &ndash;&gt;-->

      <!--              <SidebarMenuButton as-child size="icon" :is-active="activeSection === 'code'" tooltip="Code">-->

      <!--                <Link :href="moduleUrl('code', index.url())" @click.capture="onModuleClick($event, 'code')">-->

      <!--                  <CodeXml/>-->

      <!--                </Link>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Review &ndash;&gt;-->

      <!--              <SidebarMenuButton type="button" size="icon" :is-active="activeSection === 'review'" tooltip="Review">-->

      <!--                <FileCheck/>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Generation &ndash;&gt;-->

      <!--              <SidebarMenuButton type="button" size="icon" :is-active="activeSection === 'generation'" tooltip="Generation">-->

      <!--                <Sparkles/>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Skills &ndash;&gt;-->

      <!--              <SidebarMenuButton type="button" size="icon" :is-active="activeSection === 'skills'" tooltip="Skills">-->

      <!--                <BookOpen/>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Secrets &ndash;&gt;-->

      <!--              <SidebarMenuButton type="button" size="icon" :is-active="activeSection === 'secrets'" tooltip="Secrets">-->

      <!--                <KeyRound/>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Settings &ndash;&gt;-->

      <!--              <SidebarMenuButton as-child size="icon" :is-active="activeSection === 'settings'" tooltip="Settings">-->

      <!--                <Link :href="moduleUrl('settings', settingsIndex.url())" @click.capture="onModuleClick($event, 'settings')">-->

      <!--                  <Settings/>-->

      <!--                </Link>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--          </SidebarMenu>-->

      <!--        </SidebarContent>-->

      <!--      </Sidebar>-->

      <!-- Content -->
      <div
        ref="moduleViewport"
        class="mb-2 min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain">
        <div
          v-if="isNativeShell"
          class="flex h-full items-center justify-center p-4 text-sm text-foreground-muted">
          <p v-if="moduleError || moduleState?.error">
            {{ moduleError || moduleState?.error }}
          </p>
        </div>
        <ModulePages v-else />
      </div>

      <!-- Global right sidebar -->
      <Sidebar
        v-if="!isModuleView"
        side="right"
        collapsible="none"
        class="w-sidebar-width-compact shrink-0 border-l border-sidebar-border">

        <!-- Content -->
        <SidebarContent class="overflow-hidden py-2">
          <div class="flex-1" />
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>

    <Toaster />
  </div>
</template>
