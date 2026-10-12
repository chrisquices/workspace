<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowRight, Check, Headphones, Mic, MicOff, UserRound, Video, VideoOff } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Badge } from 'workspace-packages/ui/badge'
import { Card } from 'workspace-packages/ui/card'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import { Field, FieldLabel } from 'workspace-packages/ui/field'
import CallSettings from './CallSettings.vue'
import MockPage from './MockPage.vue'
import { demo } from './demo-store'
import { useDemoSession } from './session-demo'
const route = useRoute()
const router = useRouter()
const { title, selectedServices } = useDemoSession()
const mic = ref(false)
const camera = ref(false)
const speaker = ref('default')
const soundMessage = ref('')
const session = computed(() =>
  demo.sessions.find((item) => item.id === (route.query.sessionId ?? 'reactive')),
)
const waiting = computed(() => session.value?.status === 'Upcoming')
const requestSent = ref(false)
const admitted = ref(false)
const declined = ref(false)
const unavailable = computed(
  () =>
    !session.value ||
    demo.people.find((person) => person.id === 'sam')?.status === 'Blocked' ||
    (session.value.memberIds && !session.value.memberIds.includes('sam')) ||
    ['Completed', 'Archived', 'Draft'].includes(session.value.status) ||
    session.value.locked ||
    demo.roomBlocks[session.value.id]?.includes('Sam Rivera'),
)
function previewOpen() {
  if (session.value) session.value.status = 'Live'
}
function previewAdmission() {
  admitted.value = true
  join()
}
function cancelRequest() {
  requestSent.value = false
  declined.value = false
}
const videoEnabled = computed(() => route.query.video !== 'false' && session.value?.video !== false)
function join() {
  if (unavailable.value || waiting.value) return
  if (session.value?.waitingRoom && !admitted.value) {
    requestSent.value = true
    return
  }
  demo.role = 'user'
  void router.push({
    path: '/mockups/session/user',
    query: { ...route.query, mic: String(mic.value), camera: String(camera.value) },
  })
}
</script>
<template>
  <MockPage
    v-if="!unavailable"
    :title="waiting ? 'You’re a little early.' : 'Ready to join?'"
    :description="title"
    eyebrow="Before you enter"
  >
    <div class="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
      <div class="space-y-4">
        <div
          class="relative flex aspect-video min-h-64 flex-col items-center justify-center gap-4 overflow-hidden rounded-xl border border-border bg-surface"
        >
          <div class="absolute inset-0 bg-primary/5" />
          <span
            class="relative flex size-24 items-center justify-center rounded-full border border-primary/20 bg-primary/10"
            ><UserRound v-if="camera && videoEnabled" class="size-12 text-primary" /><VideoOff
              v-else
              class="size-9 text-muted-foreground"
          /></span>
          <p class="relative text-sm text-muted-foreground">
            {{ camera && videoEnabled ? 'Camera preview placeholder' : 'Your camera is off' }}
          </p>
          <span class="absolute bottom-4 left-4 rounded-md bg-background/80 px-3 py-1.5 text-xs"
            >{{ demo.studentProfile.name }} · You</span
          >
          <div v-if="videoEnabled" class="absolute bottom-4 right-4 flex gap-2">
            <Button
              :variant="mic ? 'primary' : 'outline'"
              size="icon"
              :aria-label="mic ? 'Mute microphone' : 'Unmute microphone'"
              :aria-pressed="mic"
              @click="mic = !mic"
              ><component :is="mic ? Mic : MicOff" /></Button
            ><Button
              :variant="camera ? 'primary' : 'outline'"
              size="icon"
              :aria-label="camera ? 'Turn camera off' : 'Turn camera on'"
              :aria-pressed="camera"
              @click="camera = !camera"
              ><component :is="camera ? Video : VideoOff"
            /></Button>
          </div>
        </div>
        <div v-if="videoEnabled" class="flex flex-wrap items-end gap-3">
          <Field orientation="vertical"
            ><FieldLabel for="speaker">Audio output</FieldLabel
            ><NativeSelect id="speaker" v-model="speaker"
              ><NativeSelectOption value="default">Default speakers</NativeSelectOption
              ><NativeSelectOption value="headphones"
                >Headphones (demo)</NativeSelectOption
              ></NativeSelect
            ></Field
          ><CallSettings /><Button
            variant="outline"
            @click="soundMessage = 'Speaker test selected. This preview does not play audio.'"
            ><Headphones />Test audio</Button
          >
        </div>
        <p v-if="soundMessage" role="status" class="text-xs text-muted-foreground">
          {{ soundMessage }}
        </p>
        <p class="text-xs text-muted-foreground">
          Device controls are visual only. No camera or microphone is accessed.
        </p>
      </div>
      <Card class="gap-5 p-6"
        ><Badge :variant="waiting ? 'secondary' : 'success'" class="self-start">{{
          waiting ? 'Waiting for instructor' : 'Room is open'
        }}</Badge>
        <h2 class="text-xl font-semibold">{{ title }}</h2>
        <p class="text-sm text-muted-foreground">
          With {{ demo.profile.name }} · {{ session?.members ?? 8 }} learners
        </p>
        <div class="space-y-3 border-y border-border py-5">
          <p class="flex items-center gap-2 text-xs">
            <Check class="size-4 text-primary" />Your personal code workspace
          </p>
          <p class="flex items-center gap-2 text-xs">
            <Check class="size-4 text-primary" />{{ selectedServices.join(' / ') }} ready to explore
          </p>
          <p class="flex items-center gap-2 text-xs">
            <Check class="size-4 text-primary" />{{
              videoEnabled ? 'Join with your camera on or off' : 'No video call in this session'
            }}
          </p>
        </div>
        <p v-if="requestSent" role="status" class="text-sm text-muted-foreground">
          {{
            declined
              ? 'Your request was declined. Contact your instructor or return later.'
              : 'Your instructor has been notified in this preview. Waiting to be admitted…'
          }}
        </p>
        <Button v-if="!requestSent" :disabled="waiting" @click="join"
          >{{
            waiting
              ? 'Waiting for the room to open'
              : session?.waitingRoom
                ? 'Ask to join'
                : 'Join session'
          }}<ArrowRight /></Button
        ><Button v-if="waiting" variant="ghost" size="sm" @click="previewOpen"
          >Preview instructor opening the room</Button
        >
        <div v-if="requestSent" class="grid gap-2">
          <Button v-if="!declined" variant="outline" @click="previewAdmission"
            >Preview instructor admitting you</Button
          ><Button v-if="!declined" variant="ghost" @click="declined = true"
            >Preview declined request</Button
          ><Button variant="ghost" @click="cancelRequest">Cancel request</Button>
        </div>
        <Button as-child variant="ghost" size="sm"
          ><RouterLink to="/mockups/learn">Back to my learning</RouterLink></Button
        ></Card
      >
    </div>
  </MockPage>
  <MockPage
    v-else
    title="This room is unavailable"
    :description="
      session?.locked
        ? 'Your instructor has locked the room. Try again when it reopens.'
        : 'The room has closed, is not ready, or your access has changed.'
    "
    ><Button as-child variant="outline"
      ><RouterLink to="/mockups/learn">Back to my learning</RouterLink></Button
    ><Button v-if="session?.status === 'Completed'" as-child
      ><RouterLink :to="{ path: '/mockups/session/review', query: { sessionId: session.id } }"
        >View recap</RouterLink
      ></Button
    ></MockPage
  >
</template>
