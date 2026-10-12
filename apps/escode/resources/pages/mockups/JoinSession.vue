<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowRight, KeyRound, LockKeyhole } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import MockPage from './MockPage.vue'
import { demo, sessionQuery } from './demo-store'
const route = useRoute()
const router = useRouter()
const code = ref(typeof route.query.sessionId === 'string' ? route.query.sessionId : '')
const error = ref('')
function join() {
  const value = code.value.trim().toLowerCase()
  const id = value === 'pragma-101' ? 'reactive' : value
  const session = demo.sessions.find((item) => item.id === id)
  if (!session) {
    error.value = 'That code does not match a session. Check the code and try again.'
    return
  }
  if (['Archived', 'Completed', 'Draft'].includes(session.status)) {
    error.value = 'This session is not open for joining. Ask your instructor for the current link.'
    return
  }
  demo.role = 'user'
  void router.push({ path: '/mockups/session/lobby', query: sessionQuery(session) })
}
</script>
<template>
  <MockPage
    title="A good place to start."
    description="Your instructor shared a session code. Enter it below to find your room."
  >
    <Card class="mx-auto w-full max-w-lg gap-6 p-7"
      ><span class="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary"
        ><KeyRound class="size-6"
      /></span>
      <h2 class="text-xl font-semibold">Join a session</h2>
      <form class="space-y-5" @submit.prevent="join">
        <Field orientation="vertical"
          ><FieldLabel for="join-code">Session code</FieldLabel
          ><Input
            id="join-code"
            v-model="code"
            placeholder="PRAGMA-101"
            autocomplete="off"
            required
            class="font-mono"
            :aria-invalid="!!error"
            aria-describedby="join-hint"
          />
          <p id="join-hint" class="text-xs text-muted-foreground">
            Try PRAGMA-101 to explore the sample session.
          </p></Field
        >
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
        <Button type="submit" class="w-full">Find my room<ArrowRight /></Button>
      </form>
      <p class="flex items-center gap-2 text-xs text-muted-foreground">
        <LockKeyhole class="size-3.5" />Your workspace is private to this session.
      </p>
      <RouterLink to="/mockups/learn" class="text-center text-xs underline underline-offset-4"
        >Back to my learning</RouterLink
      ></Card
    >
  </MockPage>
</template>
