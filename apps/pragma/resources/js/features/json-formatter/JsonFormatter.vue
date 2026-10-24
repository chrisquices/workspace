<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref} from 'vue'
import {Card} from 'workspace-packages/ui/card'
import {InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText} from 'workspace-packages/ui/input-group'
import {renderJson, searchJson, selectJsonMatch} from '@js/features/json-formatter/json-formatter'

const props = defineProps<{value: unknown}>()
const content = ref<HTMLSpanElement | null>(null)
const query = ref('')
const count = ref(0)
const output = renderJson(props.value)
let matches: ReturnType<typeof searchJson> = []
let selected = -1

function search(value: string | number) {
  query.value = String(value)
  matches = searchJson(output, query.value)
  count.value = matches.length
  selected = selectJsonMatch(matches, 0)
}

function move(direction: number) {
  selected = selectJsonMatch(matches, selected + direction)
}

function shortcut(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    const input = document.querySelector<HTMLInputElement>('.json-search-input')
    input?.focus()
    input?.select()
  }
  if (event.key === 'Escape') search('')
}

onMounted(function () {
  content.value?.append(output)
  document.addEventListener('keydown', shortcut)
})

onBeforeUnmount(function () {
  document.removeEventListener('keydown', shortcut)
})
</script>

<template>
  <Card class="json-card">
    <InputGroup class="json-search">
      <InputGroupInput class="json-search-input" type="search" placeholder="Search JSON" :model-value="query" @update:model-value="search" @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)" />

      <InputGroupAddon class="json-search-actions" align="inline-end">
        <InputGroupText class="json-search-count">{{ count ? `${count} match${count === 1 ? '' : 'es'}` : 'No matches' }}</InputGroupText>
        <InputGroupButton class="json-search-button" size="icon-xs" @click="move(-1)"><span class="json-search-icon">↑</span></InputGroupButton>
        <InputGroupButton class="json-search-button" size="icon-xs" @click="move(1)"><span class="json-search-icon">↓</span></InputGroupButton>
        <InputGroupButton class="json-search-button" size="icon-xs" @click="search('')"><span class="json-search-icon">×</span></InputGroupButton>
      </InputGroupAddon>
    </InputGroup>

    <span ref="content" class="json-content" />
  </Card>
</template>
