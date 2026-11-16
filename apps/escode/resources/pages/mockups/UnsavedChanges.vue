<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { Button } from 'workspace-packages/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from 'workspace-packages/ui/dialog'
const props = defineProps<{ dirty: boolean }>()
const open = ref(false)
let resolve: ((leave: boolean) => void) | undefined
function checkNavigation() {
  if (!props.dirty) return true
  resolve?.(false)
  open.value = true
  return new Promise<boolean>((done) => {
    resolve = done
  })
}
onBeforeRouteLeave(checkNavigation)
onBeforeRouteUpdate(checkNavigation)
function decide(leave: boolean) {
  open.value = false
  resolve?.(leave)
  resolve = undefined
}
function close(value: boolean) {
  if (!value) decide(false)
}
function beforeUnload(event: BeforeUnloadEvent) {
  if (props.dirty) {
    event.preventDefault()
    event.returnValue = ''
  }
}
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
  resolve?.(false)
})
</script>
<template>
  <Dialog :open="open" @update:open="close"
    ><DialogContent
      ><DialogHeader
        ><DialogTitle>Leave without saving?</DialogTitle
        ><DialogDescription
          >Your latest changes have not been saved. Stay here to finish, or discard them and
          continue.</DialogDescription
        ></DialogHeader
      ><DialogFooter
        ><Button variant="outline" @click="decide(false)">Keep editing</Button
        ><Button variant="destructive" @click="decide(true)">Discard changes</Button></DialogFooter
      ></DialogContent
    ></Dialog
  >
</template>
