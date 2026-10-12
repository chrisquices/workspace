<script setup lang="ts">
import { ref } from 'vue'
import { Settings2, MonitorUp } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select'
import { Switch } from 'workspace-packages/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
const sharing = defineModel<boolean>('sharing', { default: false })
const settingsOpen = ref(false)
const shareOpen = ref(false)
const mic = ref('default')
const camera = ref('default')
const speaker = ref('default')
const captions = ref(false)
const source = ref('workspace')
const permission = ref(false)
const testResult = ref('')
function share() {
  if (sharing.value) sharing.value = false
  else shareOpen.value = true
}
function startSharing() {
  sharing.value = true
  shareOpen.value = false
}
</script>
<template>
  <Button
    variant="outline"
    size="icon"
    aria-label="Call device settings"
    @click="settingsOpen = true"
    ><Settings2 /></Button
  ><Button
    :variant="sharing ? 'primary' : 'outline'"
    size="icon"
    :aria-label="sharing ? 'Stop sharing' : 'Share screen'"
    :aria-pressed="sharing"
    @click="share"
    ><MonitorUp
  /></Button>
  <Dialog v-model:open="settingsOpen"
    ><DialogContent
      ><DialogHeader
        ><DialogTitle>Call settings</DialogTitle
        ><DialogDescription
          >Sample devices only. No camera, microphone, or screen permissions are
          requested.</DialogDescription
        ></DialogHeader
      >
      <div class="space-y-4">
        <label class="grid gap-2 text-sm"
          >Microphone<NativeSelect v-model="mic"
            ><NativeSelectOption value="default">Built-in microphone</NativeSelectOption
            ><NativeSelectOption value="headset"
              >Headset microphone</NativeSelectOption
            ></NativeSelect
          ></label
        ><label class="grid gap-2 text-sm"
          >Camera<NativeSelect v-model="camera"
            ><NativeSelectOption value="default">Built-in camera</NativeSelectOption
            ><NativeSelectOption value="external">External camera</NativeSelectOption></NativeSelect
          ></label
        ><label class="grid gap-2 text-sm"
          >Speaker<NativeSelect v-model="speaker"
            ><NativeSelectOption value="default">Built-in speakers</NativeSelectOption
            ><NativeSelectOption value="headset">Headphones</NativeSelectOption></NativeSelect
          ></label
        ><Button
          variant="outline"
          @click="testResult = 'Test complete in preview. No audio was played.'"
          >Test speaker</Button
        >
        <p v-if="testResult" role="status" class="text-xs text-muted-foreground">
          {{ testResult }}
        </p>
        <label class="flex items-center justify-between text-sm"
          >Show sample captions<Switch v-model="captions" /></label
        ><Button variant="ghost" size="sm" @click="permission = !permission">{{
          permission ? 'Clear permission issue' : 'Preview blocked device permission'
        }}</Button>
        <p
          v-if="permission"
          role="alert"
          class="rounded-lg border border-destructive/40 p-3 text-sm"
        >
          Camera access is blocked. Allow access in your browser’s site settings, then try again.
          You can also join with your camera off.
        </p>
      </div>
      <DialogFooter
        ><Button @click="settingsOpen = false">Done</Button></DialogFooter
      ></DialogContent
    ></Dialog
  >
  <Dialog v-model:open="shareOpen"
    ><DialogContent
      ><DialogHeader
        ><DialogTitle>What would you like to share?</DialogTitle
        ><DialogDescription
          >This is a preview of the selection step. It does not capture your
          screen.</DialogDescription
        ></DialogHeader
      >
      <div class="grid gap-3">
        <Button
          v-for="item in [
            { id: 'workspace', name: 'Your Pragma workspace' },
            { id: 'window', name: 'An application window' },
            { id: 'screen', name: 'Entire screen' },
          ]"
          :key="item.id"
          :variant="source === item.id ? 'secondary' : 'outline'"
          :aria-pressed="source === item.id"
          class="h-16 justify-start"
          @click="source = item.id"
          ><MonitorUp />{{ item.name }}</Button
        >
      </div>
      <DialogFooter
        ><Button variant="outline" @click="shareOpen = false">Cancel</Button
        ><Button @click="startSharing">Share selected source</Button></DialogFooter
      ></DialogContent
    ></Dialog
  >
  <div v-if="captions" class="basis-full rounded-lg bg-background px-3 py-2 text-xs" role="status">
    Sample caption · Alex: “Let’s look at the next step together.”
  </div>
</template>
