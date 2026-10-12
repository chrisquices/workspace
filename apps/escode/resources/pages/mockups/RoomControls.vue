<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Button } from 'workspace-packages/ui/button'
import { Switch } from 'workspace-packages/ui/switch'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from 'workspace-packages/ui/sheet'
import { Tabs, TabsList, TabsTrigger, TabsContent } from 'workspace-packages/ui/tabs'
import { demo } from './demo-store'
const route = useRoute()
const session = computed(() =>
  demo.sessions.find((item) => item.id === (route.query.sessionId ?? 'reactive')),
)
const open = ref(false)
const emit = defineEmits<{ admit: [name: string] }>()
const sessionId = String(route.query.sessionId ?? 'reactive')
if (!demo.roomAdmissions[sessionId])
  demo.roomAdmissions[sessionId] = [
    { id: 'ava', name: 'Ava Brooks', decision: 'Waiting' },
    { id: 'miles', name: 'Miles Reed', decision: 'Waiting' },
  ]
const waiting = computed(() =>
  demo.roomAdmissions[sessionId]!.filter((person) => person.decision === 'Waiting'),
)
const decisions = computed(() =>
  demo.roomAdmissions[sessionId]!.filter((person) => person.decision !== 'Waiting'),
)
function decide(id: string, decision: 'Admitted' | 'Declined') {
  const person = waiting.value.find((item) => item.id === id)
  if (!person) return
  person.decision = decision
  if (decision === 'Admitted' && session.value) {
    session.value.members++
    emit('admit', person.name)
  }
  demo.notice = `${person.name}: ${decision.toLowerCase()} in this preview.`
}
</script>
<template>
  <Button variant="outline" size="sm" @click="open = true"
    >Room controls · {{ waiting.length }} waiting</Button
  ><Sheet v-model:open="open"
    ><SheetContent class="overflow-y-auto bg-surface p-6"
      ><SheetHeader
        ><SheetTitle>Manage the room</SheetTitle
        ><SheetDescription
          >Admission and participation settings for this session.</SheetDescription
        ></SheetHeader
      ><Tabs default-value="waiting" class="gap-5"
        ><TabsList
          ><TabsTrigger value="waiting">Waiting room</TabsTrigger
          ><TabsTrigger value="settings">Permissions</TabsTrigger></TabsList
        ><TabsContent value="waiting"
          ><div
            v-for="person in waiting"
            :key="person.id"
            class="space-y-3 rounded-lg border border-border p-4"
          >
            <p class="text-sm font-medium">{{ person.name }}</p>
            <p class="text-xs text-muted-foreground">Waiting to join · Sample participant</p>
            <div class="flex gap-2">
              <Button size="sm" :disabled="session?.locked" @click="decide(person.id, 'Admitted')"
                >Admit</Button
              ><Button size="sm" variant="outline" @click="decide(person.id, 'Declined')"
                >Decline</Button
              >
            </div>
          </div>
          <p v-if="!waiting.length" class="py-8 text-center text-sm text-muted-foreground">
            Everyone has been attended to.
          </p>
          <p v-for="person in decisions" :key="person.id" class="text-xs text-muted-foreground">
            {{ person.name }} · {{ person.decision }}
          </p></TabsContent
        ><TabsContent v-if="session" value="settings"
          ><label class="flex items-center justify-between gap-4 py-3 text-sm"
            >Lock room<Switch v-model="session.locked"
          /></label>
          <p class="text-xs text-muted-foreground">Locked rooms do not admit new participants.</p>
          <label class="flex items-center justify-between gap-4 py-3 text-sm"
            >Waiting room<Switch v-model="session.waitingRoom" /></label
          ><label class="flex items-center justify-between gap-4 py-3 text-sm"
            >Student chat<Switch v-model="session.chatEnabled"
          /></label>
          <p class="text-xs text-muted-foreground">
            Instructors can always send messages. Settings apply to this preview session.
          </p></TabsContent
        ></Tabs
      ></SheetContent
    ></Sheet
  >
</template>
