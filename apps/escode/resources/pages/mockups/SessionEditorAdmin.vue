<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeft,
  Ban,
  Code2,
  Hand,
  LayoutGrid,
  List,
  Maximize2,
  Mic,
  MicOff,
  MoreHorizontal,
  Search,
  ShieldCheck,
  UserRound,
  UserRoundMinus,
  Users,
  VideoOff,
  X,
} from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs'
import { Avatar, AvatarFallback } from 'workspace-packages/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'workspace-packages/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'workspace-packages/ui/dialog'
import CodeEditor from '@/components/CodeEditor.vue'
import RoomGuard from './RoomGuard.vue'
import MockWorkspace from './MockWorkspace.vue'
import MockCallBar from './MockCallBar.vue'
import { demoSources, services, useDemoSession } from './session-demo'
import { roomMembersFor } from './room-members'
import { demo, initials } from './demo-store'

const route = useRoute()
const { title, selectedServices } = useDemoSession()
const tab = ref('editor')
const view = ref<'grid' | 'list'>('grid')
const search = ref('')
const onlyHelp = ref(false)
const notice = ref('')
const focusedId = ref<number | null>(null)
const pendingAction = ref<{ id: number; name: string; type: 'remove' | 'ban' } | null>(null)
const confirmationOpen = ref(false)

const sessionId = String(route.query.sessionId ?? 'reactive')
const removedOpen = ref(false)
function admitMember(name: string) {
  if (members.value.some((member) => member.name === name)) return
  const source = demoSources[selectedServices.value[0] ?? 'vue']![0]!
  members.value.push({
    name,
    initials: initials(name),
    status: 'Working',
    camera: false,
    muted: true,
    color: 'bg-primary/10 text-primary',
    id: Math.max(...members.value.map((member) => member.id), 0) + 1,
    service: selectedServices.value[0] ?? 'vue',
    path: source.path,
    language: source.language,
    code: source.code,
    removed: false,
    banned: false,
  })
}
function restoreMember(id: number) {
  const member = members.value.find((item) => item.id === id)
  if (member) {
    member.removed = false
    member.banned = false
    demo.roomBlocks[sessionId] = (demo.roomBlocks[sessionId] ?? []).filter(
      (name) => name !== member.name,
    )
  }
}
const members = ref(roomMembersFor(sessionId, selectedServices.value))
for (const admission of demo.roomAdmissions[sessionId] ?? []) {
  if (admission.decision === 'Admitted') admitMember(admission.name)
}
const presentMembers = computed(() =>
  members.value.filter((member) => !member.removed && !member.banned),
)
const helpCount = computed(
  () => presentMembers.value.filter((member) => member.status === 'Needs help').length,
)
const visibleMembers = computed(() =>
  presentMembers.value.filter(
    (member) =>
      member.name.toLowerCase().includes(search.value.toLowerCase()) &&
      (!onlyHelp.value || member.status === 'Needs help'),
  ),
)
const focused = computed(() => presentMembers.value.find((member) => member.id === focusedId.value))
const focusOpen = computed({
  get: () => !!focused.value,
  set: (open: boolean) => {
    if (!open) focusedId.value = null
  },
})
const videoEnabled = computed(
  () =>
    route.query.video !== 'false' &&
    demo.sessions.find((session) => session.id === route.query.sessionId)?.video !== false,
)
function serviceName(id: string) {
  return services.find((service) => service.id === id)?.name ?? id
}
function muteAll() {
  presentMembers.value.forEach((member) => {
    member.muted = true
  })
  notice.value = 'All student microphones muted in this demo.'
}
function confirmAction(id: number, name: string, type: 'remove' | 'ban') {
  pendingAction.value = { id, name, type }
  confirmationOpen.value = true
}
function applyAction() {
  const action = pendingAction.value
  if (!action) return
  const member = members.value.find((item) => item.id === action.id)
  if (!member) return
  member[action.type === 'ban' ? 'banned' : 'removed'] = true
  if (action.type === 'ban')
    demo.roomBlocks[sessionId] = [...(demo.roomBlocks[sessionId] ?? []), member.name]
  notice.value = `${member.name} ${action.type === 'ban' ? 'banned' : 'removed'} in this demo. Use Removed members to restore access.`
  confirmationOpen.value = false
}
function showMemberList() {
  tab.value = 'members'
  view.value = 'list'
}
function clearFilters() {
  search.value = ''
  onlyHelp.value = false
}
</script>

