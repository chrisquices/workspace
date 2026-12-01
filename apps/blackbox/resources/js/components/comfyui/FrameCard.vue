<script setup lang="ts">
import {onUnmounted, ref} from 'vue'
import {GridItem, GridItemContent, GridItemAction, GridItemActionRemove, GridItemLabel} from 'workspace-packages/ui/grid'
import {Popover, PopoverTrigger, PopoverContent} from 'workspace-packages/ui/popover'
import {Button} from 'workspace-packages/ui/button'

defineProps<{preview: string; name: string; role: string; index: number; count: number}>()
const emit = defineEmits<{remove: []; move: [destination: number]}>()
const open = ref(false)
let hovering = false
let timer: ReturnType<typeof setTimeout>

function show() {
  hovering = true
  clearTimeout(timer)
  open.value = true
}

function scheduleClose() {
  clearTimeout(timer)
  hovering = false
  timer = setTimeout(() => { open.value = false }, 180)
}

function move(destination: number) {
  open.value = false
  emit('move', destination)
}

onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <GridItem class="aspect-square self-start">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <GridItemContent as="button" aspect="square" :thumbnail-url="preview" :alt="name" :aria-label="'Move ' + name" @pointerenter="event => event.pointerType === 'mouse' && show()" @pointerleave="scheduleClose"/>
      </PopoverTrigger>
      <PopoverContent class="grid w-44 gap-1" side="bottom" @pointerenter="show" @pointerleave="scheduleClose" @open-auto-focus="event => { if (hovering) event.preventDefault() }">
        <template v-if="role === 'Intermediate frame' && count > 3">
          <Button variant="ghost" size="sm" class="justify-start" :disabled="index === 1" @click="move(index - 1)">Move earlier</Button>
          <Button variant="ghost" size="sm" class="justify-start" :disabled="index === count - 2" @click="move(index + 1)">Move later</Button>
        </template>
        <Button variant="ghost" size="sm" class="justify-start" :disabled="index === 0" @click="move(0)">First frame</Button>
        <Button variant="ghost" size="sm" class="justify-start" :disabled="role === 'Intermediate frame' || count < 3" @click="move(index === 0 ? 1 : count - 2)">Intermediate frame</Button>
        <Button variant="ghost" size="sm" class="justify-start" :disabled="index === count - 1" @click="move(count - 1)">Last frame</Button>
      </PopoverContent>
    </Popover>
    <GridItemAction><GridItemActionRemove :aria-label="'Remove ' + name" @click="emit('remove')"/></GridItemAction>
    <GridItemLabel variant="overlay">{{ role }}</GridItemLabel>
  </GridItem>
</template>
