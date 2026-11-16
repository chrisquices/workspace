<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Copy, Hand, Link, Mic, MicOff, PhoneOff, Users, Video, VideoOff } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { Input } from 'workspace-packages/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip'
import MockSessionPanel from './MockSessionPanel.vue'
import { submitWork } from './mock-work'
import CallSettings from './CallSettings.vue'
import RoomControls from './RoomControls.vue'
import { demo } from './demo-store'

const props = withDefaults(defineProps<{ instructor?: boolean; memberCount?: number }>(), {
  instructor: false,
  memberCount: 8,
})
const emit = defineEmits<{ members: []; admit: [name: string] }>()
const route = useRoute()
const router = useRouter()
const currentSession = computed(() =>
  demo.sessions.find((session) => session.id === (route.query.sessionId ?? 'reactive')),
)
const callEnabled = computed(
  () => route.query.video !== 'false' && currentSession.value?.video !== false,
)
const mic = ref(route.query.mic === 'true')
const camera = ref(route.query.camera === 'true')
const sharing = ref(false)
const hand = ref(false)
const left = ref(false)
const shareOpen = ref(false)
const copyMessage = ref('')
const endOpen = ref(false)
function finishSession() {
  if (props.instructor && currentSession.value) currentSession.value.status = 'Completed'
  if (!props.instructor) submitWork(currentSession.value?.id ?? 'reactive')
  demo.notice = props.instructor
    ? 'Session ended in this preview. The recap is ready.'
    : 'Your work was submitted in this preview.'
  void router.push({
    path: '/mockups/session/review',
    query: { sessionId: currentSession.value?.id ?? 'reactive' },
  })
}
const inviteLink = computed(() => {
  const url = new URL('/mockups/join', window.location.origin)
  for (const key of ['sessionId', 'topic', 'services', 'instructions', 'duration', 'video']) {
    if (typeof route.query[key] === 'string') url.searchParams.set(key, route.query[key])
  }
  return url.href
})
async function copyLink() {
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    copyMessage.value = 'Preview link copied.'
  } catch {
    copyMessage.value = 'Select and copy the link above.'
  }
}
const controls = computed(() => [
  {
    label: mic.value ? 'Mute microphone' : 'Unmute microphone',
    icon: mic.value ? Mic : MicOff,
    active: mic.value,
    action: () => {
      mic.value = !mic.value
    },
  },
  {
    label: camera.value ? 'Turn camera off' : 'Turn camera on',
    icon: camera.value ? Video : VideoOff,
    active: camera.value,
    action: () => {
      camera.value = !camera.value
    },
  },
  ...(!props.instructor
    ? [
        {
          label: hand.value ? 'Lower hand' : 'Raise hand',
          icon: Hand,
          active: hand.value,
          action: () => {
            hand.value = !hand.value
          },
        },
      ]
    : []),
])
</script>

<template>
  <footer
    class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3"
  >
    <div class="min-w-0">
      <p class="text-xs font-medium">
        {{ !callEnabled ? 'Code workspace' : left ? 'You left the demo call' : 'Session call' }}
      </p>
      <p class="mt-1 text-[11px] text-muted-foreground">
        {{
          !callEnabled
            ? 'Video call disabled for this session'
            : 'Demo controls · no camera or microphone access'
        }}
      </p>
    </div>
    <div
      v-if="callEnabled && !left"
      class="flex flex-wrap items-center gap-2"
      aria-label="Call controls"
    >
      <Tooltip v-for="control in controls" :key="control.label"
        ><TooltipTrigger as-child
          ><Button
            size="icon"
            :variant="control.active ? 'primary' : 'outline'"
            :aria-label="control.label"
            :aria-pressed="control.active"
            @click="control.action"
            ><component :is="control.icon" /></Button></TooltipTrigger
        ><TooltipContent>{{ control.label }}</TooltipContent></Tooltip
      >
      <CallSettings v-model:sharing="sharing" /><Button
        variant="destructive"
        size="sm"
        @click="left = true"
        ><PhoneOff /> Leave</Button
      >
    </div>
    <Button v-else-if="callEnabled" variant="outline" size="sm" @click="left = false"
      >Rejoin demo call</Button
    >
    <div class="flex flex-wrap items-center gap-2">
      <RoomControls v-if="instructor" @admit="emit('admit', $event)" />
      <Button variant="ghost" size="sm" @click="emit('members')"
        ><Users />{{ memberCount }}<span class="hidden sm:inline">members</span></Button
      ><MockSessionPanel /><Button variant="outline" size="sm" @click="shareOpen = true"
        ><Link /> Share link</Button
      >
      <Button variant="ghost" size="sm" @click="endOpen = true">{{
        instructor ? 'End session' : 'Finish & submit'
      }}</Button>
    </div>
    <Dialog v-model:open="shareOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>Share this session</DialogTitle
          ><DialogDescription
            >This link opens the student mockup. It does not grant access to a real
            session.</DialogDescription
          ></DialogHeader
        ><label for="preview-link" class="text-sm font-medium">Preview link</label
        ><Input
          id="preview-link"
          :model-value="inviteLink"
          readonly
          @focus="($event.target as HTMLInputElement).select()"
        /><Button @click="copyLink"><Copy /> Copy link</Button>
        <p v-if="copyMessage" role="status" class="text-xs text-muted-foreground">
          {{ copyMessage }}
        </p></DialogContent
      ></Dialog
    >
    <Dialog v-model:open="endOpen"
      ><DialogContent
        ><DialogHeader
          ><DialogTitle>{{ instructor ? 'End this session?' : 'Ready to wrap up?' }}</DialogTitle
          ><DialogDescription
            >{{
              instructor
                ? 'Move from the live room to the recap, where you can review work and leave feedback.'
                : 'Continue to your session recap and reflect on what you learned.'
            }}
            This action only affects the preview.</DialogDescription
          ></DialogHeader
        ><DialogFooter
          ><Button variant="outline" @click="endOpen = false">Keep working</Button
          ><Button @click="finishSession">{{
            instructor ? 'End & review' : 'Submit & continue'
          }}</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </footer>
</template>
