<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowRight, LockKeyhole } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Badge } from 'workspace-packages/ui/badge'
import { Input } from 'workspace-packages/ui/input'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { demo, initials } from './demo-store'
const route = useRoute()
const router = useRouter()
const name = ref('Sam Rivera')
const password = ref('')
const confirmation = ref('')
const error = ref('')
const email = typeof route.query.email === 'string' ? route.query.email : 'user@gmail.com'
const revoked = computed(
  () =>
    demo.revokedInvitations.includes(email) ||
    !demo.people.some(
      (person) => person.email === email && ['Invited', 'Active'].includes(person.status),
    ),
)
function accept() {
  if (revoked.value) {
    void router.push('/mockups/access/revoked')
    return
  }
  if (password.value !== confirmation.value) {
    error.value = 'The passwords do not match.'
    return
  }
  const person = demo.people.find((item) => item.email === email)
  demo.role = person?.role === 'Instructor' ? 'instructor' : 'user'
  const profile = demo.role === 'instructor' ? demo.profile : demo.studentProfile
  profile.name = name.value.trim()
  profile.email = email
  if (person) {
    person.name = profile.name
    person.initials = initials(profile.name)
    person.status = 'Active'
  }
  password.value = ''
  demo.notice = 'Welcome to the workspace preview. No account was created.'
  void router.push(demo.role === 'instructor' ? '/mockups' : '/mockups/learn')
}
</script>
<template>
  <main class="flex h-full items-center justify-center overflow-y-auto p-6">
    <Card class="w-full max-w-md gap-6 p-7"
      ><Badge variant="secondary" class="self-start"
        ><LockKeyhole class="size-3" />Private invitation</Badge
      >
      <div class="space-y-3">
        <h1 class="text-2xl font-semibold">You’ve been invited.</h1>
        <p class="text-sm leading-relaxed text-muted-foreground">
          {{ demo.profile.name }} invited
          <span class="font-medium text-foreground">{{ email }}</span> to learn together in
          {{ demo.workspace.name }}.
        </p>
      </div>
      <p v-if="revoked" role="alert" class="text-sm text-destructive">
        This invitation was cancelled. Ask your instructor for a new invitation.
      </p>
      <form v-else class="space-y-5" @submit.prevent="accept">
        <Field orientation="vertical"
          ><FieldLabel for="invite-name">Your name</FieldLabel
          ><Input id="invite-name" v-model="name" autocomplete="name" required /></Field
        ><Field orientation="vertical"
          ><FieldLabel for="invite-password">Choose a password</FieldLabel
          ><Input
            id="invite-password"
            v-model="password"
            type="password"
            minlength="8"
            autocomplete="new-password"
            required /></Field
        ><Field orientation="vertical"
          ><FieldLabel for="invite-confirm">Confirm password</FieldLabel
          ><Input
            id="invite-confirm"
            v-model="confirmation"
            type="password"
            autocomplete="new-password"
            minlength="8"
            required
        /></Field>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
        <Button type="submit" class="w-full">Accept invitation<ArrowRight /></Button>
      </form>
      <p class="text-xs text-muted-foreground">
        This previews an invited account setup. Public registration remains unavailable.
      </p>
      <RouterLink to="/mockups/login" class="text-xs underline"
        >Already have an account? Sign in</RouterLink
      >
      <RouterLink to="/mockups/access/expired" class="text-xs underline underline-offset-4"
        >Preview an expired invitation</RouterLink
      ></Card
    >
  </main>
</template>
