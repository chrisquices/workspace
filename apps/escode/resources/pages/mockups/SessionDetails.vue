<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Copy,
  LockKeyhole,
  Pencil,
  Users,
  Video,
} from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'workspace-packages/ui/dialog'
import { Avatar, AvatarFallback } from 'workspace-packages/ui/avatar'
import MockPage from './MockPage.vue'
import { demo, sessionQuery } from './demo-store'
const route = useRoute()
const router = useRouter()
const session = computed(() => demo.sessions.find((item) => item.id === route.params.id))
const archiveOpen = ref(false)
const deleteOpen = ref(false)
function deleteSession() {
  if (!session.value) return
  demo.sessions = demo.sessions.filter((item) => item.id !== session.value?.id)
  deleteOpen.value = false
  demo.notice = 'Session removed from the preview.'
  void router.push('/mockups/sessions')
}
function startSession() {
  if (
    demo.role === 'instructor' &&
    session.value &&
    ['Draft', 'Upcoming'].includes(session.value.status)
  )
    session.value.status = 'Live'
}
async function copyLink() {
  if (!session.value) return
  const url = new URL('/mockups/join', window.location.origin)
  url.searchParams.set('sessionId', session.value.id)
  try {
    await navigator.clipboard.writeText(url.href)
    demo.notice = 'Preview invitation link copied.'
  } catch {
    demo.notice = `Copy this preview link: ${url.href}`
  }
}
function archive() {
  if (!session.value) return
  session.value.previousStatus = session.value.status
  session.value.status = 'Archived'
  archiveOpen.value = false
  demo.notice = 'Session archived in this preview.'
}
function restore() {
  if (session.value) {
    session.value.status =
      session.value.previousStatus === 'Live' ? 'Draft' : (session.value.previousStatus ?? 'Draft')
    demo.notice = 'Session restored in this preview.'
  }
}
function duplicate() {
  if (!session.value) return
  const copy = {
    ...session.value,
    id: `session-${Date.now()}`,
    name: `${session.value.name} (copy)`,
    status: 'Draft' as const,
    members: 0,
    memberIds: [],
    scheduledAt: undefined,
    time: 'Not scheduled',
  }
  demo.sessions.unshift(copy)
  void router.push(`/mockups/sessions/${copy.id}`)
  demo.notice = 'A draft copy is ready to edit.'
}
</script>
<template>
  <MockPage
    v-if="session"
    :title="session.name"
    :description="session.description"
    eyebrow="Sessions / Overview"
  >
    <template #actions
      ><Button
        v-if="demo.role === 'instructor' && session.status !== 'Archived'"
        as-child
        variant="outline"
        ><RouterLink
          :to="{
            path: '/mockups/session/create',
            query: { ...sessionQuery(session), edit: session.id },
          }"
          ><Pencil />Edit setup</RouterLink
        ></Button
      ><Button v-if="session.status === 'Completed'" as-child
        ><RouterLink :to="{ path: '/mockups/session/review', query: { sessionId: session.id } }"
          >View recap<ArrowRight /></RouterLink></Button
      ><Button
        v-else-if="
          !['Archived', 'Draft'].includes(session.status) ||
          (demo.role === 'instructor' && session.status === 'Draft')
        "
        as-child
        ><RouterLink
          :to="{
            path: demo.role === 'instructor' ? '/mockups/session/admin' : '/mockups/session/lobby',
            query: sessionQuery(session),
          }"
          @click="startSession"
          >{{ demo.role === 'instructor' ? 'Open room' : 'Get ready to join'
          }}<ArrowRight /></RouterLink></Button
    ></template>
    <div class="flex flex-wrap items-center gap-3">
      <Badge :variant="session.status === 'Live' ? 'success' : 'secondary'">{{
        session.status
      }}</Badge
      ><span class="flex items-center gap-1.5 text-xs text-muted-foreground"
        ><LockKeyhole class="size-3.5" />Private · Invited members only</span
      >
    </div>
    <div class="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
      <div class="space-y-5">
        <Card class="p-6"
          ><h2 class="text-base font-semibold">The session brief</h2>
          <p class="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
            {{
              session.instructions ||
              'No instructions yet. Add a brief so everyone knows where to start.'
            }}
          </p>
          <div class="flex flex-wrap gap-2">
            <Badge v-for="service in session.services" :key="service" variant="secondary">{{
              service
            }}</Badge>
          </div></Card
        ><Card class="p-6"
          ><div class="flex items-center justify-between">
            <h2 class="text-base font-semibold">People in this room</h2>
            <span class="text-xs text-muted-foreground">{{ session.members }} members</span>
          </div>
          <div v-if="session.members" class="space-y-3">
            <div
              v-for="person in demo.people
                .filter(
                  (person) =>
                    person.status === 'Active' &&
                    (!session?.memberIds || session.memberIds.includes(person.id)),
                )
                .slice(0, 4)"
              :key="person.id"
              class="flex items-center gap-3"
            >
              <Avatar class="size-8"
                ><AvatarFallback>{{ person.initials }}</AvatarFallback></Avatar
              ><span class="flex-1 text-sm">{{ person.name }}</span
              ><span class="text-xs text-muted-foreground">{{ person.role }}</span>
            </div>
          </div>
          <p v-else class="text-sm text-muted-foreground">
            A quiet room, ready for your first learners.
          </p>
          <Button
            v-if="demo.role === 'instructor'"
            as-child
            variant="outline"
            size="sm"
            class="self-start"
            ><RouterLink to="/mockups/people"><Users />Manage people</RouterLink></Button
          ></Card
        >
      </div>
      <div class="space-y-4">
        <Card class="p-5"
          ><h2 class="text-sm font-semibold">At a glance</h2>
          <p class="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays class="size-4" />{{ session.time }}
          </p>
          <p class="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock3 class="size-4" />{{ session.duration }} minutes
          </p>
          <p class="flex items-center gap-2 text-sm text-muted-foreground">
            <Video class="size-4" />{{
              session.video ? 'Video call included' : 'Code workspace only'
            }}
          </p>
          <Button variant="outline" @click="copyLink"><Copy />Copy invitation link</Button></Card
        ><Card v-if="demo.role === 'instructor'" class="p-5"
          ><h2 class="text-sm font-semibold">Session options</h2>
          <Button variant="outline" @click="duplicate">Duplicate as draft</Button
          ><Button v-if="session.status === 'Archived'" variant="outline" @click="restore"
            >Restore session</Button
          ><Button
            v-if="session.status === 'Archived'"
            variant="destructive"
            @click="deleteOpen = true"
            >Delete permanently</Button
          ><Button v-else variant="ghost" class="text-destructive" @click="archiveOpen = true"
            >Archive session</Button
          ></Card
        >
      </div>
    </div>
    <Dialog v-model:open="archiveOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Archive this session?</DialogTitle
          ><DialogDescription
            >It will move to Archived. You can restore it from the sessions list.</DialogDescription
          ></DialogHeader
        ><DialogFooter
          ><Button variant="outline" @click="archiveOpen = false">Keep session</Button
          ><Button @click="archive">Archive session</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
    <Dialog v-model:open="deleteOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Delete this session?</DialogTitle
          ><DialogDescription
            >This removes the archived session from this preview. You cannot undo this without
            reloading the sample data.</DialogDescription
          ></DialogHeader
        ><DialogFooter
          ><Button variant="outline" @click="deleteOpen = false">Keep session</Button
          ><Button variant="destructive" @click="deleteSession"
            >Delete session</Button
          ></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </MockPage>
  <MockPage
    v-else
    title="Session not found"
    description="This preview link does not match a session in the current demo."
    ><Button as-child class="self-start"
      ><RouterLink to="/mockups/sessions">Back to sessions</RouterLink></Button
    ></MockPage
  >
</template>
