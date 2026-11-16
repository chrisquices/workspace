<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import {
  Bell,
  BookOpen,
  CalendarDays,
  Code2,
  HelpCircle,
  Home,
  LogOut,
  Settings,
  Users,
  X,
} from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'workspace-packages/ui/dropdown-menu'
import { Avatar, AvatarFallback } from 'workspace-packages/ui/avatar'
import { demo, initials } from './demo-store'

const route = useRoute()
const router = useRouter()
const guest = computed(() => route.meta.mockGuest)
const immersive = computed(() => route.meta.mockImmersive)
const previewRole = ref(demo.role)
watch(
  () => demo.role,
  (role) => {
    previewRole.value = role
  },
)
const home = computed(() => (demo.role === 'instructor' ? '/mockups' : '/mockups/learn'))
const unread = computed(() => demo.notifications.filter((item) => !item.read).length)
const navigation = computed(() => [
  { to: home.value, label: demo.role === 'instructor' ? 'Overview' : 'My learning', icon: Home },
  { to: '/mockups/sessions', label: 'Sessions', icon: CalendarDays },
  {
    to: '/mockups/library',
    label: demo.role === 'instructor' ? 'Lesson library' : 'Resources',
    icon: BookOpen,
  },
  ...(demo.role === 'instructor' ? [{ to: '/mockups/people', label: 'People', icon: Users }] : []),
  { to: '/mockups/settings', label: 'Settings', icon: Settings },
  { to: '/mockups/flows', label: 'All screens', icon: HelpCircle },
])
watch(
  () => route.meta.mockRole,
  (role) => {
    if (role === 'instructor' || role === 'user') demo.role = role
  },
  { immediate: true },
)
async function switchRole() {
  const nextRole = previewRole.value
  const failure = await router.push(nextRole === 'instructor' ? '/mockups' : '/mockups/learn')
  if (failure) previewRole.value = demo.role
}
</script>
<template>
  <div
    class="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-background"
  >
    <header
      class="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6"
    >
      <RouterLink :to="home" class="flex items-center gap-2 text-base font-semibold tracking-tight"
        ><Code2 class="size-5 text-primary" />Pragma</RouterLink
      ><Badge variant="secondary" size="sm">UI preview</Badge
      ><span class="hidden text-xs text-muted-foreground xl:inline">{{ demo.workspace.name }}</span>
      <div class="ml-auto flex items-center gap-2">
        <label v-if="!guest" class="flex items-center gap-2"
          ><span class="hidden text-[11px] text-muted-foreground md:inline">Preview as</span
          ><NativeSelect
            v-model="previewRole"
            aria-label="Preview role"
            class="h-8 text-xs"
            @update:model-value="switchRole"
            ><NativeSelectOption value="instructor">Instructor</NativeSelectOption
            ><NativeSelectOption value="user">Student</NativeSelectOption></NativeSelect
          ></label
        >
        <Button as-child variant="ghost" size="icon-sm"
          ><RouterLink to="/mockups/help" aria-label="Help and preview guide"
            ><HelpCircle /></RouterLink
        ></Button>
        <Button v-if="!guest" as-child variant="ghost" size="icon-sm" class="relative"
          ><RouterLink to="/mockups/notifications" :aria-label="`Notifications, ${unread} unread`"
            ><Bell /><span
              v-if="unread"
              class="absolute right-1 top-1 size-1.5 rounded-full bg-primary" /></RouterLink
        ></Button>
        <DropdownMenu v-if="!guest"
          ><DropdownMenuTrigger as-child
            ><Button variant="ghost" size="icon-sm" aria-label="Account menu"
              ><Avatar class="size-7"
                ><AvatarFallback>{{
                  initials(
                    demo.role === 'instructor' ? demo.profile.name : demo.studentProfile.name,
                  )
                }}</AvatarFallback></Avatar
              ></Button
            ></DropdownMenuTrigger
          ><DropdownMenuContent align="end"
            ><DropdownMenuItem as-child
              ><RouterLink to="/mockups/settings"
                ><Settings /> Account settings</RouterLink
              ></DropdownMenuItem
            ><DropdownMenuItem as-child
              ><RouterLink to="/mockups/help"
                ><HelpCircle /> Help & preview guide</RouterLink
              ></DropdownMenuItem
            ><DropdownMenuItem as-child
              ><RouterLink to="/mockups/settings/editor"
                ><Code2 />Editor preferences</RouterLink
              ></DropdownMenuItem
            ><DropdownMenuItem v-if="demo.role === 'instructor'" as-child
              ><RouterLink to="/mockups/workspace"
                ><Settings />Workspace settings</RouterLink
              ></DropdownMenuItem
            ><DropdownMenuSeparator /><DropdownMenuItem as-child
              ><RouterLink to="/mockups/login"
                ><LogOut /> Sign out of preview</RouterLink
              ></DropdownMenuItem
            ></DropdownMenuContent
          ></DropdownMenu
        >
      </div>
    </header>
    <nav
      v-if="!guest && !immersive"
      aria-label="Main navigation"
      class="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-3 py-2 sm:px-5"
    >
      <Button
        v-for="item in navigation"
        :key="item.to"
        as-child
        :variant="
          route.path === item.to || (item.to !== home && route.path.startsWith(item.to + '/'))
            ? 'secondary'
            : 'ghost'
        "
        size="sm"
        ><RouterLink :to="item.to" :aria-current="route.path === item.to ? 'page' : undefined"
          ><component :is="item.icon" />{{ item.label }}</RouterLink
        ></Button
      >
    </nav>
    <div
      v-if="demo.notice"
      role="status"
      class="flex shrink-0 items-center gap-3 border-b border-border bg-primary/5 px-5 py-2 text-xs"
    >
      <span class="flex-1">{{ demo.notice }}</span
      ><Button
        size="icon-xs"
        variant="ghost"
        aria-label="Dismiss notification"
        @click="demo.notice = ''"
        ><X
      /></Button>
    </div>
    <div class="min-h-0 flex-1"><RouterView :key="route.fullPath" /></div>
    <div
      v-if="!immersive"
      class="flex shrink-0 items-center justify-between gap-3 border-t border-border px-5 py-2 text-[10px] text-muted-foreground"
    >
      <span>Private workspace · Sample data · Changes reset on reload</span
      ><RouterLink to="/mockups/flows" class="underline underline-offset-2"
        >Explore all screens & states</RouterLink
      >
    </div>
  </div>
</template>
