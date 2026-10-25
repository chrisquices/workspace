<script lang="ts">
import {ChevronDown, ChevronsDownUp, ChevronsUpDown, ChevronUp, Copy} from '@lucide/vue'
import {useClipboard} from '@vueuse/core'
import {computed, defineComponent, inject, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref} from 'vue'
import {createSearch} from 'workspace-packages/ui-engines/search'
import type {SearchEngine, SearchItem, SearchState as EngineSearchState} from 'workspace-packages/ui-engines/search'
import {Badge} from 'workspace-packages/ui/badge'
import {Button} from 'workspace-packages/ui/button'
import {Card} from 'workspace-packages/ui/card'
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger} from 'workspace-packages/ui/context-menu'
import {Input} from 'workspace-packages/ui/input'
import {Separator} from 'workspace-packages/ui/separator'
import {Sidebar, SidebarContent} from 'workspace-packages/ui/sidebar'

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
    tokens.push({type: type, text: text, copy: copy})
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

      if (start > cursor) {
        parts.push({text: token.text.slice(cursor, start), match: null})
      }

      parts.push({text: token.text.slice(start, end), match: range.index})
      cursor = end
    }

    if (cursor < token.text.length) {
      parts.push({text: token.text.slice(cursor), match: null})
    }

    offset += token.text.length

    return {type: token.type, parts: parts, copy: token.copy, id: row + '-' + index}
  })
}

