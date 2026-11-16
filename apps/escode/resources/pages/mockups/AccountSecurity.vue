<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
import { demo } from './demo-store'
const router = useRouter()
const action = ref('')
const open = computed({
  get: () => !!action.value,
  set: (value: boolean) => {
    if (!value) action.value = ''
  },
})
const code = ref('')
const error = ref('')
const verified = ref(false)
const codes = ['PRAGMA-DEMO-1001', 'PRAGMA-DEMO-1002', 'PRAGMA-DEMO-1003']
function begin(value: string) {
  action.value = value
  code.value = ''
  error.value = ''
  verified.value = false
}
function confirm() {
  if (action.value === 'enable') {
    if (code.value !== '123456') {
      error.value = 'Use the sample code 123456.'
      return
    }
    demo.security.mfa = true
    verified.value = true
    return
  }
  if (action.value === 'disable') demo.security.mfa = false
  if (action.value === 'leave') {
    demo.notice = 'You left the workspace preview. No real membership was changed.'
    void router.push('/mockups/login')
  }
  open.value = false
}
function downloadCodes() {
  const url = URL.createObjectURL(
    new Blob(['Demo recovery codes — not valid for real authentication\n' + codes.join('\n')], {
      type: 'text/plain',
    }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'pragma-demo-recovery-codes.txt'
  link.click()
  URL.revokeObjectURL(url)
}
</script>
<template>
  <Card class="p-6"
    ><h2 class="text-base font-semibold">Two-step verification</h2>
    <p class="text-sm text-muted-foreground">
      {{
        demo.security.mfa
          ? 'Enabled in this preview. The mock login will ask for a sample code.'
          : 'Add a second check when signing in.'
      }}
    </p>
    <div class="flex flex-wrap gap-2">
      <Button variant="outline" @click="begin(demo.security.mfa ? 'disable' : 'enable')">{{
        demo.security.mfa ? 'Disable verification' : 'Set up verification'
      }}</Button
      ><Button v-if="demo.security.mfa" variant="ghost" @click="begin('codes')"
        >Recovery codes</Button
      >
    </div>
    <div class="border-t border-border pt-4">
      <h3 class="text-sm font-semibold">Workspace membership</h3>
      <p class="my-3 text-xs leading-6 text-muted-foreground">
        {{
          demo.role === 'instructor'
            ? 'As the workspace owner, transfer ownership before leaving. Your instructor account is protected in this preview.'
            : 'Leaving removes your access to future sessions. Ask your instructor for another invitation to return.'
        }}
      </p>
      <Button v-if="demo.role === 'user'" variant="outline" @click="begin('leave')"
        >Leave workspace</Button
      >
    </div></Card
  >
  <Dialog v-model:open="open"
    ><DialogContent
      ><DialogHeader
        ><DialogTitle>{{
          action === 'enable'
            ? verified
              ? 'Verification enabled'
              : 'Set up two-step verification'
            : action === 'codes'
              ? 'Recovery codes'
              : action === 'disable'
                ? 'Disable two-step verification?'
                : 'Leave this workspace?'
        }}</DialogTitle
        ><DialogDescription>{{
          action === 'enable' || action === 'codes'
            ? 'Demo setup only. These codes do not protect or unlock a real account.'
            : 'This affects the preview only.'
        }}</DialogDescription></DialogHeader
      ><template v-if="action === 'enable' && !verified"
        ><p class="text-sm text-muted-foreground">
          In the connected app, this step will pair an authenticator. Enter
          <strong>123456</strong> to preview verification.
        </p>
        <form class="space-y-4" @submit.prevent="confirm">
          <Input
            v-model="code"
            aria-label="Six-digit code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            required
          />
          <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
          <Button type="submit">Verify sample code</Button>
        </form></template
      ><template v-else-if="verified || action === 'codes'">
        <pre class="rounded-lg bg-background p-4 text-sm leading-8">{{ codes.join('\n') }}</pre>
        <Button variant="outline" @click="downloadCodes">Download sample codes</Button
        ><Button @click="open = false">Done</Button></template
      ><DialogFooter v-else
        ><Button variant="outline" @click="open = false">Cancel</Button
        ><Button variant="destructive" @click="confirm">{{
          action === 'leave' ? 'Leave workspace' : 'Disable verification'
        }}</Button></DialogFooter
      ></DialogContent
    ></Dialog
  >
</template>
