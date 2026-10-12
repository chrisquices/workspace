<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUpRight, Search } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Badge } from 'workspace-packages/ui/badge'
import MockPage from './MockPage.vue'
const search = ref('')
const groups = [
  {
    title: 'Account & workspace',
    links: [
      [
        'Private sign-in',
        '/mockups/login',
        'Use admin@gmail.com or user@gmail.com / password. Try an incorrect password too.',
      ],
      [
        'Invited account setup',
        '/mockups/invitation',
        'Name, password confirmation, existing-account sign-in.',
      ],
      [
        'Password recovery',
        '/mockups/recovery',
        'Request, confirmation, resend, reset, mismatch, and success.',
      ],
      [
        'Profile & security',
        '/mockups/settings',
        'Unsaved edits, password change, device revocation, two-step setup and recovery codes.',
      ],
      [
        'Editor preferences',
        '/mockups/settings/editor',
        'Font size, indentation, wrapping and minimap with live preview.',
      ],
      [
        'Workspace administration',
        '/mockups/workspace',
        'Name, session defaults, role permissions and reset confirmation.',
      ],
      [
        'People & invitations',
        '/mockups/people',
        'Invite, duplicate email, role changes, resend, cancel, block, restore and remove.',
      ],
      [
        'Notifications',
        '/mockups/notifications',
        'Read and unread filters, mark all read, empty inbox.',
      ],
    ],
  },
  {
    title: 'Before & after a session',
    links: [
      ['Instructor overview', '/mockups', 'Upcoming, live sessions and creation entry points.'],
      ['Student home', '/mockups/learn', 'Join sessions, resources and feedback.'],
      [
        'Session list',
        '/mockups/sessions',
        'Status filters, search, no results, archive and restore.',
      ],
      [
        'Session setup',
        '/mockups/session/create',
        'Services, schedule, attendees, admission, chat, draft and leave warning.',
      ],
      [
        'Session management',
        '/mockups/sessions/reactive',
        'Edit, open, duplicate, archive, restore and delete confirmation.',
      ],
      [
        'Join by code',
        '/mockups/join',
        'Valid code PRAGMA-101, unknown code and unavailable session.',
      ],
      [
        'Pre-call & waiting room',
        '/mockups/session/lobby?sessionId=reactive',
        'Device choices, permission help, admission and cancel request.',
      ],
      [
        'Early arrival',
        '/mockups/session/lobby?sessionId=functions',
        'Wait for the instructor to start the room.',
      ],
      [
        'Lesson library',
        '/mockups/library',
        'Search, filters, read, duplicate, delete and use a lesson.',
      ],
      [
        'Lesson editor',
        '/mockups/library/new',
        'Instructions, preview, validation and unsaved changes.',
      ],
      [
        'Work & feedback',
        '/mockups/session/review?sessionId=arrays',
        'Submitted snapshots, files, per-student feedback, private reflections and no-submission state.',
      ],
    ],
  },
  {
    title: 'Inside the live room',
    links: [
      [
        'Instructor room',
        '/mockups/session/admin?sessionId=reactive',
        'Editor / Members, grid / list, help filter, focus student, mute, ban and restore.',
      ],
      [
        'Student room',
        '/mockups/session/user?sessionId=reactive',
        'Files, run / stop, terminal input, export and submit snapshot.',
      ],
      [
        'Call & collaboration controls',
        '/mockups/session/admin?sessionId=reactive',
        'Mic, camera, share-source picker, device dialog, captions, leave / rejoin, chat moderation, invite link and end confirmation.',
      ],
      [
        'Room admission & permissions',
        '/mockups/session/admin?sessionId=reactive',
        'Open Room controls to admit, decline, lock the room, pause chat or change admission.',
      ],
    ],
  },
  {
    title: 'Recovery & exceptional states',
    links: [
      [
        'Expired invitation',
        '/mockups/access/expired',
        'Request a fresh invitation from the instructor.',
      ],
      ['Revoked invitation', '/mockups/access/revoked', 'An invitation that was cancelled.'],
      [
        'Expired reset link',
        '/mockups/access/reset-expired',
        'Return to recovery and request a fresh link.',
      ],
      ['Access denied', '/mockups/access/denied', 'Wrong account or private room.'],
      ['Blocked account', '/mockups/access/blocked', 'Access restoration is needed.'],
      [
        'Removed from room',
        '/mockups/access/removed',
        'Return to learning without losing local work.',
      ],
      ['Locked room', '/mockups/access/locked', 'Return to lobby.'],
      ['Session ended', '/mockups/access/ended', 'Continue to recap.'],
      ['Sign-in expired', '/mockups/access/session-expired', 'Reauthenticate to continue.'],
      ['Offline', '/mockups/access/offline', 'Preserve work and reconnect.'],
      ['Reconnecting', '/mockups/access/reconnecting', 'Recover and return to editor.'],
      ['Service unavailable', '/mockups/access/unavailable', 'Retry and recover.'],
      ['Loading', '/mockups/access/loading', 'Skeleton and completed state.'],
      ['Missing page', '/mockups/access/not-found', 'Navigate back to a known screen.'],
    ],
  },
]
const visible = computed(() =>
  groups
    .map((group) => ({
      ...group,
      links: group.links.filter((link) =>
        link.join(' ').toLowerCase().includes(search.value.toLowerCase()),
      ),
    }))
    .filter((group) => group.links.length),
)
</script>
<template>
  <MockPage
    title="Every flow, in one place."
    description="Explore pages, dialogs, and recovery states without needing a real call or account."
    eyebrow="UI preview / Flow guide"
    ><template #actions><Badge variant="secondary">Local demo · resets on reload</Badge></template>
    <div class="relative">
      <Search class="absolute left-3 top-3 z-10 size-4 text-muted-foreground" /><Input
        v-model="search"
        class="pl-9"
        aria-label="Search UI flows"
        placeholder="Find a screen, dialog, or state…"
      />
    </div>
    <p class="text-sm leading-7 text-muted-foreground">
      To follow a complete journey: create a session, open its student room, edit and submit work,
      switch to instructor, then share feedback from the recap. Enable two-step verification in
      Settings to preview the login challenge.
    </p>
    <section v-for="group in visible" :key="group.title" class="space-y-4">
      <h2 class="text-lg font-semibold">{{ group.title }}</h2>
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Card v-for="link in group.links" :key="link[0]" class="gap-3 p-4"
          ><Button
            as-child
            variant="ghost"
            class="h-auto justify-between whitespace-normal px-0 text-left"
            ><RouterLink :to="link[1]!">{{ link[0] }}<ArrowUpRight class="shrink-0" /></RouterLink
          ></Button>
          <p class="text-xs leading-6 text-muted-foreground">{{ link[2] }}</p></Card
        >
      </div>
    </section>
    <div v-if="!visible.length" class="py-12 text-center">
      <p class="text-sm text-muted-foreground">No flows match “{{ search }}”.</p>
      <Button variant="ghost" @click="search = ''">Clear search</Button>
    </div></MockPage
  >
</template>
