<script lang="ts">
import {ChevronDown} from '@lucide/vue'
import {useClipboard} from '@vueuse/core'
import {computed, defineComponent, inject, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref} from 'vue'
import {Badge} from 'workspace-packages/ui/badge'
import {Card} from 'workspace-packages/ui/card'
import {InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText} from 'workspace-packages/ui/input-group'
import {Separator} from 'workspace-packages/ui/separator'

type Token = { type: string; text: string; copy?: string }
type SearchMatch = { start: number; end: number; index: number; row: HTMLElement }
type SearchState = {
  query: string
  selected: number
  matches: SearchMatch[]
  ranges: Map<string, SearchMatch[]>
  collapsed: Set<string>
  copyModifier: boolean
  hovered: string | null
  copied: string | null
}

export function parseJson(source: string): { value: unknown } | null {
  try {
    return {value: JSON.parse(source)}
  } catch {
    return null
  }
}

function jsonTokens(key: string | null, type: string, text: string, comma = false, copy?: string): Token[] {
  const tokens: Token[] = key === null ? [] : [
    {type: 'key', text: JSON.stringify(key), copy: key},
    {type: 'colon', text: ':'},
    {type: 'spacer', text: ' '},
  ]
  if (type === 'brackets') {
    tokens.push({type: 'opening-bracket', text: text[0]}, {type: 'closing-bracket', text: text[1]})
  } else {
    tokens.push({type, text, copy})
  }
  if (comma) tokens.push({type: 'comma', text: ','})
  return tokens
}

function jsonParts(tokens: Token[], row: string, state: SearchState) {
  let offset = 0
  return tokens.map(function (token, index) {
    const parts: { text: string; match: number | null }[] = []
    let cursor = 0
    for (const range of state.ranges.get(row) ?? []) {
      const start = Math.max(0, range.start - offset)
      const end = Math.min(token.text.length, range.end - offset)
      if (start >= end) continue
      if (start > cursor) parts.push({text: token.text.slice(cursor, start), match: null})
      parts.push({text: token.text.slice(start, end), match: range.index})
      cursor = end
    }
    if (cursor < token.text.length) parts.push({text: token.text.slice(cursor), match: null})
    offset += token.text.length
    return {type: token.type, parts, copy: token.copy, id: row + '-' + index}
  })
}

export default defineComponent({
  name: 'JsonFormatter',
  components: {Badge, Card, ChevronDown, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText, Separator},
  props: {
    value: {type: null, required: true},
    nodeKey: {type: String, default: null},
    comma: Boolean,
    nested: Boolean,
    path: {type: String, default: 'json-root'},
  },
  setup(props) {
    const tree = ref<HTMLSpanElement | null>(null)
    const state = inject<SearchState | null>('json-formatter', null) ?? reactive<SearchState>({
      query: '', selected: -1, matches: [], ranges: new Map(), collapsed: new Set(),
      copyModifier: false, hovered: null, copied: null,
    })
    const clipboard = inject<ReturnType<typeof useClipboard> | null>('json-clipboard', null) ?? useClipboard({legacy: true})
    const copied = clipboard.copied
    if (!props.nested) {
      provide('json-formatter', state)
      provide('json-clipboard', clipboard)
    }

    const array = Array.isArray(props.value)
    const object = props.value !== null && typeof props.value === 'object'
    const entries: { key: string | null; value: unknown }[] = array ? props.value.map(function (value: unknown) {
      return {key: null, value}
    }) : object ? Object.entries(props.value).map(function ([key, value]) {
      return {key, value}
    }) : []
    const [open, close] = array ? ['[', ']'] : ['{', '}']
    const type = object ? 'brackets' : props.value === null ? 'null' : typeof props.value
    const text = object ? open + close : JSON.stringify(props.value) ?? String(props.value)
    const rows = computed(function () {
      return {
        opening: jsonParts(jsonTokens(props.nodeKey, 'opening-bracket', open), props.path + '-open', state),
        value: jsonParts(jsonTokens(props.nodeKey, type, text, props.comma, object ? undefined : String(props.value)), props.path + '-value', state),
        closing: jsonParts(jsonTokens(null, 'closing-bracket', close, props.comma), props.path + '-close', state),
      }
    })

    function toggle(path: string) {
      if (state.collapsed.has(path)) state.collapsed.delete(path)
      else state.collapsed.add(path)
    }

    function select(index: number) {
      state.selected = state.matches.length ? (index + state.matches.length) % state.matches.length : -1
      if (state.selected < 0) return
      let container = state.matches[state.selected].row.closest<HTMLElement>('.json-container')
      while (container) {
        state.collapsed.delete(container.dataset.jsonNode ?? '')
        container = container.parentElement?.closest<HTMLElement>('.json-container') ?? null
      }
      nextTick(function () {
        tree.value?.querySelector<HTMLElement>('[data-json-match="' + state.selected + '"]')?.scrollIntoView({block: 'center'})
      })
    }

    function search(value: string | number) {
      state.query = String(value)
      state.matches = []
      state.ranges = new Map()
      const query = state.query.trim()
      if (query && tree.value) {
        const expression = new RegExp(query.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&'), 'gi')
        tree.value.querySelectorAll<HTMLElement>('[data-json-row]').forEach(function (row) {
          const source = Array.from(row.querySelectorAll('[data-json-token]')).map(function (token) {
            return token.textContent ?? ''
          }).join('')
          const ranges = []
          for (const match of source.matchAll(expression)) {
            const range = {start: match.index, end: match.index + match[0].length, index: state.matches.length, row}
            state.matches.push(range)
            ranges.push(range)
          }
          if (ranges.length) state.ranges.set(row.dataset.jsonRow ?? '', ranges)
        })
      }
      select(0)
    }

    function move(direction: number) {
      select(state.selected + direction)
    }

    function updateModifier(event: KeyboardEvent | MouseEvent) {
      state.copyModifier = event.metaKey || event.ctrlKey
    }

    function hoverToken(event: MouseEvent, id: string, value?: string) {
      updateModifier(event)
      state.hovered = value === undefined ? null : id
    }

    async function copyToken(event: MouseEvent, id: string, value?: string) {
      if (!(event.metaKey || event.ctrlKey) || value === undefined) return
      event.preventDefault()
      event.stopPropagation()
      try {
        await clipboard.copy(value)
        state.copied = id
      } catch (error) {
        console.error('Could not copy JSON token:', error)
      }
    }

    function resetHover() {
      state.copyModifier = false
      state.hovered = null
    }

    function shortcut(event: KeyboardEvent) {
      updateModifier(event)
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        const input = document.querySelector<HTMLInputElement>('.json-search-input')
        input?.focus()
        input?.select()
      }
      if (event.key === 'Escape') search('')
    }

    if (!props.nested) {
      onMounted(function () {
        document.addEventListener('keydown', shortcut)
        document.addEventListener('keyup', updateModifier)
        window.addEventListener('blur', resetHover)
      })
      onBeforeUnmount(function () {
        document.removeEventListener('keydown', shortcut)
        document.removeEventListener('keyup', updateModifier)
        window.removeEventListener('blur', resetHover)
      })
    }

    return {tree, state, array, entries, close, rows, toggle, search, move, copied, hoverToken, copyToken}
  },
})
</script>

