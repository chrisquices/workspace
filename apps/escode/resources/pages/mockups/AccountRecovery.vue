<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, CheckCircle2, Mail } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
const stage = ref<'request' | 'sent' | 'reset' | 'done'>('request')
const email = ref('')
const password = ref('')
const confirmation = ref('')
const error = ref('')
const resent = ref(false)
function reset() {
  if (password.value !== confirmation.value) {
    error.value = 'The passwords do not match.'
    return
  }
  password.value = ''
  confirmation.value = ''
  error.value = ''
  stage.value = 'done'
}
</script>
<template>
  <main class="flex h-full items-center justify-center overflow-y-auto p-6">
    <Card class="w-full max-w-md gap-6 p-7"
      ><component :is="stage === 'done' ? CheckCircle2 : Mail" class="size-7 text-primary" />
      <div class="space-y-2">
        <h1 class="text-2xl font-semibold">
          {{
            stage === 'request'
              ? 'Let’s get you back in.'
              : stage === 'sent'
                ? 'Check your inbox'
                : stage === 'reset'
                  ? 'Choose a new password'
                  : 'You’re ready to sign in'
          }}
        </h1>
        <p class="text-sm leading-relaxed text-muted-foreground">
          {{
            stage === 'request'
              ? 'Enter the email associated with your workspace.'
              : stage === 'sent'
                ? 'This is the recovery confirmation preview. No email has been sent.'
                : stage === 'reset'
                  ? 'Use at least eight characters.'
                  : 'Password reset complete in this preview. Your actual account is unchanged.'
          }}
        </p>
      </div>
      <form v-if="stage === 'request'" class="space-y-5" @submit.prevent="stage = 'sent'">
        <Field orientation="vertical"
          ><FieldLabel for="recovery-email">Email address</FieldLabel
          ><Input
            id="recovery-email"
            v-model="email"
            type="email"
            required
            autocomplete="email" /></Field
        ><Button type="submit" class="w-full">Send reset link</Button>
      </form>
      <Button v-if="stage === 'sent'" variant="outline" @click="stage = 'reset'"
        >Preview the reset link</Button
      >
      <div v-if="stage === 'sent'" class="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" :disabled="resent" @click="resent = true">{{
          resent ? 'Resend preview complete' : 'Resend link'
        }}</Button
        ><Button variant="ghost" size="sm" @click="stage = 'request'">Use another email</Button
        ><Button as-child variant="ghost" size="sm"
          ><RouterLink to="/mockups/access/reset-expired">Preview expired link</RouterLink></Button
        >
      </div>
      <form v-if="stage === 'reset'" class="space-y-5" @submit.prevent="reset">
        <Field orientation="vertical"
          ><FieldLabel for="new-password">New password</FieldLabel
          ><Input
            id="new-password"
            v-model="password"
            type="password"
            autocomplete="new-password"
            minlength="8"
            required /></Field
        ><Field orientation="vertical"
          ><FieldLabel for="confirm-password">Confirm password</FieldLabel
          ><Input
            id="confirm-password"
            v-model="confirmation"
            type="password"
            autocomplete="new-password"
            minlength="8"
            required
        /></Field>
        <p v-if="error" role="alert" class="text-xs text-destructive">{{ error }}</p>
        <Button type="submit" class="w-full">Reset password</Button>
      </form>
      <Button as-child variant="ghost"
        ><RouterLink to="/mockups/login"><ArrowLeft />Back to sign in</RouterLink></Button
      ></Card
    >
  </main>
</template>
