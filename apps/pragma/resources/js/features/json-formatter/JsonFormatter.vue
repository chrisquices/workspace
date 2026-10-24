<script lang="ts">
import {ChevronDown, ChevronUp} from '@lucide/vue'
import {useClipboard} from '@vueuse/core'
import {computed, defineComponent, inject, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch} from 'vue'
import {createSearch} from 'workspace-packages/ui-engines/search'
import type {SearchEngine, SearchItem, SearchState as EngineSearchState} from 'workspace-packages/ui-engines/search'
import {Badge} from 'workspace-packages/ui/badge'
import {Button} from 'workspace-packages/ui/button'
import {Card} from 'workspace-packages/ui/card'
import {Input} from 'workspace-packages/ui/input'
import {Separator} from 'workspace-packages/ui/separator'
import {Sidebar, SidebarContent, SidebarHeader} from 'workspace-packages/ui/sidebar'
import {Tabs, TabsContent, TabsList, TabsTrigger} from 'workspace-packages/ui/tabs'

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
  components: {Badge, Button, Card, ChevronDown, ChevronUp, Input, Separator, Sidebar, SidebarContent, SidebarHeader, Tabs, TabsContent, TabsList, TabsTrigger},
  props: {
    value: {type: null, required: true},
    source: {type: String, default: ''},
    nodeKey: {type: String, default: null},
    comma: Boolean,
    nested: Boolean,
    path: {type: String, default: 'json-root'},
  },
  setup(props) {
    const tree = ref<HTMLSpanElement | null>(null)
    const raw = ref<HTMLSpanElement | null>(null)
    const mode = ref('formatted')
    let formattedItems: SearchItem<HTMLElement>[] = []
    let engine: SearchEngine<HTMLElement> | null = null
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
    const rawParts = computed(function () {
      return jsonParts([{type: 'raw', text: props.source}], 'json-raw', state)[0].parts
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
        const content = mode.value === 'raw' ? raw.value : tree.value
        content?.querySelector<HTMLElement>('[data-json-match="' + state.selected + '"]')?.scrollIntoView({block: 'center'})
      })
    }

    function renderSearch(snapshot: EngineSearchState<HTMLElement>) {
      state.query = snapshot.query
      const matches: SearchMatch[] = []
      const ranges = new Map<string, SearchMatch[]>()
      for (const result of snapshot.results) {
        const rowRanges: SearchMatch[] = []
        for (const match of result.matches) {
          for (const [start, end] of match.ranges) {
            const range = {start, end, index: matches.length, row: result.item.data}
            matches.push(range)
            rowRanges.push(range)
          }
        }
        ranges.set(result.item.id, rowRanges)
      }
      for (const row of state.ranges.keys()) {
        if (!ranges.has(row)) state.ranges.delete(row)
      }
      for (const [row, next] of ranges) {
        const previous = state.ranges.get(row)
        if (previous?.length === next.length && previous.every(function (range, index) {
          return range.start === next[index].start && range.end === next[index].end && range.index === next[index].index
        })) continue
        state.ranges.set(row, next)
      }
      state.matches = matches
      select(0)
    }

    function search(value: string | number) {
      if (engine) engine.config.query = String(value)
    }

    function searchItems() {
      return mode.value === 'raw' && raw.value
          ? [{id: 'json-raw', fields: {text: props.source}, data: raw.value}]
          : formattedItems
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
        const input = tree.value?.closest('.json-main')?.querySelector<HTMLInputElement>('.json-search-input')
        if (input && tree.value) {
          formattedItems = Array.from(tree.value.querySelectorAll<HTMLElement>('[data-json-row]')).map(function (row) {
            const text = Array.from(row.querySelectorAll('[data-json-token]')).map(function (token) {
              return token.textContent ?? ''
            }).join('')
            return {id: row.dataset.jsonRow!, fields: {text}, data: row}
          })
          engine = createSearch({
            element: input,
            config: {
              sources: [{id: 'json', label: 'JSON', type: 'static', items: searchItems()}],
              fields: [{name: 'text'}],
              matchMode: 'literal',
              resultOrder: 'source',
              diacriticSensitiveEnabled: true,
              batchSize: Math.max(1, formattedItems.length),
              onChange: renderSearch,
              onError(error) {
                console.error('Could not search JSON:', error)
              },
            },
          })
        }
        document.addEventListener('keydown', shortcut)
        document.addEventListener('keyup', updateModifier)
        window.addEventListener('blur', resetHover)
      })
      watch(mode, function () {
        if (engine) engine.config.sources = [{id: 'json', label: 'JSON', type: 'static', items: searchItems()}]
      })
      onBeforeUnmount(function () {
        void engine?.destroy()
        engine = null
        document.removeEventListener('keydown', shortcut)
        document.removeEventListener('keyup', updateModifier)
        window.removeEventListener('blur', resetHover)
      })
    }

    return {tree, raw, mode, rawParts, state, array, entries, close, rows, toggle, search, move, copied, hoverToken, copyToken}
  },
})
</script>

<template>
  <main v-if="!nested" class="flex box-border h-dvh min-h-0 overflow-hidden isolate ambient-background">

    <!-- Sidebar -->
    <Sidebar class="shrink bg-transparent" collapsible="none">
      <SidebarContent class="p-4 gap-2">

        <div class="flex items-center gap-2">

          <!-- Searchbar -->
          <Input class="grow" size="sm" type="search" placeholder="Search JSON" :model-value="state.query" @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)"/>

          <!-- Previous match -->
          <Button type="button" variant="secondary" size="icon-sm" class="shrink-0" @click="move(-1)">
            <ChevronUp/>
          </Button>

          <!-- Next match -->
          <Button type="button" variant="secondary" size="icon-sm" class="shrink-0" @click="move(1)">
            <ChevronDown/>
          </Button>
        </div>

        <!-- Matches found -->
        <div class="text-xs text-foreground-subtle pl-2">
          {{ state.matches.length ? state.matches.length + (state.matches.length === 1 ? ' match' : ' matches') : 'No matches' }}
        </div>
      </SidebarContent>

    </Sidebar>

    <!-- Content -->
    <div class="p-2 grow min-h-0 min-w-0 overflow-hidden h-full">
      <Card class="p-4 pl-2 h-full min-h-0 overflow-hidden">
        <div ref="tree" class="json-document min-h-0 flex-1 overflow-auto">
          <JsonFormatter :value="value" nested/>
        </div>
      </Card>
    </div>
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
  height: 100dvh;
}

.json-layout {
  @apply min-h-0 flex-1 flex-row;
  gap: 1ch;
}

.json-sidebar {
  @apply min-h-0 shrink-0 bg-transparent;
}

.json-sidebar-header {
  height: auto;
  padding: 0;
}

.json-sidebar-content {
  padding: 0;
}

.json-tabs-list {
  @apply w-full;
}

.json-card {
  @apply min-h-0 min-w-0 flex-1 overflow-hidden;
}

.json-search {
  @apply w-full shrink-0;
}

.json-search-input {
  @apply min-w-0;
  font: inherit;
}

.json-search-toolbar {
  @apply flex w-full items-center justify-between;
  gap: 1ch;
}

.json-search-actions {
  @apply flex items-center;
  gap: 1ch;
}

.json-search-count {
  @apply whitespace-nowrap text-foreground-muted;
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

.json-raw {
  @apply block;
  white-space: pre;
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
.json-collapsed-preview,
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
