<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowRight, LockKeyhole } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { demo } from './demo-store'
const router = useRouter()
const email = ref('admin@gmail.com')
const password = ref('')
const error = ref('')
const visible = ref(false)
const challenge = ref(false)
const code = ref('')
function verify() {
  if (code.value !== '123456' && code.value !== 'PRAGMA-DEMO-1001') {
    error.value = 'That code did not match. Try 123456 or the sample recovery code.'
    return
  }
  enter()
}
function enter() {
  password.value = ''
  void router.push(demo.role === 'instructor' ? '/mockups' : '/mockups/learn')
}
function submit() {
  const person = demo.people.find(
    (item) => item.email.toLowerCase() === email.value.trim().toLowerCase(),
  )
  if (!person || person.status !== 'Active') {
    error.value =
      person?.status === 'Blocked'
        ? 'Access to this workspace is paused. Contact your instructor.'
        : 'Use an active invited account to sign in to this preview.'
    return
  }
  if (password.value !== 'password') {
    error.value = 'Email or password is incorrect. The sample password is password.'
    return
  }
  error.value = ''
  demo.role = person.role === 'Instructor' ? 'instructor' : 'user'
  if (demo.security.mfa) challenge.value = true
  else enter()
}
</script>
<template>
  <main class="grid h-full overflow-y-auto lg:grid-cols-2">
    <section
      class="hidden flex-col justify-between border-r border-border bg-primary/5 p-12 lg:flex"
    >
      <p class="text-xs font-medium uppercase tracking-widest text-primary">
        A space for learning by doing
      </p>
      <div class="max-w-md space-y-6">
        <h1 class="text-5xl font-semibold leading-tight tracking-tight">
          Small steps.<br />Shared discoveries.
        </h1>
        <p class="text-base leading-7 text-muted-foreground">
          Code together. Ask the question. Try another approach. Your next idea starts here.
        </p>
        <div
          class="rounded-xl border border-primary/20 bg-background/60 p-6 font-mono text-sm leading-7 text-muted-foreground"
        >
          <p class="text-primary">const learning = {</p>
          <p class="pl-5">curiosity: true,</p>
          <p class="pl-5">roomToExperiment: true,</p>
          <p class="pl-5">betterTogether: true</p>
          <p class="text-primary">}</p>
        </div>
      </div>
      <span class="text-xs text-muted-foreground">Pragma · Your private teaching workspace</span>
    </section>
    <section class="flex items-center justify-center p-6 sm:p-10">
      <Card class="w-full max-w-sm gap-6 p-7"
        ><LockKeyhole class="size-6 text-primary" />
        <div class="space-y-2">
          <h2 class="text-2xl font-semibold">Welcome back.</h2>
          <p class="text-sm text-muted-foreground">Sign in to your private workspace.</p>
        </div>
        <form v-if="!challenge" class="space-y-5" @submit.prevent="submit">
          <Field orientation="vertical"
            ><FieldLabel for="demo-email">Email</FieldLabel
            ><Input
              id="demo-email"
              v-model="email"
              type="email"
              autocomplete="username"
              required /></Field
          ><Field orientation="vertical"
            ><FieldLabel for="demo-password">Password</FieldLabel
            ><Input
              id="demo-password"
              v-model="password"
              :type="visible ? 'text' : 'password'"
              autocomplete="current-password"
              required
            /><Button
              type="button"
              variant="ghost"
              size="xs"
              :aria-pressed="visible"
              @click="visible = !visible"
              >{{ visible ? 'Hide password' : 'Show password' }}</Button
            ></Field
          ><RouterLink
            to="/mockups/recovery"
            class="block text-right text-xs underline underline-offset-4"
            >Forgot your password?</RouterLink
          >
          <p v-if="error" role="alert" class="text-xs text-destructive">{{ error }}</p>
          <Button type="submit" class="w-full">Sign in<ArrowRight /></Button>
        </form>
        <form v-else class="space-y-4" @submit.prevent="verify">
          <h3 class="text-lg font-semibold">Check your authenticator</h3>
          <label for="login-code" class="text-sm">Verification or recovery code</label
          ><Input id="login-code" v-model="code" autocomplete="one-time-code" required />
          <p class="text-xs text-muted-foreground">
            Use 123456 or PRAGMA-DEMO-1001 in this preview.
          </p>
          <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
          <Button type="submit" class="w-full">Verify & sign in</Button
          ><Button type="button" variant="ghost" @click="challenge = false"
            >Back to password</Button
          >
        </form>
        <p class="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
          UI preview: use admin@gmail.com or user@gmail.com with password <strong>password</strong>.
          This form does not authenticate or send credentials.
        </p></Card
      >
    </section>
  </main>
</template>
