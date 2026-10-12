<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Video } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Textarea } from 'workspace-packages/ui/textarea'
import { Checkbox } from 'workspace-packages/ui/checkbox'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import { services } from './session-demo'
import UnsavedChanges from './UnsavedChanges.vue'
import { resetRoomMembers } from './room-members'
import { demo } from './demo-store'

const route = useRoute()
const router = useRouter()
const existing = computed(() => demo.sessions.find((session) => session.id === route.query.edit))
const topic = ref(
  existing.value?.name ?? (typeof route.query.topic === 'string' ? route.query.topic : ''),
)
const selected = ref(
  typeof route.query.services === 'string'
    ? route.query.services.split(',').filter((id) => services.some((service) => service.id === id))
    : [...(existing.value?.services ?? ['vue'])],
)
const instructions = ref(
  existing.value?.instructions ??
    (typeof route.query.instructions === 'string' ? route.query.instructions : ''),
)
const duration = ref(
  existing.value?.duration ??
    (typeof route.query.duration === 'string' ? route.query.duration : demo.workspace.duration),
)
const video = ref(
  existing.value?.video ??
    (route.query.video ? route.query.video !== 'false' : demo.workspace.video),
)
const timing = ref(existing.value?.status === 'Upcoming' ? 'later' : 'now')
const scheduledAt = ref(existing.value?.scheduledAt ?? '')
const memberIds = ref([
  ...(existing.value?.memberIds ??
    demo.people.filter((p) => p.role === 'Student' && p.status === 'Active').map((p) => p.id)),
])
const waitingRoom = ref(existing.value?.waitingRoom ?? demo.workspace.waitingRoom)
const chatEnabled = ref(existing.value?.chatEnabled ?? demo.workspace.studentChat)
const saved = ref(false)
const snapshot = () =>
  JSON.stringify([
    topic.value,
    selected.value,
    instructions.value,
    duration.value,
    video.value,
    timing.value,
    scheduledAt.value,
    memberIds.value,
    waitingRoom.value,
    chatEnabled.value,
  ])