<template>
  <main v-if="!nested" class="json-main ambient-background">
    <Card class="json-card">
      <InputGroup class="json-search">
        <InputGroupInput class="json-search-input" type="search" placeholder="Search JSON" :model-value="state.query" @update:model-value="search" @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)"/>

        <InputGroupAddon class="json-search-actions" align="inline-end">
          <InputGroupText class="json-search-count">{{ state.matches.length ? state.matches.length + (state.matches.length === 1 ? ' match' : ' matches') : 'No matches' }}</InputGroupText>
          <InputGroupButton class="json-search-button" size="icon-xs" @click="move(-1)"><span class="json-search-icon">↑</span></InputGroupButton>
          <InputGroupButton class="json-search-button" size="icon-xs" @click="move(1)"><span class="json-search-icon">↓</span></InputGroupButton>
          <InputGroupButton class="json-search-button" size="icon-xs" @click="search('')"><span class="json-search-icon">×</span></InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <span class="json-content">
        <span ref="tree" class="json-document">
          <JsonFormatter :value="value" nested/>
        </span>
      </span>
    </Card>
  </main>

  <span v-else-if="entries.length" :class="['json-container', {'json-collapsed': state.collapsed.has(path)}]" :data-json-node="path">
    <span class="json-collapsible" :data-json-row="path + '-open'" @click="toggle(path)">
      <span class="json-toggle">
        <ChevronDown class="json-toggle-content"/>
      </span>

      <span class="json-opening">
        <span v-for="(token, index) in rows.opening" :key="index" :class="['json-' + token.type, {'json-copy-hover': state.copyModifier && state.hovered === token.id, 'json-copy-copied': copied && state.copied === token.id}]" data-json-token
              @mousemove="hoverToken($event, token.id, token.copy)" @mouseleave="state.hovered = null" @click="copyToken($event, token.id, token.copy)">
          <span v-for="(part, partIndex) in token.parts" :key="partIndex" :class="['json-fragment', {'json-search-match': part.match !== null, 'json-search-current': part.match !== null && part.match === state.selected}]"
                :data-json-match="part.match">{{ part.text }}</span>
        </span>
        <span class="json-collapsed-preview"> … <span class="json-closing-bracket">{{ close }}</span><span v-if="comma" class="json-comma">,</span></span>
      </span>

      <span class="json-item-count">
        <span class="json-item-count-content">{{ entries.length }} {{ entries.length === 1 ? 'item' : 'items' }}</span>
      </span>
      <span class="json-separator"><Separator as="span" class="json-separator-content"/></span>
    </span>

    <span class="json-children">
      <JsonFormatter v-for="(entry, index) in entries" :key="index" :value="entry.value" :node-key="entry.key" :comma="index < entries.length - 1" :path="path + '-' + index" nested/>
    </span>

    <span class="json-closing" :data-json-row="path + '-close'">
      <span v-for="(token, index) in rows.closing" :key="index" :class="['json-' + token.type]" data-json-token>
        <span v-for="(part, partIndex) in token.parts" :key="partIndex" :class="['json-fragment', {'json-search-match': part.match !== null, 'json-search-current': part.match !== null && part.match === state.selected}]"
              :data-json-match="part.match">{{ part.text }}</span>
      </span>
    </span>
  </span>

  <span v-else :class="[nodeKey === null ? 'json-array-item' : 'json-key-value']" :data-json-row="path + '-value'">
    <span v-for="(token, index) in rows.value" :key="index" :class="['json-' + token.type, {'json-copy-hover': state.copyModifier && state.hovered === token.id, 'json-copy-copied': copied && state.copied === token.id}]" data-json-token
          @mousemove="hoverToken($event, token.id, token.copy)" @mouseleave="state.hovered = null" @click="copyToken($event, token.id, token.copy)">
      <span v-for="(part, partIndex) in token.parts" :key="partIndex" :class="['json-fragment', {'json-search-match': part.match !== null, 'json-search-current': part.match !== null && part.match === state.selected}]"
            :data-json-match="part.match">{{ part.text }}</span>
    </span>
    <span v-if="array" class="json-item-count"><Badge as="span" class="json-item-count-content" variant="secondary" size="xs">0 items</Badge></span>
  </span>
