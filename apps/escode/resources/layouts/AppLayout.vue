<script setup lang="ts">
import { computed } from 'vue'
import {
  Bell,
  BookOpen,
  CalendarDays,
  Code2,
  Home,
  LayoutDashboard,
  ListChecks,
  Plus,
  Settings,
  SlidersHorizontal,
  Users,
} from '@lucide/vue'
import { TooltipProvider } from 'workspace-packages/ui/tooltip'
import AppNavigationRail from '@/components/AppNavigationRail.vue'
import { demo } from '@/pages/mockups/demo-store'
const leftNavigation = computed(() => [
  {
    label: 'Dashboard',
    to: demo.role === 'user' ? '/mockups/learn' : '/mockups',
    icon: LayoutDashboard,
    exact: true,
  },
  { label: 'Sessions', to: '/mockups/sessions', icon: CalendarDays },
  ...(demo.role === 'instructor'
    ? [{ label: 'Create session', to: '/mockups/session/create', icon: Plus }]
    : [{ label: 'Join session', to: '/mockups/join', icon: Plus }]),
  { label: 'Lesson library', to: '/mockups/library', icon: BookOpen },
  ...(demo.role === 'instructor'
    ? [{ label: 'People & invitations', to: '/mockups/people', icon: Users }]
    : []),
  { label: 'Code editor', to: '/editor', icon: Code2 },
])
const rightNavigation = computed(() => [
  { label: 'Notifications', to: '/mockups/notifications', icon: Bell },
  { label: 'Account settings', to: '/mockups/settings', icon: Settings, exact: true },
  { label: 'Editor preferences', to: '/mockups/settings/editor', icon: SlidersHorizontal },
  ...(demo.role === 'instructor'
    ? [{ label: 'Workspace settings', to: '/mockups/workspace', icon: Users }]
    : []),
  { label: 'All screens & flows', to: '/mockups/flows', icon: ListChecks },
  { label: 'Signed-in account', to: '/', icon: Home, exact: true },
])
</script>

<template>
  <TooltipProvider>
    <div
      class="fixed inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden bg-background noise-texture"
    >
      <div class="flex min-h-0 min-w-0 flex-1">
        <AppNavigationRail side="left" label="Workspace navigation" :items="leftNavigation" />
        <div class="min-h-0 min-w-0 flex-1 py-2">
          <div class="relative h-full space-y-2"><slot /></div>
        </div>
        <AppNavigationRail
          side="right"
          label="Settings and account navigation"
          :items="rightNavigation"
        />
      </div>
    </div>
  </TooltipProvider>
</template>
