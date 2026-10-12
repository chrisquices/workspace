<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { BookOpen, MessageSquare, Send } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Input } from 'workspace-packages/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from 'workspace-packages/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'workspace-packages/ui/tabs'
import { RouterLink, useRoute } from 'vue-router'
import { demo } from './demo-store'
import { useDemoSession } from './session-demo'
const { instructions } = useDemoSession()
const open = ref(false)
const draft = ref('')
const route = useRoute()
const sessionId = String(route.query.sessionId ?? 'reactive')
const chatAllowed = computed(
  () =>
    demo.role === 'instructor' ||
    demo.sessions.find((item) => item.id === sessionId)?.chatEnabled !== false,
)
const messages = computed(() => demo.conversations[sessionId]!)
if (!demo.conversations[sessionId])
  demo.conversations[sessionId] = [
    {
      id: 1,
      name: 'Alex · Instructor',
      text: 'Welcome! Start with the brief. Raise your hand whenever you get stuck.',
      time: '10:02',
    },
    { id: 2, name: 'Sofia', text: 'Should the counter stop at zero?', time: '10:06' },
    {
      id: 3,
      name: 'Alex · Instructor',
      text: 'Yes — try it with a condition before changing the value.',
      time: '10:07',
    },
  ]
const thread = useTemplateRef<HTMLElement>('thread')
async function send() {
  if (!draft.value.trim() || !chatAllowed.value) return
  messages.value.push({
    id: Date.now(),
    name: demo.role === 'instructor' ? 'Alex · Instructor' : demo.studentProfile.name,
    text: draft.value.trim(),
    time: 'Now',
  })
  draft.value = ''
  await nextTick()
  if (thread.value) thread.value.scrollTop = thread.value.scrollHeight
}
</script>
<template>
  <Button variant="ghost" size="sm" @click="open = true"><MessageSquare />Chat & brief</Button>
  <Sheet v-model:open="open"
    ><SheetContent class="gap-5 bg-surface p-5 sm:max-w-md"
      ><SheetHeader
        ><SheetTitle>Alongside your workspace</SheetTitle
        ><SheetDescription
          >The brief and the conversation, close at hand.</SheetDescription
        ></SheetHeader
      ><Tabs default-value="chat" class="min-h-0 flex-1 gap-4"
        ><TabsList
          ><TabsTrigger value="chat"><MessageSquare class="mr-2 size-3.5" />Chat</TabsTrigger
          ><TabsTrigger value="brief"
            ><BookOpen class="mr-2 size-3.5" />Brief</TabsTrigger
          ></TabsList
        ><TabsContent value="chat" class="flex min-h-0 flex-col gap-4"
          ><div
            ref="thread"
            class="min-h-0 flex-1 space-y-5 overflow-y-auto"
            role="log"
            aria-label="Session conversation"
          >
            <article v-for="message in messages" :key="message.id" class="space-y-1.5">
              <div class="flex justify-between text-[11px] text-muted-foreground">
                <span class="font-medium" :class="message.name === 'You' ? 'text-primary' : ''">{{
                  message.name
                }}</span
                ><span>{{ message.time }}</span>
              </div>
              <p
                class="rounded-lg border border-border bg-background/50 p-3 text-sm leading-relaxed"
              >
                {{ message.text }}
              </p>
              <Button
                v-if="demo.role === 'instructor'"
                variant="ghost"
                size="xs"
                @click="message.text = 'Message removed by instructor.'"
                >Remove message</Button
              >
            </article>
          </div>
          <p v-if="!chatAllowed" class="text-xs text-muted-foreground">
            Your instructor has paused student chat. You can still raise your hand.
          </p>
          <form class="flex gap-2" @submit.prevent="send">
            <Input
              v-model="draft"
              aria-label="Message to session"
              placeholder="Ask a question…"
              maxlength="1000"
            /><Button
              type="submit"
              size="icon"
              aria-label="Send demo message"
              :disabled="!draft.trim() || !chatAllowed"
              ><Send
            /></Button>
          </form>
          <p class="text-[10px] text-muted-foreground">
            Messages stay in this preview. No one else receives them.
          </p></TabsContent
        ><TabsContent value="brief" class="overflow-y-auto"
          ><p class="whitespace-pre-wrap text-sm leading-7">
            {{ instructions || 'No brief has been added to this session yet.' }}
          </p></TabsContent
        ><TabsContent value="resources"
          ><p class="text-sm text-muted-foreground">
            Review the lesson library alongside this session.
          </p>
          <Button as-child variant="outline"
            ><RouterLink to="/mockups/library">Open learning resources</RouterLink></Button
          ></TabsContent
        ></Tabs
      ></SheetContent
    ></Sheet
  >
</template>