<template>
  <main
    class="flex h-full min-h-0 flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-background p-3"
  >
    <RoomGuard instructor />
    <header class="flex shrink-0 flex-wrap items-center gap-3 px-1 py-1">
      <Button as-child variant="ghost" size="icon-sm"
        ><RouterLink to="/mockups" aria-label="Back to sessions"><ArrowLeft /></RouterLink
      ></Button>
      <div class="min-w-0 flex-1">
        <p class="text-[11px] text-muted-foreground">Pragma / Session</p>
        <h1 class="truncate text-sm font-semibold">{{ title }}</h1>
      </div>
      <Badge variant="secondary"><ShieldCheck class="size-3" />Instructor · Mockup</Badge>
      <Button as-child variant="ghost" size="sm"
        ><RouterLink :to="{ path: '/mockups/session/user', query: route.query }"
          >Student view</RouterLink
        ></Button
      >
    </header>
    <Tabs v-model="tab" class="min-h-[30rem] flex-1 gap-3">
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 px-1">
        <TabsList aria-label="Session views"
          ><TabsTrigger value="editor"><Code2 class="mr-2 size-3.5" />Editor</TabsTrigger
          ><TabsTrigger value="members"
            ><Users class="mr-2 size-3.5" />Members<span
              class="ml-2 rounded bg-muted px-1.5 text-[10px]"
              >{{ presentMembers.length }}</span
            ></TabsTrigger
          ></TabsList
        >
        <div class="flex items-center gap-3 text-xs text-muted-foreground">
          <span class="flex items-center gap-1.5"
            ><span class="size-1.5 rounded-full bg-emerald-400" />Session live</span
          ><span>{{ route.query.duration || '60' }} min session</span>
        </div>
      </div>
      <TabsContent
        value="editor"
        force-mount
        :class="tab === 'editor' ? 'min-h-0 flex-1' : 'hidden'"
        ><MockWorkspace :services="selectedServices" :visible="tab === 'editor'"
      /></TabsContent>
      <TabsContent
        value="members"
        class="min-h-0 gap-0 overflow-hidden rounded-lg border border-border bg-surface"
      >
        <section class="flex h-full min-h-0 flex-col" aria-label="Student workspaces">
          <div class="flex shrink-0 flex-wrap items-center gap-3 border-b border-border p-4">
            <div class="min-w-0 flex-1">
              <h2 class="text-sm font-semibold">Everyone’s workspace</h2>
              <p class="mt-1 text-xs text-muted-foreground">
                Follow along, spot a raised hand, or open an editor for a closer look.
              </p>
            </div>
            <Button v-if="videoEnabled" variant="outline" size="sm" @click="muteAll"
              ><MicOff /> Mute all</Button
            >
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-2 px-4 py-3">
            <div class="relative min-w-36 max-w-64 flex-1">
              <Search
                class="pointer-events-none absolute left-2.5 top-1/2 z-10 size-3.5 -translate-y-1/2 text-muted-foreground"
              /><Input
                v-model="search"
                aria-label="Find a member"
                placeholder="Find a member…"
                class="h-8 pl-8 text-xs"
              />
            </div>
            <Button
              :variant="onlyHelp ? 'primary' : 'ghost'"
              size="sm"
              :aria-pressed="onlyHelp"
              @click="onlyHelp = !onlyHelp"
              ><Hand />Needs help <span class="opacity-70">{{ helpCount }}</span></Button
            >
            <div
              class="ml-auto flex gap-1 rounded-md border border-border p-0.5"
              aria-label="Member display"
            >
              <Button
                size="icon-sm"
                :variant="view === 'grid' ? 'secondary' : 'ghost'"
                aria-label="Grid view"
                :aria-pressed="view === 'grid'"
                @click="view = 'grid'"
                ><LayoutGrid /></Button
              ><Button
                size="icon-sm"
                :variant="view === 'list' ? 'secondary' : 'ghost'"
                aria-label="List view"
                :aria-pressed="view === 'list'"
                @click="view = 'list'"
                ><List
              /></Button>
            </div>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            <div
              v-if="visibleMembers.length"
              :class="
                view === 'grid'
                  ? 'grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
                  : 'flex flex-col gap-2'
              "
            >
              <Card
                v-for="member in visibleMembers"
                :key="member.id"
                class="gap-0 overflow-hidden p-0 shadow-none"
                :class="[
                  member.status === 'Needs help' ? 'border-amber-400/50' : 'border-border',
                  view === 'list' ? 'flex-row items-center' : '',
                ]"
              >
                <button
                  v-if="view === 'grid'"
                  type="button"
                  class="group relative block h-48 w-full overflow-hidden bg-background/50 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  :aria-label="`Open ${member.name}’s editor`"
                  @click="focusedId = member.id"
                >
                  <div
                    class="flex h-7 items-center gap-1.5 border-b border-border/60 px-3 text-[9px] text-muted-foreground"
                  >
                    <Code2 class="size-2.5" />{{ member.path
                    }}<span class="ml-auto">{{ serviceName(member.service) }}</span>
                  </div>
                  <div class="flex font-mono text-[9px] leading-[17px]">
                    <div
                      class="shrink-0 px-2 py-2 text-right text-muted-foreground/40"
                      aria-hidden="true"
                    >
                      <div v-for="line in 9" :key="line">{{ line }}</div>
                    </div>
                    <pre class="overflow-hidden whitespace-pre p-2 text-sky-200/80">{{
                      member.code
                    }}</pre>
                  </div>
                  <span
                    v-if="member.status === 'Needs help'"
                    class="absolute left-2 top-9 flex items-center gap-1 rounded-md bg-amber-300 px-2 py-1 text-[10px] font-medium text-amber-950"
                    ><Hand class="size-3" /> Hand raised</span
                  >
                  <span
                    class="absolute left-2 bottom-2 flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[10px] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                    ><Maximize2 class="size-3" /> Open editor</span
                  >
                  <span
                    v-if="videoEnabled"
                    class="absolute bottom-2 right-2 flex h-[68px] w-24 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-border bg-background shadow-lg"
                    :aria-label="`${member.name} camera placeholder`"
                  >
                    <span class="absolute inset-0" :class="member.color" />
                    <UserRound v-if="member.camera" class="relative size-7 opacity-70" /><VideoOff
                      v-else
                      class="relative size-5 text-muted-foreground"
                    />
                    <span class="relative text-[8px] text-muted-foreground">{{
                      member.camera ? 'Camera preview' : 'Camera off'
                    }}</span>
                  </span>
                </button>
                <div class="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5">
                  <Avatar class="size-7 shrink-0"
                    ><AvatarFallback :class="member.color">{{
                      member.initials
                    }}</AvatarFallback></Avatar
                  >
                  <button
                    type="button"
                    class="min-w-0 flex-1 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    @click="focusedId = member.id"
                  >
                    <span class="block truncate text-xs font-semibold">{{ member.name }}</span
                    ><span
                      class="block text-[10px]"
                      :class="
                        member.status === 'Needs help' ? 'text-amber-300' : 'text-muted-foreground'
                      "
                      >{{ member.status
                      }}<span v-if="view === 'list'">
                        · {{ serviceName(member.service) }} · {{ member.path }}</span
                      ></span
                    >
                  </button>
                  <component
                    :is="member.muted ? MicOff : Mic"
                    v-if="videoEnabled"
                    class="size-3.5 shrink-0"
                    :class="member.muted ? 'text-muted-foreground' : 'text-emerald-300'"
                    :aria-label="member.muted ? 'Muted' : 'Microphone on'"
                  />
                  <DropdownMenu
                    ><DropdownMenuTrigger as-child
                      ><Button
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="`Actions for ${member.name}`"
                        ><MoreHorizontal /></Button></DropdownMenuTrigger
                    ><DropdownMenuContent align="end"
                      ><DropdownMenuItem @select="focusedId = member.id"
                        ><Maximize2 /> Open editor</DropdownMenuItem
                      ><DropdownMenuItem
                        v-if="videoEnabled && !member.muted"
                        @select="member.muted = true"
                        ><MicOff /> Mute microphone</DropdownMenuItem
                      ><DropdownMenuItem
                        v-if="member.status === 'Needs help'"
                        @select="member.status = 'Working'"
                        ><Hand /> Mark as helped</DropdownMenuItem
                      ><DropdownMenuSeparator /><DropdownMenuItem
                        variant="destructive"
                        @select="confirmAction(member.id, member.name, 'remove')"
                        ><UserRoundMinus /> Remove from session</DropdownMenuItem
                      ><DropdownMenuItem
                        variant="destructive"
                        @select="confirmAction(member.id, member.name, 'ban')"
                        ><Ban /> Ban from session</DropdownMenuItem
                      ></DropdownMenuContent
                    ></DropdownMenu
                  >
                </div>
              </Card>
            </div>
            <div
              v-else
              class="flex min-h-48 flex-col items-center justify-center gap-3 text-center"
            >
              <Users class="size-7 text-muted-foreground" />
              <p class="text-sm">No members to show</p>
              <p class="text-xs text-muted-foreground">
                Try another name or clear the help filter.
              </p>
              <Button variant="outline" size="sm" @click="clearFilters">Clear filters</Button>
            </div>
          </div>
        </section>
      </TabsContent>
    </Tabs>
    <div
      v-if="notice"
      role="status"
      class="flex shrink-0 items-center justify-between gap-3 rounded-md border border-border bg-muted px-3 py-2 text-xs"
    >
      <span>{{ notice }}</span
      ><Button size="icon-xs" variant="ghost" aria-label="Dismiss update" @click="notice = ''"
        ><X
      /></Button>
    </div>
    <Button
      v-if="members.some((member) => member.removed || member.banned)"
      variant="outline"
      size="sm"
      class="self-start"
      @click="removedOpen = true"
      >Removed members</Button
    >
    <MockCallBar
      instructor
      :member-count="presentMembers.length + 1"
      @members="showMemberList"
      @admit="admitMember"
    />
    <Dialog v-model:open="removedOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Removed members</DialogTitle
          ><DialogDescription
            >Allow a learner to return to this preview room.</DialogDescription
          ></DialogHeader
        >
        <div
          v-for="member in members.filter((item) => item.removed || item.banned)"
          :key="member.id"
          class="flex items-center justify-between gap-3"
        >
          <span class="text-sm">{{ member.name }} · {{ member.banned ? 'Banned' : 'Removed' }}</span
          ><Button size="sm" variant="outline" @click="restoreMember(member.id)"
            >Restore access</Button
          >
        </div>
        <p
          v-if="!members.some((member) => member.removed || member.banned)"
          class="text-sm text-muted-foreground"
        >
          No removed members.
        </p></DialogContent
      ></Dialog
    >
    <Dialog v-model:open="focusOpen"
      ><DialogContent class="flex h-[80dvh] flex-col sm:max-w-5xl"
        ><DialogHeader
          ><DialogTitle>{{ focused?.name }}’s workspace</DialogTitle
          ><DialogDescription
            >{{ focused?.path }} · Read-only demo of the student’s editor.</DialogDescription
          ></DialogHeader
        >
        <div class="min-h-0 flex-1 rounded-lg border border-border bg-background py-3">
          <CodeEditor
            v-if="focused"
            :key="focused.id"
            :model-value="focused.code"
            :language="focused.language"
            read-only
          />
        </div>
        <DialogFooter
          ><Button
            v-if="focused?.status === 'Needs help'"
            variant="outline"
            @click="focused.status = 'Working'"
            >Mark as helped</Button
          ><Button variant="secondary" @click="focusOpen = false"
            >Back to members</Button
          ></DialogFooter
        ></DialogContent
      ></Dialog
    >
    <Dialog v-model:open="confirmationOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle
            >{{ pendingAction?.type === 'ban' ? 'Ban' : 'Remove' }}
            {{ pendingAction?.name }}?</DialogTitle
          ><DialogDescription
            >{{
              pendingAction?.type === 'ban'
                ? 'In the real session, this would remove the member and prevent them from rejoining.'
                : 'In the real session, this would disconnect the member from the room.'
            }}
            This demo only changes the local member list.</DialogDescription
          ></DialogHeader
        ><DialogFooter
          ><Button variant="outline" @click="confirmationOpen = false">Cancel</Button
          ><Button variant="destructive" @click="applyAction">{{
            pendingAction?.type === 'ban' ? 'Ban member' : 'Remove member'
          }}</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </main>
</template>
