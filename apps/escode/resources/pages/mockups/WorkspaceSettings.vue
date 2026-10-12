<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Button } from 'workspace-packages/ui/button'
import { Card } from 'workspace-packages/ui/card'
import { Input } from 'workspace-packages/ui/input'
import { Textarea } from 'workspace-packages/ui/textarea'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import { Switch } from 'workspace-packages/ui/switch'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from 'workspace-packages/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
import MockPage from './MockPage.vue'
import UnsavedChanges from './UnsavedChanges.vue'
import { demo } from './demo-store'
const form = reactive({ ...demo.workspace })
const baseline = ref(JSON.stringify(form))
const dirty = computed(() => JSON.stringify(form) !== baseline.value)
const resetOpen = ref(false)
const confirmation = ref('')
function save() {
  Object.assign(demo.workspace, form)
  baseline.value = JSON.stringify(form)
  demo.notice = 'Workspace settings saved for this preview.'
}
function resetDefaults() {
  Object.assign(form, { waitingRoom: true, video: true, studentChat: true, duration: '60' })
  resetOpen.value = false
  confirmation.value = ''
  demo.notice = 'Defaults reset. Save to apply them to future sessions.'
}
</script>
<template>
  <MockPage
    title="Workspace settings"
    description="Set the shared starting point for your classroom."
    eyebrow="Administration"
  >
    <UnsavedChanges :dirty="dirty" />
    <form class="space-y-6" @submit.prevent="save">
      <Tabs default-value="general" class="gap-6"
        ><TabsList aria-label="Workspace settings"
          ><TabsTrigger value="general">General</TabsTrigger
          ><TabsTrigger value="defaults">Session defaults</TabsTrigger
          ><TabsTrigger value="access">Access & roles</TabsTrigger></TabsList
        >
        <TabsContent value="general"
          ><Card class="max-w-2xl gap-5 p-6"
            ><h2 class="font-semibold">Your workspace</h2>
            <Field orientation="vertical"
              ><FieldLabel for="workspace-name">Workspace name</FieldLabel
              ><Input id="workspace-name" v-model="form.name" required maxlength="80" /></Field
            ><Field orientation="vertical"
              ><FieldLabel for="workspace-description">Description</FieldLabel
              ><Textarea id="workspace-description" v-model="form.description" maxlength="300"
            /></Field>
            <p class="text-xs text-muted-foreground">
              This name appears in the workspace header and invitations.
            </p></Card
          ></TabsContent
        >
        <TabsContent value="defaults"
          ><Card class="max-w-2xl gap-5 p-6"
            ><h2 class="font-semibold">New sessions start with…</h2>
            <Field orientation="vertical"
              ><FieldLabel for="default-duration">Duration</FieldLabel
              ><NativeSelect id="default-duration" v-model="form.duration"
                ><NativeSelectOption value="30">30 minutes</NativeSelectOption
                ><NativeSelectOption value="60">60 minutes</NativeSelectOption
                ><NativeSelectOption value="90">90 minutes</NativeSelectOption
                ><NativeSelectOption value="120">2 hours</NativeSelectOption></NativeSelect
              ></Field
            >
            <label
              v-for="option in [
                {
                  key: 'waitingRoom' as const,
                  label: 'Waiting room',
                  description: 'Let the instructor admit students.',
                },
                {
                  key: 'video' as const,
                  label: 'Video calls',
                  description: 'Include microphone and camera controls.',
                },
                {
                  key: 'studentChat' as const,
                  label: 'Student chat',
                  description: 'Let students ask questions in the room.',
                },
              ]"
              :key="option.key"
              class="flex items-center justify-between gap-5 border-t border-border pt-4"
              ><span
                ><span class="block text-sm font-medium">{{ option.label }}</span
                ><span class="text-xs text-muted-foreground">{{ option.description }}</span></span
              ><Switch v-model="form[option.key]" :aria-label="option.label"
            /></label>
            <p class="text-xs text-muted-foreground">Existing sessions keep their own settings.</p>
            <Button type="button" variant="outline" @click="resetOpen = true"
              >Reset session defaults</Button
            ></Card
          ></TabsContent
        >
        <TabsContent value="access"
          ><Card class="max-w-2xl gap-5 p-6"
            ><h2 class="font-semibold">Invitation only</h2>
            <p class="text-sm text-muted-foreground">
              There is no public registration. Instructors manage invitations and room access.
            </p>
            <div class="grid gap-3 sm:grid-cols-2">
              <div class="rounded-lg border border-border p-4">
                <h3 class="text-sm font-semibold">Instructor</h3>
                <p class="mt-2 text-xs leading-6 text-muted-foreground">
                  Create sessions and lessons, invite members, moderate calls, review work, and
                  manage workspace settings.
                </p>
              </div>
              <div class="rounded-lg border border-border p-4">
                <h3 class="text-sm font-semibold">Student</h3>
                <p class="mt-2 text-xs leading-6 text-muted-foreground">
                  Join assigned sessions, edit their work, use resources, submit, and read their own
                  feedback.
                </p>
              </div>
            </div>
            <Button as-child variant="outline"
              ><RouterLink to="/mockups/people">Manage people & invitations</RouterLink></Button
            ></Card
          ></TabsContent
        >
      </Tabs>
      <div class="flex items-center gap-3">
        <Button type="submit" :disabled="!dirty">Save workspace settings</Button
        ><span class="text-xs text-muted-foreground" role="status">{{
          dirty ? 'Unsaved changes' : 'All changes saved'
        }}</span>
      </div>
    </form>
    <Dialog v-model:open="resetOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Reset session defaults?</DialogTitle
          ><DialogDescription
            >Existing rooms and student work stay intact. Type RESET to restore the original
            defaults.</DialogDescription
          ></DialogHeader
        ><Input v-model="confirmation" aria-label="Type RESET" placeholder="RESET" /><DialogFooter
          ><Button variant="outline" @click="resetOpen = false">Cancel</Button
          ><Button :disabled="confirmation !== 'RESET'" @click="resetDefaults"
            >Reset defaults</Button
          ></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </MockPage>
</template>