const initial = snapshot()
const dirty = computed(() => !saved.value && snapshot() !== initial)
function toggleMember(id: string, value: boolean | 'indeterminate') {
  memberIds.value =
    value === true ? [...memberIds.value, id] : memberIds.value.filter((item) => item !== id)
}
const error = ref('')
const selectedNames = computed(() =>
  services.filter((service) => selected.value.includes(service.id)),
)
function toggleService(id: string, checked: boolean | 'indeterminate') {
  selected.value =
    checked === true
      ? [...selected.value.filter((value) => value !== id), id]
      : selected.value.filter((value) => value !== id)
}
function createSession(draft = false) {
  if (!topic.value.trim() || !selected.value.length) {
    error.value = 'Add a topic and select at least one service.'
    return
  }
  if (!draft && timing.value === 'later' && !scheduledAt.value) {
    error.value = 'Choose a date and time for this session.'
    return
  }
  if (!draft && timing.value === 'later' && new Date(scheduledAt.value).getTime() <= Date.now()) {
    error.value = 'Choose a time in the future.'
    return
  }
  const id = existing.value?.id ?? `session-${Date.now()}`
  const session = {
    id,
    name: topic.value.trim(),
    description:
      instructions.value.trim().split('\n')[0]?.slice(0, 140) || 'A new session, ready to explore.',
    services: [...selected.value],
    instructions: instructions.value.trim(),
    duration: duration.value,
    video: video.value,
    members: memberIds.value.length,
    memberIds: [...memberIds.value],
    waitingRoom: waitingRoom.value,
    chatEnabled: chatEnabled.value,
    scheduledAt: timing.value === 'later' ? scheduledAt.value : undefined,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...(existing.value?.status === 'Completed' ? { previousStatus: 'Completed' as const } : {}),
    status:
      existing.value?.status === 'Completed'
        ? ('Completed' as const)
        : draft
          ? ('Draft' as const)
          : timing.value === 'later'
            ? ('Upcoming' as const)
            : ('Live' as const),
    time:
      timing.value === 'later' && scheduledAt.value
        ? new Date(scheduledAt.value).toLocaleString([], {
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : (existing.value?.time ?? (draft ? 'Not scheduled' : 'Ready now')),
  }
  if (existing.value) Object.assign(existing.value, session)
  else demo.sessions.unshift(session)
  demo.notice = draft ? 'Draft saved in this preview.' : 'Session setup saved in this preview.'
  resetRoomMembers(id)
  saved.value = true
  void router.push(`/mockups/sessions/${id}`)
}
</script>

<template>
  <main class="h-full overflow-y-auto rounded-lg border border-border bg-background">
    <UnsavedChanges :dirty="dirty" />
    <div class="mx-auto max-w-5xl px-5 py-8 sm:px-10">
      <Button as-child variant="ghost" size="sm" class="-ml-3"
        ><RouterLink to="/mockups"><ArrowLeft /> Sessions</RouterLink></Button
      >
      <header class="mb-8 mt-6 space-y-2">
        <Badge variant="secondary" size="sm">Session setup · Mockup</Badge>
        <h1 class="text-3xl font-semibold tracking-tight">
          {{ existing ? 'Fine-tune your session.' : 'What are we building?' }}
        </h1>
        <p class="text-sm text-muted-foreground">
          Choose a topic and give your students the tools to explore it.
        </p>
      </header>
      <form
        class="grid items-start gap-8 lg:grid-cols-[1fr_280px]"
        @submit.prevent="createSession()"
      >
        <div class="space-y-8">
          <section class="space-y-5" aria-labelledby="details-heading">
            <h2 id="details-heading" class="text-sm font-semibold">
              01 <span class="ml-2">The essentials</span>
            </h2>
            <Field orientation="vertical"
              ><FieldLabel for="session-topic">Session topic</FieldLabel
              ><Input
                id="session-topic"
                v-model="topic"
                placeholder="e.g. Building reactive interfaces"
                maxlength="100"
                required
            /></Field>
            <Field orientation="vertical"
              ><FieldLabel for="session-instructions"
                >Instructions
                <span class="font-normal text-muted-foreground">(optional)</span></FieldLabel
              ><Textarea
                id="session-instructions"
                v-model="instructions"
                placeholder="What should students try? What will they walk away with?"
                class="min-h-28"
                maxlength="2000"
            /></Field>
          </section>
          <section class="space-y-4 border-t border-border pt-7" aria-labelledby="services-heading">
            <div class="space-y-1">
              <h2 id="services-heading" class="text-sm font-semibold">
                02 <span class="ml-2">Services & environments</span>
              </h2>
              <p class="text-xs text-muted-foreground">
                Choose one or more. Students can switch between these in their workspace.
              </p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
              <label
                v-for="service in services"
                :key="service.id"
                :for="`service-${service.id}`"
                class="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors"
                :class="
                  selected.includes(service.id)
                    ? 'border-primary/60 bg-primary/5'
                    : 'border-border bg-surface hover:border-muted-foreground/50'
                "
              >
                <span
                  class="flex size-9 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold"
                  :class="service.color"
                  >{{ service.mark }}</span
                >
                <span class="flex-1 space-y-1"
                  ><span class="block text-sm font-semibold">{{ service.name }}</span
                  ><span class="block text-xs leading-relaxed text-muted-foreground">{{
                    service.description
                  }}</span></span
                >
                <Checkbox
                  :id="`service-${service.id}`"
                  :model-value="selected.includes(service.id)"
                  :aria-label="service.name"
                  @update:model-value="toggleService(service.id, $event)"
                />
              </label>
            </div>
          </section>
          <section class="space-y-4 border-t border-border pt-7" aria-labelledby="room-heading">
            <h2 id="room-heading" class="text-sm font-semibold">
              03 <span class="ml-2">The room</span>
            </h2>
            <Field orientation="vertical"
              ><FieldLabel for="session-timing">When is it happening?</FieldLabel
              ><NativeSelect id="session-timing" v-model="timing"
                ><NativeSelectOption value="now">Ready to start</NativeSelectOption
                ><NativeSelectOption value="later"
                  >Schedule for later</NativeSelectOption
                ></NativeSelect
              ></Field
            >
            <Field v-if="timing === 'later'" orientation="vertical"
              ><FieldLabel for="session-date">Date and time</FieldLabel
              ><Input id="session-date" v-model="scheduledAt" type="datetime-local" required
            /></Field>
            <Field orientation="vertical"
              ><FieldLabel for="session-duration">Planned duration</FieldLabel
              ><NativeSelect id="session-duration" v-model="duration"
                ><NativeSelectOption value="30">30 minutes</NativeSelectOption
                ><NativeSelectOption value="60">60 minutes</NativeSelectOption
                ><NativeSelectOption value="90">90 minutes</NativeSelectOption
                ><NativeSelectOption value="120">2 hours</NativeSelectOption></NativeSelect
              ></Field
            >
            <label
              for="session-video"
              class="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-4"
              ><Video class="size-5 text-muted-foreground" /><span class="flex-1"
                ><span class="block text-sm font-medium">Include a video call</span
                ><span class="text-xs text-muted-foreground"
                  >Learn together with microphones and cameras.</span
                ></span
              ><Checkbox id="session-video" v-model="video"
            /></label>
          </section>
          <section class="space-y-4 border-t border-border pt-7">
            <h2 class="text-sm font-semibold">04 <span class="ml-2">People & access</span></h2>
            <label
              v-for="person in demo.people.filter(
                (p) => p.role === 'Student' && p.status === 'Active',
              )"
              :key="person.id"
              class="flex items-center gap-3 text-sm"
              ><Checkbox
                :model-value="memberIds.includes(person.id)"
                :aria-label="person.name"
                @update:model-value="toggleMember(person.id, $event)"
              />{{ person.name }}</label
            >
            <label class="flex items-center gap-3 text-sm"
              ><Checkbox v-model="waitingRoom" />Instructor admits students from the waiting
              room</label
            >
            <label class="flex items-center gap-3 text-sm"
              ><Checkbox v-model="chatEnabled" />Students can send messages</label
            >
            <p class="text-xs text-muted-foreground">
              Invitations stay private. Manage workspace invitations from People.
            </p>
          </section>
        </div>
        <Card class="gap-5 p-5 lg:sticky lg:top-8">
          <p class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Your session
          </p>
          <h2 class="break-words text-lg font-semibold">
            {{ topic.trim() || 'A new idea starts here' }}
          </h2>
          <div class="space-y-3 text-sm">
            <p class="flex items-center gap-2 text-muted-foreground">
              <LockKeyhole class="size-4" /> Private session
            </p>
            <p class="text-muted-foreground">
              {{ duration }} minutes · {{ video ? 'Video call included' : 'Code workspace only' }}
            </p>
            <div class="flex flex-wrap gap-2">
              <Badge v-for="service in selectedNames" :key="service.id" variant="secondary"
                ><Check class="size-3" />{{ service.name }}</Badge
              ><span v-if="!selected.length" class="text-xs text-muted-foreground"
                >Select an environment to continue.</span
              >
            </div>
          </div>
          <p v-if="error" role="alert" class="text-xs text-destructive">{{ error }}</p>
          <Button type="submit" class="w-full"
            >{{ existing ? 'Save changes' : 'Create session' }} <ArrowRight
          /></Button>
          <Button type="button" variant="outline" class="w-full" @click="createSession(true)"
            >Save as draft</Button
          >
          <p class="text-xs leading-relaxed text-muted-foreground">
            Saved only in this preview. No invitations are sent.
          </p>
        </Card>
      </form>
    </div>
  </main>
</template>
