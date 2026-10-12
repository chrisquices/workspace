<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { authClient } from '@/lib/auth'
import { Button } from 'workspace-packages/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from 'workspace-packages/ui/card'
import { Spinner } from 'workspace-packages/ui/spinner'

defineOptions({ name: 'HomePage' })
const router = useRouter()
const session = authClient.useSession()
const dashboard = computed(() => {
  const user = session.value.data?.user
  return user && 'role' in user && user.role === 'user' ? '/mockups/learn' : '/mockups'
})
const pending = ref(false)
const error = ref('')

async function signOut() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    const result = await authClient.signOut()
    if (result.error) {
      error.value = 'Could not sign out. Please try again.'
      return
    }
    await router.replace({ name: 'login' })
  } catch {
    error.value = 'Could not connect. Please try again.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="flex h-full flex-col overflow-y-auto px-4 py-8">
    <Card class="m-auto w-full max-w-md gap-6 py-6">
      <CardHeader class="gap-2 pr-6">
        <h1 class="text-xl font-semibold tracking-tight">Pragma</h1>
        <CardDescription v-if="session.data"
          >Welcome, {{ session.data.user.name }}.</CardDescription
        >
      </CardHeader>
      <CardContent>
        <div
          v-if="session.isPending"
          role="status"
          class="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner class="size-4" aria-hidden="true" /> Loading your account…
        </div>
        <template v-else-if="session.data">
          <p class="break-words text-sm text-muted-foreground">
            Signed in as {{ session.data.user.email }}
          </p>
          <p class="text-sm text-muted-foreground">
            Explore the full UI from the dashboard, or use the sidebars for sessions, lessons,
            people, and settings.
          </p>
          <div class="flex flex-wrap gap-2">
            <Button as-child><RouterLink :to="dashboard">Open dashboard</RouterLink></Button>
            <Button as-child variant="outline"
              ><RouterLink :to="{ name: 'editor' }">Open editor</RouterLink></Button
            >
            <Button
              type="button"
              variant="outline"
              :loading="pending"
              :disabled="pending"
              @click="signOut"
              >Sign out</Button
            >
          </div>
          <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
        </template>
        <template v-else>
          <p class="text-sm text-muted-foreground">
            {{
              session.error
                ? 'Could not load your session. Please sign in again.'
                : 'Sign in to continue.'
            }}
          </p>
          <Button as-child><RouterLink :to="{ name: 'login' }">Sign in</RouterLink></Button>
        </template>
      </CardContent>
    </Card>
  </main>
</template>
