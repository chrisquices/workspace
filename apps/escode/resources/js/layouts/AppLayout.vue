<script setup lang="ts">
import {Link, router, usePage} from "@inertiajs/vue3";
import {
  BookOpen,
  CodeXml,
  FileCheck,
  KeyRound,
  Settings,
  Sparkles,
  SquareTerminal,
} from "@lucide/vue";
import {useEventListener} from "@vueuse/core";
import {Button} from "workspace-packages/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "workspace-packages/ui/sidebar";
import {ref} from "vue";
import "vue-sonner/style.css";
import {Toaster} from "vue-sonner";
import {index as homeIndex} from "@/actions/App/Http/Controllers/HomeController";
import Topbar from "@/components/Topbar.vue";
import TerminalWidget from "@/components/widgets/Terminal.vue";
import {useModuleNavigation} from "@/composables/useModuleNavigation";
import {index} from "@/routes/code";
import {index as settingsIndex} from "@/routes/settings";
import {index as terminalIndex} from "@/routes/terminal";

const page = usePage();
const {activeModule: activeSection, moduleUrl} = useModuleNavigation();
const terminalWidgetOpen = ref(false);
const terminalWidgetAnchor = ref<HTMLElement>();
const terminalWidgetWidth = "min(40rem, calc(100vw - var(--sidebar-width-compact) - 2rem))";
const navigationShortcuts: Record<string, () => string> = {
  "1": function () {
    return moduleUrl("terminal", terminalIndex.url());
  },
  "2": function () {
    return moduleUrl("code", index.url());
  },
};

function toggleTerminalWidget(event: MouseEvent): void {
  if (!(event.currentTarget instanceof HTMLElement)) return;

  terminalWidgetAnchor.value = event.currentTarget;
  terminalWidgetOpen.value = !terminalWidgetOpen.value;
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

      if (page.url !== url) {
        router.visit(url);
      }
    },
    {capture: true},
);
</script>

<template>
  <div class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden">

    <!-- Window Title Bar -->
    <Topbar class="pl-24 select-none [-webkit-app-region:drag]">
      <nav class="flex min-w-0 items-center gap-1 overflow-x-auto [-webkit-app-region:no-drag]">

        <!-- Home -->
        <Button
            type="button"
            as-child
            variant="ghost"
            size="xs"
            :class="[activeSection === 'home' ? 'opacity-100' : 'opacity-50']">
          <Link
              :href="moduleUrl('home', homeIndex.url())">
            <SquareTerminal/>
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
              :href="moduleUrl('terminal', terminalIndex.url())">
            <SquareTerminal/>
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
              :href="moduleUrl('code', index.url())">
            <CodeXml/>
            Code
          </Link>
        </Button>

        <!-- Review -->
        <Button
            type="button"
            variant="ghost"
            size="xs"
            :class="[activeSection === 'review' ? 'opacity-100' : 'opacity-50']">
          <FileCheck/>
          Review
        </Button>

        <!-- Generation -->
        <Button
            type="button"
            variant="ghost"
            size="xs"
            :class="[activeSection === 'generation' ? 'opacity-100' : 'opacity-50']">
          <Sparkles/>
          Generation
        </Button>

        <!-- Skills -->
        <Button
            type="button"
            variant="ghost"
            size="xs"
            :class="[activeSection === 'skills' ? 'opacity-100' : 'opacity-50']">
          <BookOpen/>
          Skills
        </Button>

        <!-- Secrets -->
        <Button
            type="button"
            variant="ghost"
            size="xs"
            :class="[activeSection === 'secrets' ? 'opacity-100' : 'opacity-50']">
          <KeyRound/>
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
              :href="moduleUrl('settings', settingsIndex.url())">
            <Settings/>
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

      <!--                <Link :href="moduleUrl('terminal', terminalIndex.url())">-->

      <!--                  <SquareTerminal/>-->

      <!--                </Link>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--            <SidebarMenuItem>-->

      <!--              &lt;!&ndash; Code &ndash;&gt;-->

      <!--              <SidebarMenuButton as-child size="icon" :is-active="activeSection === 'code'" tooltip="Code">-->

      <!--                <Link :href="moduleUrl('code', index.url())">-->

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

      <!--                <Link :href="moduleUrl('settings', settingsIndex.url())">-->

      <!--                  <Settings/>-->

      <!--                </Link>-->

      <!--              </SidebarMenuButton>-->

      <!--            </SidebarMenuItem>-->

      <!--          </SidebarMenu>-->

      <!--        </SidebarContent>-->

      <!--      </Sidebar>-->

      <!-- Content -->
      <div
          class="mb-2 min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-surface-muted rounded-2xl">
        <slot />
      </div>

      <!-- Global right sidebar -->
      <Sidebar
         
          collapsed
          side="right"
          collapsible="none"
          class="w-sidebar-width-compact shrink-0 border-l border-sidebar-border">

        <!-- Content -->
        <SidebarContent class="overflow-hidden py-2">
            <SidebarMenu>
              <SidebarMenuItem>

                <!-- Terminal -->
                <SidebarMenuButton
                    type="button"
                    size="icon"
                    :is-active="terminalWidgetOpen"
                    tooltip="Terminal"
                    @click="toggleTerminalWidget">
                    <SquareTerminal/>
                    <span class="sr-only">Terminal</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>

    <TerminalWidget
       
        v-model:open="terminalWidgetOpen"
        :width="terminalWidgetWidth"
        :anchor="terminalWidgetAnchor" />

    <Toaster/>
  </div>
</template>
