<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, BookOpen, ChevronDown } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from 'workspace-packages/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'workspace-packages/ui/dialog'
import { Avatar, AvatarFallback } from 'workspace-packages/ui/avatar'
import RoomGuard from './RoomGuard.vue'
import MockWorkspace from './MockWorkspace.vue'
import MockCallBar from './MockCallBar.vue'
import { demo } from './demo-store'
import { roomMembersFor } from './room-members'
import { useDemoSession } from './session-demo'

const route = useRoute()
const { title, selectedServices, instructions } = useDemoSession()
const briefOpen = ref(false)
const membersOpen = ref(false)
const roomPeople = roomMembersFor(
  String(route.query.sessionId ?? 'reactive'),
  selectedServices.value,
)
const members = computed(() => [
  demo.profile.name + ' · Instructor',
  ...roomPeople.filter((person) => !person.removed && !person.banned).map((person) => person.name),
])
</script>

<template>
  <main
    class="flex h-full min-h-0 flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-background p-3"
  >
    <RoomGuard />
    <header class="flex shrink-0 flex-wrap items-center gap-3 px-1 py-1">
      <Button as-child variant="ghost" size="icon-sm"
        ><RouterLink to="/mockups/learn" aria-label="Back to my learning"><ArrowLeft /></RouterLink
      ></Button>
      <div class="min-w-0 flex-1">
        <p class="text-[11px] text-muted-foreground">Pragma / Session</p>
        <h1 class="truncate text-sm font-semibold">{{ title }}</h1>
      </div>
      <Badge variant="secondary">Student view · Mockup</Badge
      ><Button as-child variant="ghost" size="sm"
        ><RouterLink :to="{ path: '/mockups/session/admin', query: route.query }"
          >Instructor view</RouterLink
        ></Button
      >
    </header>
    <Collapsible
      v-model:open="briefOpen"
      class="shrink-0 rounded-lg border border-border bg-surface"
      ><CollapsibleTrigger as-child
        ><Button variant="ghost" class="w-full justify-start px-4 text-xs"
          ><BookOpen /><span class="flex-1 text-left">Session brief</span
          ><span class="hidden font-normal text-muted-foreground sm:inline"
            >{{ demo.profile.name }} · Instructor</span
          ><ChevronDown :class="{ 'rotate-180': briefOpen }" /></Button></CollapsibleTrigger
      ><CollapsibleContent
        ><p class="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">
          {{ instructions || 'Your instructor has not added instructions yet.' }}
        </p></CollapsibleContent
      ></Collapsible
    >
    <div class="min-h-96 flex-1"><MockWorkspace :services="selectedServices" /></div>
    <MockCallBar :member-count="members.length" @members="membersOpen = true" />
    <Dialog v-model:open="membersOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>In this session</DialogTitle
          ><DialogDescription
            >{{ members.length }} people learning together.</DialogDescription
          ></DialogHeader
        >
        <ul class="space-y-3">
          <li v-for="member in members" :key="member" class="flex items-center gap-3 text-sm">
            <Avatar class="size-8"
              ><AvatarFallback>{{
                member
                  .split(' ')
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
              }}</AvatarFallback></Avatar
            >{{ member }}
          </li>
        </ul></DialogContent
      ></Dialog
    >
  </main>
</template>
