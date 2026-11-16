<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, LockKeyhole, RefreshCw } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Skeleton } from 'workspace-packages/ui/skeleton'
const route = useRoute()
const recovered = ref(false)
const states: Record<
  string,
  { title: string; description: string; action: string; to: string; retry?: boolean }
> = {
  expired: {
    title: 'This invitation has expired.',
    description: 'Ask your instructor for a fresh invitation. Existing members can still sign in.',
    action: 'Back to sign in',
    to: '/mockups/login',
  },
  revoked: {
    title: 'This invitation is no longer available.',
    description:
      'Your instructor cancelled this invitation. Contact them if you still need access.',
    action: 'Back to sign in',
    to: '/mockups/login',
  },
  'reset-expired': {
    title: 'This reset link has expired.',
    description: 'Request a new password reset link to continue.',
    action: 'Request another link',
    to: '/mockups/recovery',
  },
  denied: {
    title: 'This room is private.',
    description:
      'Sign in with the address your instructor invited, or ask them to add you to the room.',
    action: 'Use another account',
    to: '/mockups/login',
  },
  removed: {
    title: 'You were removed from the room.',
    description: 'Your instructor ended your participation. Your work remains in this preview.',
    action: 'Back to my learning',
    to: '/mockups/learn',
  },
  blocked: {
    title: 'Workspace access is paused.',
    description:
      'Contact your instructor to restore your access. Signing in again will not remove this restriction.',
    action: 'Back to sign in',
    to: '/mockups/login',
  },
  locked: {
    title: 'The room is locked.',
    description:
      'The instructor is not accepting new participants right now. You can try again when they reopen the room.',
    action: 'Return to lobby',
    to: '/mockups/session/lobby?sessionId=reactive',
  },
  ended: {
    title: 'The session has ended.',
    description:
      'Your instructor has closed the live room. Open the recap to review your work and feedback.',
    action: 'View session recap',
    to: '/mockups/session/review?sessionId=reactive',
  },
  'session-expired': {
    title: 'Please sign in again.',
    description:
      'Your sign-in session has expired. Your in-memory editor work is preserved while you stay in this preview.',
    action: 'Sign in',
    to: '/mockups/login',
  },
  offline: {
    title: 'You’re offline.',
    description:
      'Your edits are still here. Check your connection before leaving or reloading this page.',
    action: 'Preview reconnection',
    to: '/mockups/session/user?sessionId=reactive',
    retry: true,
  },
  reconnecting: {
    title: 'Reconnecting to the room…',
    description:
      'Your workspace is preserved. Audio and video will resume when the connection returns.',
    action: 'Preview recovered connection',
    to: '/mockups/session/user?sessionId=reactive',
    retry: true,
  },
  unavailable: {
    title: 'We couldn’t load the workspace.',
    description:
      'Something went wrong while loading. Try again, or return to the workspace overview.',
    action: 'Try again',
    to: '/mockups',
    retry: true,
  },
  loading: {
    title: 'Getting your workspace ready…',
    description: 'Loading the session, files, and people.',
    action: 'Finish loading preview',
    to: '/mockups',
    retry: true,
  },
  'not-found': {
    title: 'This page took a wrong turn.',
    description: 'The link may have changed, or the page is no longer available.',
    action: 'Return to workspace',
    to: '/mockups',
  },
}
const state = computed(() => states[String(route.params.state)] ?? states['not-found']!)
</script>
<template>
  <main class="flex h-full items-center justify-center overflow-y-auto p-6">
    <Card class="w-full max-w-md gap-5 p-8 text-center"
      ><LockKeyhole class="mx-auto size-8 text-muted-foreground" />
      <h1 class="text-2xl font-semibold">{{ recovered ? 'Connection restored.' : state.title }}</h1>
      <p class="text-sm leading-relaxed text-muted-foreground">
        {{ recovered ? 'Your preview is ready. Continue where you left off.' : state.description }}
      </p>
      <div
        v-if="route.params.state === 'loading' && !recovered"
        class="space-y-3"
        aria-label="Loading workspace"
      >
        <Skeleton class="h-8 w-full" /><Skeleton class="h-32 w-full" /><Skeleton
          class="h-5 w-2/3"
        />
      </div>
      <Button v-if="state.retry && !recovered" @click="recovered = true"
        ><RefreshCw />{{ state.action }}</Button
      ><Button v-else as-child
        ><RouterLink :to="state.to">{{ recovered ? 'Continue' : state.action }}</RouterLink></Button
      ><Button as-child variant="ghost"
        ><RouterLink to="/mockups/flows"><ArrowLeft />All preview states</RouterLink></Button
      ></Card
    >
  </main>
</template>
