<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Laptop, LockKeyhole, Save, Smartphone } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Textarea } from 'workspace-packages/ui/textarea'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { Switch } from 'workspace-packages/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import UnsavedChanges from './UnsavedChanges.vue'
import AccountSecurity from './AccountSecurity.vue'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
import MockPage from './MockPage.vue'
import { demo } from './demo-store'
const profile = reactive({ ...(demo.role === 'instructor' ? demo.profile : demo.studentProfile) })
const baseline = ref(JSON.stringify(profile))
const dirty = computed(() => JSON.stringify(profile) !== baseline.value)
const revokeId = ref('')
const revokeOpen = computed({
  get: () => !!revokeId.value,
  set: (value: boolean) => {
    if (!value) revokeId.value = ''
  },
})
const password = ref('')
const confirmation = ref('')
const current = ref('')
const passwordError = ref('')
const devices = ref([
  { id: 'current', name: 'This computer', detail: 'Current session', current: true },
  { id: 'mobile', name: 'Mobile browser', detail: 'Last active yesterday', current: false },
])
function saveProfile() {
  Object.assign(demo.role === 'instructor' ? demo.profile : demo.studentProfile, profile)
  baseline.value = JSON.stringify(profile)
  demo.notice = 'Profile saved in this preview. Your real account is unchanged.'
}
function changePassword() {
  if (password.value !== confirmation.value) {
    passwordError.value = 'The new passwords do not match.'
    return
  }
  password.value = ''
  confirmation.value = ''
  current.value = ''
  passwordError.value = ''
  demo.notice = 'Password change preview complete. Your actual password was not changed.'
}
function revoke() {
  devices.value = devices.value.filter((device) =>
    revokeId.value === 'all' ? device.current : device.id !== revokeId.value,
  )
  revokeId.value = ''
  demo.notice = 'Device removed from the demo list.'
}
</script>
<template>
  <MockPage title="Account settings" description="A few details that make this workspace yours.">
    <UnsavedChanges :dirty="dirty" />
    <template #actions
      ><Button as-child variant="outline"
        ><RouterLink to="/mockups/settings/editor">Editor preferences</RouterLink></Button
      ><Button v-if="demo.role === 'instructor'" as-child variant="outline"
        ><RouterLink to="/mockups/workspace">Workspace settings</RouterLink></Button
      ></template
    >
    <Tabs default-value="profile" class="gap-6"
      ><TabsList aria-label="Settings sections"
        ><TabsTrigger value="profile">Profile</TabsTrigger
        ><TabsTrigger value="notifications">Notifications</TabsTrigger
        ><TabsTrigger value="security">Security</TabsTrigger></TabsList
      >
      <TabsContent value="profile"
        ><Card class="max-w-2xl gap-5 p-6"
          ><h2 class="text-base font-semibold">Your profile</h2>
          <form class="space-y-5" @submit.prevent="saveProfile">
            <Field orientation="vertical"
              ><FieldLabel for="profile-name">Display name</FieldLabel
              ><Input
                id="profile-name"
                v-model="profile.name"
                autocomplete="name"
                maxlength="80"
                required /></Field
            ><Field orientation="vertical"
              ><FieldLabel for="profile-email">Email address</FieldLabel
              ><Input id="profile-email" :model-value="profile.email" readonly type="email" />
              <p class="text-xs text-muted-foreground">
                Your workspace invitation is tied to this address.
              </p></Field
            ><Field orientation="vertical"
              ><FieldLabel for="profile-bio">A little about you</FieldLabel
              ><Textarea id="profile-bio" v-model="profile.bio" maxlength="300" /></Field
            ><Field orientation="vertical"
              ><FieldLabel for="profile-timezone">Timezone</FieldLabel
              ><NativeSelect id="profile-timezone" v-model="profile.timezone"
                ><NativeSelectOption value="America/Asuncion">Asunción</NativeSelectOption
                ><NativeSelectOption value="America/New_York">New York</NativeSelectOption
                ><NativeSelectOption value="Europe/London">London</NativeSelectOption
                ><NativeSelectOption value="Asia/Tokyo">Tokyo</NativeSelectOption></NativeSelect
              ></Field
            ><Button type="submit"><Save />Save profile</Button>
          </form></Card
        ></TabsContent
      >
      <TabsContent value="notifications"
        ><Card class="max-w-2xl p-6"
          ><h2 class="text-base font-semibold">What would you like to hear about?</h2>
          <label
            v-for="item in [
              {
                key: 'reminders' as const,
                title: 'Session reminders',
                description: 'A heads-up before your next session.',
              },
              {
                key: 'feedback' as const,
                title: 'New feedback',
                description: 'When there is something useful to review.',
              },
              {
                key: 'sounds' as const,
                title: 'In-session sounds',
                description: 'A quiet cue for messages and raised hands.',
              },
            ]"
            :key="item.key"
            :for="`preference-${item.key}`"
            class="flex cursor-pointer items-center gap-5 border-b border-border py-4 last:border-0"
            ><span class="flex-1"
              ><span class="block text-sm font-medium">{{ item.title }}</span
              ><span class="text-xs text-muted-foreground">{{ item.description }}</span></span
            ><Switch :id="`preference-${item.key}`" v-model="demo.preferences[item.key]"
          /></label>
          <p class="text-xs text-muted-foreground">
            Preferences are saved for this preview only.
          </p></Card
        ></TabsContent
      >
      <TabsContent value="security" class="gap-5 lg:grid-cols-2"
        ><Card class="p-6"
          ><h2 class="flex items-center gap-2 text-base font-semibold">
            <LockKeyhole class="size-4" />Change password
          </h2>
          <form class="space-y-4" @submit.prevent="changePassword">
            <Field orientation="vertical"
              ><FieldLabel for="current-password">Current password</FieldLabel
              ><Input
                id="current-password"
                v-model="current"
                type="password"
                autocomplete="current-password"
                required /></Field
            ><Field orientation="vertical"
              ><FieldLabel for="settings-password">New password</FieldLabel
              ><Input
                id="settings-password"
                v-model="password"
                type="password"
                autocomplete="new-password"
                minlength="8"
                required /></Field
            ><Field orientation="vertical"
              ><FieldLabel for="settings-confirm">Confirm new password</FieldLabel
              ><Input
                id="settings-confirm"
                v-model="confirmation"
                type="password"
                autocomplete="new-password"
                minlength="8"
                required
            /></Field>
            <p v-if="passwordError" role="alert" class="text-xs text-destructive">
              {{ passwordError }}
            </p>
            <Button type="submit" variant="outline">Update password</Button>
          </form></Card
        ><Card class="p-6"
          ><h2 class="text-base font-semibold">Signed-in devices</h2>
          <div
            v-for="device in devices"
            :key="device.id"
            class="flex items-center gap-3 border-b border-border py-4"
          >
            <component
              :is="device.current ? Laptop : Smartphone"
              class="size-5 text-muted-foreground"
            />
            <div class="flex-1">
              <p class="text-sm font-medium">{{ device.name }}</p>
              <p class="text-xs text-muted-foreground">{{ device.detail }}</p>
            </div>
            <Button v-if="!device.current" variant="ghost" size="sm" @click="revokeId = device.id"
              >Revoke</Button
            >
          </div>
          <p class="text-xs text-muted-foreground">
            These are sample devices, not your actual sessions.
          </p>
          <Button variant="outline" :disabled="devices.length < 2" @click="revokeId = 'all'"
            >Sign out all other devices</Button
          ><Button as-child variant="outline"
            ><RouterLink to="/mockups/login">Sign out of this preview</RouterLink></Button
          ></Card
        ><AccountSecurity
      /></TabsContent>
    </Tabs>
    <Dialog v-model:open="revokeOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle
            >Sign out {{ revokeId === 'all' ? 'other devices' : 'this device' }}?</DialogTitle
          ><DialogDescription
            >The selected sample sessions will be removed. Your current session stays
            open.</DialogDescription
          ></DialogHeader
        ><DialogFooter
          ><Button variant="outline" @click="revokeOpen = false">Cancel</Button
          ><Button @click="revoke">Sign out device</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </MockPage>
</template>