</template>

<style>
@reference "workspace-packages/ui/theme.css";

html,
body {
  min-height: 100%;
  margin: 0;
  overflow: hidden;
  background: transparent !important;
  color: var(--foreground);
}

body,
body * {
  font-family: var(--font-mono);
}

body {
  @apply text-sm;
}

.json-main {
  @apply flex box-border min-h-0 flex-col overflow-hidden isolate;
  height: 100dvh;
  gap: 1ch;
  padding: 1ch;
}

.json-card {
  @apply min-h-0 w-full flex-1 overflow-hidden;
  gap: 1ch;
  padding: 1ch;
}

.json-search {
  @apply w-full shrink-0;
  height: auto;
  gap: 1ch;
  padding: 1ch;
}

.json-search-input {
  height: auto;
  padding: 0;
  font: inherit;
}

.json-search-actions {
  gap: 1ch;
  padding: 0;
}

.json-search-count {
  @apply whitespace-nowrap;
}

.json-search-button {
  width: 3ch;
  height: 3ch;
  padding: 0;
  border-radius: 1ch;
}

.json-content {
  @apply block min-h-0 flex-1 overflow-auto;
}

.json-document {
  --json-indent: 2ch;
  @apply block;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.json-container {
  @apply block space-y-1;
}

.json-collapsible {
  @apply flex cursor-pointer items-center rounded-full transition-colors duration-100;
  gap: 1ch;
  padding-inline: 1ch;
}

.json-collapsible:hover {
  @apply bg-foreground/3;
}

.json-toggle {
  @apply text-foreground-subtle;
}

.json-toggle,
.json-toggle-content {
  @apply inline-flex shrink-0 items-center;
  width: 2ch;
  height: 2ch;
}

.json-item-count {
  @apply inline-flex shrink-0 items-center align-middle select-none;
}

.json-item-count-content {
  @apply text-foreground-subtle text-xs;
  padding-inline: 1ch;
  border-radius: 1ch;
}

.json-separator {
  @apply min-w-0 flex-1;
  padding-inline-end: 1ch;
}

.json-separator-content {
  @apply block border border-border-faint bg-transparent transition-colors duration-100;
}

.json-collapsible:hover .json-separator-content {
  @apply border-border;
}

.json-children {
  @apply block space-y-1;
  margin-inline-start: calc(var(--json-indent) + 1ch);
}

.json-array-item,
.json-key-value,
.json-closing {
  @apply block;
  padding-inline-start: calc(var(--json-indent) * 2);
}

.json-collapsed-preview {
  display: none;
}

.json-collapsed > .json-children,
.json-collapsed > .json-closing {
  display: none;
}

.json-collapsed > .json-collapsible .json-collapsed-preview {
  display: inline;
}

.json-collapsed > .json-collapsible .json-toggle-content {
  transform: rotate(-90deg);
}

.json-opening-bracket,
.json-closing-bracket,
.json-colon,
.json-comma {
  @apply text-foreground-muted;
}

.json-key,
.json-string,
.json-number,
.json-boolean,
.json-null {
  @apply transition-shadow duration-100;
}

.json-key {
  color: var(--json-key);
}

.json-punctuation {
  color: var(--json-punctuation);
}

.json-string {
  color: var(--json-string);
}

.json-number {
  color: var(--json-number);
}

.json-boolean {
  color: var(--json-boolean);
}

.json-null {
  color: var(--json-null);
}

.json-search-match {
  @apply bg-accent/10 text-accent;
  border-radius: 0.25ch;
}

.json-search-current {
  outline: 0.125ch solid var(--accent);
}

.json-copy-hover {
  @apply cursor-pointer bg-accent/10 text-accent ring-2 ring-accent;
  border-radius: 0.25ch;
}

.json-copy-copied {
  @apply cursor-pointer bg-accent/20 text-accent ring-2 ring-accent;
  border-radius: 0.25ch;
}
</style>
