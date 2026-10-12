<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Copy, Plus, Search, UserRound } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Input } from 'workspace-packages/ui/input'
import { Avatar, AvatarFallback } from 'workspace-packages/ui/avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'workspace-packages/ui/table'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'workspace-packages/ui/dialog'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from 'workspace-packages/ui/sheet'
import MockPage from './MockPage.vue'
import { demo, initials } from './demo-store'
defineOptions({ name: 'MockPeople' })
const search = ref('')
const filter = ref('All')
const inviteOpen = ref(false)
const inviteEmail = ref('')
const inviteRole = ref('Student')
const inviteError = ref('')
const selectedId = ref('')
const selected = computed(() => demo.people.find((person) => person.id === selectedId.value))
const detailOpen = computed({
  get: () => !!selected.value,
  set: (value: boolean) => {
    if (!value) selectedId.value = ''
  },
})
const removeOpen = ref(false)
const action = ref('')
const roleDraft = ref('Student')
const actionOpen = computed({
  get: () => !!action.value,
  set: (value: boolean) => {
    if (!value) action.value = ''
  },
})
function openAction(value: string) {
  roleDraft.value = selected.value?.role ?? 'Student'
  action.value = value
}
function applyAction() {
  if (!selected.value) return
  if (action.value === 'role') selected.value.role = roleDraft.value
  if (action.value === 'cancel') {
    demo.revokedInvitations.push(selected.value.email)
    selected.value.status = 'Cancelled'
  }
  if (action.value === 'resend') {
    demo.revokedInvitations = demo.revokedInvitations.filter(
      (email) => email !== selected.value?.email,
    )
    selected.value.status = 'Invited'
  }
  if (action.value === 'block') selected.value.status = 'Blocked'
  if (action.value === 'restore') selected.value.status = 'Active'
  demo.notice = 'Member updated in this preview. No email was sent.'
  action.value = ''
}
const people = computed(() =>
  demo.people.filter(
    (person) =>
      (filter.value === 'All' || person.status === filter.value) &&
      `${person.name} ${person.email}`.toLowerCase().includes(search.value.toLowerCase()),
  ),
)
function invite() {
  const email = inviteEmail.value.trim().toLowerCase()
  if (demo.people.some((person) => person.email.toLowerCase() === email)) {
    inviteError.value = 'This person is already in the workspace or has an invitation.'
    return
  }
  demo.people.push({
    id: `person-${Date.now()}`,
    name: email.split('@')[0] ?? 'New member',
    email,
    role: inviteRole.value,
    status: 'Invited',
    sessions: 0,
    initials: initials(email.split('@')[0] ?? 'New member'),
  })
  inviteOpen.value = false
  inviteEmail.value = ''
  inviteError.value = ''
  demo.notice = 'Invitation added to the demo list. No email was sent.'
}
async function copyInvitation() {
  const url = new URL('/mockups/invitation', window.location.origin)
  if (selected.value) url.searchParams.set('email', selected.value.email)
  try {
    await navigator.clipboard.writeText(url.href)
    demo.notice = 'Preview invitation link copied.'
  } catch {
    demo.notice = `Copy this preview link: ${url.href}`
  }
}
function remove() {
  demo.people = demo.people.filter((person) => person.id !== selectedId.value)
  selectedId.value = ''
  removeOpen.value = false
  demo.notice = 'Member removed from the demo workspace.'
}
</script>
<template>
  <MockPage
    title="People"
    description="A private space for the people you teach with and learn alongside."
  >
    <template #actions
      ><Button @click="inviteOpen = true"><Plus />Invite someone</Button></template
    >
    <div class="flex flex-wrap gap-3">
      <div class="relative min-w-40 flex-1">
        <Search class="absolute left-3 top-3 z-10 size-4 text-muted-foreground" /><Input
          v-model="search"
          class="pl-9"
          aria-label="Search people"
          placeholder="Search names or email addresses…"
        />
      </div>
      <NativeSelect v-model="filter" aria-label="Filter membership"
        ><NativeSelectOption>All</NativeSelectOption><NativeSelectOption>Active</NativeSelectOption
        ><NativeSelectOption>Invited</NativeSelectOption
        ><NativeSelectOption>Cancelled</NativeSelectOption
        ><NativeSelectOption>Blocked</NativeSelectOption></NativeSelect
      >
    </div>
    <div class="overflow-hidden rounded-lg border border-border bg-surface">
      <Table
        ><TableHeader
          ><TableRow
            ><TableHead class="pl-5">Person</TableHead><TableHead>Role</TableHead
            ><TableHead>Status</TableHead><TableHead>Sessions</TableHead
            ><TableHead><span class="sr-only">Actions</span></TableHead></TableRow
          ></TableHeader
        ><TableBody
          ><TableRow v-for="person in people" :key="person.id"
            ><TableCell class="pl-5"
              ><div class="flex items-center gap-3">
                <Avatar class="size-8"
                  ><AvatarFallback>{{ person.initials }}</AvatarFallback></Avatar
                >
                <div>
                  <button
                    class="text-sm font-medium hover:underline"
                    @click="selectedId = person.id"
                  >
                    {{ person.name }}
                  </button>
                  <p class="text-xs text-muted-foreground">{{ person.email }}</p>
                </div>
              </div></TableCell
            ><TableCell class="text-xs">{{ person.role }}</TableCell
            ><TableCell
              ><Badge :variant="person.status === 'Active' ? 'success' : 'secondary'" size="sm">{{
                person.status
              }}</Badge></TableCell
            ><TableCell class="text-xs">{{ person.sessions }}</TableCell
            ><TableCell class="text-right"
              ><Button variant="ghost" size="sm" @click="selectedId = person.id"
                >View</Button
              ></TableCell
            ></TableRow
          ><TableRow v-if="!people.length"
            ><TableCell :colspan="5" class="py-12 text-center text-muted-foreground"
              >No people match your search.</TableCell
            ></TableRow
          ></TableBody
        ></Table
      >
    </div>
    <Dialog v-model:open="inviteOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Invite to Pragma</DialogTitle
          ><DialogDescription
            >Only invited people can join this workspace.</DialogDescription
          ></DialogHeader
        >
        <form class="space-y-5" @submit.prevent="invite">
          <Field orientation="vertical"
            ><FieldLabel for="invite-email">Email address</FieldLabel
            ><Input
              id="invite-email"
              v-model="inviteEmail"
              type="email"
              required
              placeholder="name@example.com" /></Field
          ><Field orientation="vertical"
            ><FieldLabel for="invite-role">Role</FieldLabel
            ><NativeSelect id="invite-role" v-model="inviteRole"
              ><NativeSelectOption>Student</NativeSelectOption
              ><NativeSelectOption>Instructor</NativeSelectOption></NativeSelect
            ></Field
          >
          <p v-if="inviteError" role="alert" class="text-xs text-destructive">{{ inviteError }}</p>
          <p class="text-xs text-muted-foreground">
            Preview only. No invitation email will be sent.
          </p>
          <Button type="submit" class="w-full">Create invitation</Button>
        </form></DialogContent
      ></Dialog
    >
    <Sheet v-model:open="detailOpen"
      ><SheetContent class="gap-6 overflow-y-auto bg-surface p-6"
        ><SheetHeader
          ><SheetTitle>{{ selected?.name }}</SheetTitle
          ><SheetDescription>{{ selected?.email }}</SheetDescription></SheetHeader
        ><UserRound class="size-10 text-primary" />
        <p class="text-sm">{{ selected?.role }} · {{ selected?.status }}</p>
        <p class="text-sm text-muted-foreground">
          {{ selected?.sessions }} sessions attended in this workspace.
        </p>
        <Button v-if="selected?.status === 'Invited'" variant="outline" @click="copyInvitation"
          ><Copy />Copy invitation link</Button
        ><Button v-else as-child variant="outline"
          ><RouterLink
            :to="{
              path: '/mockups/session/review',
              query: { sessionId: 'arrays', person: selected?.id },
            }"
            >View recent work</RouterLink
          ></Button
        >
        <div v-if="selected && selected.id !== 'alex'" class="flex flex-col gap-2">
          <Button variant="outline" @click="openAction('role')">Change role</Button
          ><Button
            v-if="['Invited', 'Cancelled'].includes(selected.status)"
            variant="outline"
            @click="openAction('resend')"
            >{{
              selected.status === 'Cancelled' ? 'Create new invitation' : 'Resend invitation'
            }}</Button
          ><Button
            v-if="selected.status === 'Invited'"
            variant="outline"
            @click="openAction('cancel')"
            >Cancel invitation</Button
          ><Button
            v-if="selected.status === 'Active'"
            variant="outline"
            @click="openAction('block')"
            >Block access</Button
          ><Button
            v-if="selected.status === 'Blocked'"
            variant="outline"
            @click="openAction('restore')"
            >Restore access</Button
          >
        </div>
        <Button
          v-if="selected?.id !== 'alex'"
          variant="ghost"
          class="text-destructive"
          @click="removeOpen = true"
          >Remove from workspace</Button
        ></SheetContent
      ></Sheet
    >
    <Dialog v-model:open="removeOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Remove {{ selected?.name }}?</DialogTitle
          ><DialogDescription
            >This removes the person from the demo workspace list. Reloading restores the sample
            data.</DialogDescription
          ></DialogHeader
        ><DialogFooter
          ><Button variant="outline" @click="removeOpen = false">Cancel</Button
          ><Button variant="destructive" @click="remove">Remove member</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
    <Dialog v-model:open="actionOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>{{
            action === 'role'
              ? 'Change role'
              : action === 'cancel'
                ? 'Cancel invitation?'
                : action === 'resend'
                  ? 'Create a fresh invitation?'
                  : action === 'block'
                    ? 'Block workspace access?'
                    : 'Restore access?'
          }}</DialogTitle
          ><DialogDescription
            >{{ selected?.name }} ·
            {{
              action === 'role'
                ? 'Instructors can manage all sessions, people, and workspace settings.'
                : 'This changes only the local preview. You can manage access again from this person’s profile.'
            }}</DialogDescription
          ></DialogHeader
        ><NativeSelect v-if="action === 'role'" v-model="roleDraft" aria-label="New role"
          ><NativeSelectOption>Student</NativeSelectOption
          ><NativeSelectOption>Instructor</NativeSelectOption></NativeSelect
        ><DialogFooter
          ><Button variant="outline" @click="actionOpen = false">Cancel</Button
          ><Button @click="applyAction">Confirm</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </MockPage>
</template>
