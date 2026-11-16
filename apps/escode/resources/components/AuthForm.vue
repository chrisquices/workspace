<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '@/lib/auth'
import { destinationAfterLogin } from '@/lib/auth-navigation'
import { Button } from 'workspace-packages/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from 'workspace-packages/ui/card'
import { Field, FieldGroup, FieldLabel } from 'workspace-packages/ui/field'
import { Input } from 'workspace-packages/ui/input'

const router = useRouter()
const route = useRoute()
const email = ref('')
const password = ref('')
const pending = ref(false)
const error = ref('')
let active = true
onBeforeUnmount(() => {
  active = false
})

async function submit() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    const credentials = { email: email.value.trim(), password: password.value }
    const result = await authClient.signIn.email(credentials)
    if (!active) return
    if (result.error) {
      error.value =
        result.error.status === 429
          ? 'Too many attempts. Please wait a minute and try again.'
          : result.error.status >= 500
            ? 'Sign-in is temporarily unavailable. Please try again.'
            : 'Email or password is incorrect.'
      return
    }
    password.value = ''
    await router.replace(destinationAfterLogin(route.query.redirect))
  } catch {
    if (active) error.value = 'Could not connect. Please try again.'
  } finally {
    if (active) pending.value = false
  }
}
</script>

<template>
  <main class="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-8 sm:px-6">
    <div class="m-auto w-full max-w-sm py-4">
      <p class="mb-6 text-center text-sm font-semibold tracking-tight">Escode</p>
      <Card class="gap-6 py-6">
        <CardHeader class="gap-2 pr-6">
          <h1 id="login-heading" class="text-xl font-semibold tracking-tight">Welcome back</h1>
          <CardDescription>Sign in to your Escode account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            aria-labelledby="login-heading"
            class="flex flex-col gap-6"
            :aria-busy="pending"
            @submit.prevent="submit"
          >
            <FieldGroup class="gap-5">
              <Field orientation="vertical">
                <FieldLabel for="login-email">Email</FieldLabel>
                <Input
                  id="login-email"
                  v-model="email"
                  :disabled="pending"
                  name="email"
                  type="email"
                  autocomplete="username"
                  autocapitalize="none"
                  :spellcheck="false"
                  placeholder="you@example.com"
                  required
                />
              </Field>
              <Field orientation="vertical">
                <FieldLabel for="login-password">Password</FieldLabel>
                <Input
                  id="login-password"
                  v-model="password"
                  :disabled="pending"
                  maxlength="128"
                  name="password"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </Field>
            </FieldGroup>
            <div class="flex flex-col gap-3">
              <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
              <Button type="submit" class="w-full" :loading="pending" :disabled="pending">
                Sign in
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  </main>
</template>