export default defineComponent({
  name: 'JsonFormatter',
  components: {
    Badge: Badge,
    Button: Button,
    Card: Card,
    ChevronDown: ChevronDown,
    ChevronsDownUp: ChevronsDownUp,
    ChevronsUpDown: ChevronsUpDown,
    ChevronUp: ChevronUp,
    ContextMenu: ContextMenu,
    ContextMenuContent: ContextMenuContent,
    ContextMenuItem: ContextMenuItem,
    ContextMenuTrigger: ContextMenuTrigger,
    Copy: Copy,
    Input: Input,
    Separator: Separator,
    Sidebar: Sidebar,
    SidebarContent: SidebarContent
  },
  props: {
    value: {type: null, required: true},
    nodeKey: {type: String, default: null},
    comma: Boolean,
    nested: Boolean,
    path: {type: String, default: 'json-root'},
  },
  setup(props) {
    const tree = ref<HTMLSpanElement | null>(null)
    const lineDigits = ref(1)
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
      return {key: null, value: value}
    }) : object ? Object.entries(props.value).map(function ([key, value]) {
      return {key: key, value: value}
    }) : []
    const hasCollapsibleChildren = entries.some(function (entry) {
      return entry.value !== null && typeof entry.value === 'object' && Object.keys(entry.value).length > 0
    })
    const [open, close] = array ? ['[', ']'] : ['{', '}']
    const type = object ? 'brackets' : props.value === null ? 'null' : typeof props.value
    const text = object ? open + close : JSON.stringify(props.value) ?? String(props.value)
    const tokens = {
      opening: jsonTokens(props.nodeKey, 'opening-bracket', open),
      value: jsonTokens(props.nodeKey, type, text, props.comma, object ? undefined : String(props.value)),
      closing: jsonTokens(null, 'closing-bracket', close, props.comma),
    }
    const rows = computed(function () {
      return {
        opening: jsonParts(tokens.opening, props.path + '-open', state),
        value: jsonParts(tokens.value, props.path + '-value', state),
        closing: jsonParts(tokens.closing, props.path + '-close', state),
      }
    })
    function toggle(path: string) {
      if (state.collapsed.has(path)) state.collapsed.delete(path)
      else state.collapsed.add(path)
    }

    function setChildrenCollapsed(collapsed: boolean) {
      function visit(value: unknown, path: string) {
        if (value === null || typeof value !== 'object') return
        const children = Object.values(value)
        if (!children.length) return

        if (collapsed) state.collapsed.add(path)
        else state.collapsed.delete(path)

        children.forEach(function (child, index) {
          visit(child, path + '-' + index)
        })
      }

      entries.forEach(function (entry, index) {
        visit(entry.value, props.path + '-' + index)
      })
    }

    async function copyValue() {
      state.copied = null

      try {
        await clipboard.copy(JSON.stringify(props.value, null, 4))
      } catch (error) {
        console.error('Could not copy JSON value:', error)
      }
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

    function renderSearch(snapshot: EngineSearchState<HTMLElement>) {
      state.query = snapshot.query
      const matches: SearchMatch[] = []
      const ranges = new Map<string, SearchMatch[]>()

      for (const result of snapshot.results) {
        const rowRanges: SearchMatch[] = []

        for (const [start, end] of result.matches[0]?.ranges ?? []) {
          const range = {start: start, end: end, index: matches.length, row: result.item.data}
          matches.push(range)
          rowRanges.push(range)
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
      if (!(event.metaKey || event.ctrlKey) || value === undefined) {
        return
      }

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
        const input = document.querySelector<HTMLInputElement>('[data-json-search]')
        if (!input) return
        event.preventDefault()
        input.focus()
        input.select()
      }

      if (event.key === 'Escape') search('')
    }

    if (!props.nested) {
      onMounted(function () {
        if (tree.value) {
          formattedItems = Array.from(tree.value.querySelectorAll<HTMLElement>('[data-json-row]')).map(function (row, index) {
            row.dataset.jsonLine = String(index + 1)
            const text = Array.from(row.querySelectorAll('[data-json-token]')).map(function (token) {
              return token.textContent ?? ''
            }).join('')

            return {id: row.dataset.jsonRow!, fields: {text: text}, data: row}
          })
          lineDigits.value = String(formattedItems.length).length
          const input = tree.value.closest('main')?.querySelector<HTMLInputElement>('[data-json-search]')

          if (input) {
            engine = createSearch({
              element: input,
              config: {
                sources: [{id: 'json', label: 'JSON', type: 'static', items: formattedItems}],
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
        }

        document.addEventListener('keydown', shortcut)
        document.addEventListener('keyup', updateModifier)
        window.addEventListener('blur', resetHover)
      })
      onBeforeUnmount(function () {
        void engine?.destroy()
        engine = null
        document.removeEventListener('keydown', shortcut)
        document.removeEventListener('keyup', updateModifier)
        window.removeEventListener('blur', resetHover)
      })
    }

    return {
      tree: tree,
      lineDigits: lineDigits,
      state: state,
      array: array,
      entries: entries,
      hasCollapsibleChildren: hasCollapsibleChildren,
      close: close,
      rows: rows,
      toggle: toggle,
      setChildrenCollapsed: setChildrenCollapsed,
      copyValue: copyValue,
      search: search,
      move: move,
      copied: copied,
      hoverToken: hoverToken,
      copyToken: copyToken
    }
  },
})
</script>

<template>
  <main v-if="!nested" class="flex box-border h-dvh min-h-0 overflow-hidden isolate ambient-background">

    <!-- Sidebar -->
    <Sidebar class="shrink-0 bg-transparent select-none" collapsible="none">
      <SidebarContent class="p-4 gap-2">

        <div class="flex items-center gap-2">

          <!-- Searchbar -->
          <Input
              type="search"
              size="sm"
              :model-value="state.query"
              placeholder="Search JSON"
              data-json-search
              class="grow"
              @keydown.enter.prevent="move($event.shiftKey ? -1 : 1)"/>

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
    <div class="p-2 pl-0 grow min-h-0 min-w-0 overflow-hidden h-full">
      <Card class="p-4 pl-2 h-full min-h-0 overflow-hidden">
        <div ref="tree" data-json-document :style="{'--json-line-width': lineDigits + 'ch'}" class="relative block [--json-indent:4ch] [--json-content-offset:2ch] [overflow-wrap:anywhere] whitespace-pre-wrap min-h-0 flex-1 overflow-auto ps-[calc(var(--json-line-width)_+_2ch)]">
          <JsonFormatter :value="value" nested/>
        </div>
      </Card>
    </div>
  </main>

  <span v-else-if="entries.length" class="json-container block space-y-1" :data-json-node="path">

    <!-- Collapsible actions -->
    <ContextMenu>

      <!-- Toggle row -->
      <ContextMenuTrigger as-child>
        <div class="group/json flex cursor-pointer items-center rounded-full transition-colors duration-100 gap-[calc(var(--json-content-offset)_-_1ch)] pe-[1ch] hover:text-foreground! hover:[&_*]:text-foreground! [&_*]:transition-colors [&_*]:duration-100" :data-json-row="path + '-open'" @click="toggle(path)">

          <!-- Toggle (Chevron/Triangle) -->
          <div class="inline-block w-[1ch] shrink-0 -translate-y-[1.25px] select-none text-foreground-subtle">
            {{ state.collapsed.has(path) ? '▸' : '▾' }}
          </div>

          <div class="whitespace-pre">
            <div v-for="(token, index) in rows.opening"
                  class="inline"
                  data-json-token
                  :key="index"
                  :class="[
                    'json-' + token.type,
                    {
                      'text-foreground-subtle': ['opening-bracket', 'closing-bracket', 'colon', 'comma'].includes(token.type),
                      'transition-shadow duration-100': token.copy !== undefined
                    },
                    (copied && state.copied === token.id)
                      ? 'cursor-pointer bg-accent/20 text-accent! ring-2 ring-accent rounded-[0.25ch]'
                      : (state.copyModifier && state.hovered === token.id)
                        ? 'cursor-pointer bg-accent/10 text-accent! ring-2 ring-accent rounded-[0.25ch]'
                        : '',
                  ]"
                  @mousemove="hoverToken($event, token.id, token.copy)"
                  @mouseleave="state.hovered = null"
                  @click="copyToken($event, token.id, token.copy)">
              <div v-for="(part, partIndex) in token.parts"
                    class="inline"
                    :key="partIndex"
                    :class="[
                        {
                          'bg-accent/10 text-accent rounded-[0.25ch]': part.match !== null,
                          'outline-[0.125ch] outline-solid outline-accent': part.match !== null && part.match === state.selected
                        }
                    ]"
                    :data-json-match="part.match">
                {{ part.text }}
              </div>
            </div>
            <div v-show="state.collapsed.has(path)" class="inline text-foreground-subtle">
              …
              <div class="json-closing-bracket inline text-foreground-subtle">{{ close }}</div>
              <div v-if="comma" class="json-comma inline text-foreground-subtle">,</div>
            </div>
          </div>

          <div class="inline-flex shrink-0 items-center align-middle select-none">
            <div class="text-foreground-subtle text-xs px-[1ch] rounded-[1ch]">
              {{ entries.length }} {{ entries.length === 1 ? 'item' : 'items' }}
            </div>
          </div>

          <div class="min-w-0 flex-1 pe-[1ch]">
            <Separator class="block border border-border-faint bg-transparent transition-colors duration-100 group-hover/json:border-border"/>
          </div>
        </div>
      </ContextMenuTrigger>

      <ContextMenuContent>

        <!-- Collapse children -->
        <ContextMenuItem v-if="hasCollapsibleChildren" @select="setChildrenCollapsed(true)">
          <ChevronsDownUp/>
          Collapse Children
        </ContextMenuItem>

        <!-- Expand children -->
        <ContextMenuItem v-if="hasCollapsibleChildren" @select="setChildrenCollapsed(false)">
          <ChevronsUpDown/>
          Expand Children
        </ContextMenuItem>

        <!-- Copy selected value -->
        <ContextMenuItem @select="copyValue">
          <Copy/>
          Copy to Clipboard
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>

    <span v-show="!state.collapsed.has(path)" class="grid grid-cols-[calc(var(--json-content-offset)_+_0.5ch)_0_minmax(0,1fr)]">
      <Separator as="span" orientation="vertical" class="col-start-2 row-start-1 -translate-x-1/2 border border-border-faint bg-transparent"/>
      <span class="col-span-full col-start-1 row-start-1 block space-y-1 ps-[var(--json-indent)]">
        <JsonFormatter v-for="(entry, index) in entries" :key="index" :value="entry.value" :node-key="entry.key" :comma="index < entries.length - 1" :path="path + '-' + index" nested/>
      </span>
    </span>

    <span v-show="!state.collapsed.has(path)" class="block ps-[var(--json-content-offset)]" :data-json-row="path + '-close'">
      <span v-for="(token, index) in rows.closing" :key="index" :class="[
          'text-foreground-muted',
          'json-' + token.type,
      ]" data-json-token>
        <span v-for="(part, partIndex) in token.parts" :key="partIndex" :class="[{'bg-accent/10 text-accent rounded-[0.25ch]': part.match !== null, 'outline-[0.125ch] outline-solid outline-accent': part.match !== null && part.match === state.selected}]"
              :data-json-match="part.match">
          {{ part.text }}
        </span>
      </span>
    </span>
  </span>

  <span v-else class="block ps-[var(--json-content-offset)]" :data-json-row="path + '-value'">
    <span v-for="(token, index) in rows.value" :key="index" :class="[
        'json-' + token.type,
        {'text-foreground-muted': ['opening-bracket', 'closing-bracket', 'colon', 'comma'].includes(token.type), 'transition-shadow duration-100': token.copy !== undefined},
        copied && state.copied === token.id ? 'cursor-pointer bg-accent/20 text-accent! ring-2 ring-accent rounded-[0.25ch]' : state.copyModifier && state.hovered === token.id ? 'cursor-pointer bg-accent/10 text-accent! ring-2 ring-accent rounded-[0.25ch]' : '',
    ]" data-json-token
          @mousemove="hoverToken($event, token.id, token.copy)" @mouseleave="state.hovered = null" @click="copyToken($event, token.id, token.copy)">
      <span v-for="(part, partIndex) in token.parts" :key="partIndex" :class="[{'bg-accent/10 text-accent rounded-[0.25ch]': part.match !== null, 'outline-[0.125ch] outline-solid outline-accent': part.match !== null && part.match === state.selected}]"
            :data-json-match="part.match">
        {{ part.text }}
      </span>
    </span>
    <span v-if="array" class="inline-flex shrink-0 items-center align-middle select-none">

    <!-- 0 items -->
    <Badge as="span" class="text-foreground-subtle text-xs px-[1ch] rounded-[1ch]" variant="secondary" size="xs">
        0 items
    </Badge>
    </span>
  </span>
</template>

<style>
@reference "workspace-packages/ui/theme.css";

[data-json-document] [data-json-line]::before {
  @apply pointer-events-none absolute left-0 select-none text-right text-foreground-subtle;
  content: attr(data-json-line);
  width: var(--json-line-width);
}

html:has(> body[data-json-formatter='formatted']),
body[data-json-formatter='formatted'] {
  min-height: 100%;
  margin: 0;
  overflow: hidden;
  background: transparent !important;
  color: var(--foreground);
}

body[data-json-formatter='formatted'],
body[data-json-formatter='formatted'] * {
  font-family: var(--font-mono);
}

.json-key {
  color: var(--json-key);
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

</style>
