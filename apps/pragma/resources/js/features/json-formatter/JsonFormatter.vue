<script setup lang="ts">
import {ChevronDown, ChevronsDownUp, ChevronsUpDown, ChevronUp, Copy, Download, Focus} from '@lucide/vue'
import {useClipboard} from '@vueuse/core'
import {computed, inject, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, shallowRef} from 'vue'
import type {PropType, Ref, ShallowRef} from 'vue'
import {createSearch} from 'workspace-packages/ui-engines/search'
import type {SearchEngine, SearchItem, SearchState as EngineSearchState} from 'workspace-packages/ui-engines/search'
import {Badge} from 'workspace-packages/ui/badge'
import {Button} from 'workspace-packages/ui/button'
import {Card, CardContent, CardFooter, CardHeader, CardTitle} from 'workspace-packages/ui/card'
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger} from 'workspace-packages/ui/context-menu'
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog'
import {InputGroup, InputGroupAddon, InputGroupInput, InputGroupText} from 'workspace-packages/ui/input-group'
import {Separator} from 'workspace-packages/ui/separator'
import type {FocusSelection, FormatterState, SearchMatch, Token} from '@js/features/json-formatter/types'

const props = defineProps({
  value: {type: null, required: true},
  sourceText: {type: String as PropType<string | null>, default: null},
  nodeKey: {type: String as PropType<string | null>, default: null},
  comma: Boolean,
  nested: Boolean,
  focused: Boolean,
  path: {type: String, default: 'json-root'},
})

// region --- Token Rendering --------------------------------------------------------------------------------------------------------------

// Builds a row's key, punctuation, and value tokens, including copy text and link targets.
function createJsonTokens(key: string | null, type: string, text: string, comma = false, copy?: string): Token[] {
  const tokens: Token[] = []

  if (key !== null) {
    tokens.push(
        {type: 'key', text: JSON.stringify(key), copy: key},
        {type: 'colon', text: ':'},
        {type: 'spacer', text: ' '},
    )
  }

  if (type === 'brackets') {
    tokens.push({type: 'opening-bracket', text: text[0]}, {type: 'closing-bracket', text: text[1]})
  } else {
    tokens.push({type: type, text: text, copy: copy, href: type === 'string' ? getLinkUrl(copy) : undefined})
  }

  if (comma) tokens.push({type: 'comma', text: ','})

  return tokens
}

// Splits tokens into highlighted and plain text using the row's search match ranges.
function createHighlightedTokens(tokens: Token[], rowId: string, state: FormatterState) {
  if (!tokens.length) return []
  const rowRanges = state.rangesByRow.get(rowId) ?? []
  let tokenOffset = 0

  return tokens.map(function (token, tokenIndex) {
    const parts: { text: string; match: number | null }[] = []
    let cursor = 0

    for (const range of rowRanges) {
      const start = Math.max(0, range.start - tokenOffset)
      const end = Math.min(token.text.length, range.end - tokenOffset)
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

    tokenOffset += token.text.length

    return {type: token.type, parts: parts, copy: token.copy, href: token.href, id: rowId + '-' + tokenIndex}
  })
}

// Returns a valid HTTP or HTTPS link target for a string value, if it has one.
function getLinkUrl(value: string | undefined) {
  if (value === undefined || !/^https?:\/\//i.test(value)) {
    return undefined
  }

  try {
    const url = new URL(value)

    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.href
    }
  } catch {
    return undefined
  }
}

// endregion

// region --- Document Search --------------------------------------------------------------------------------------------------------------

// Sets up a document's line numbers, search engine, keyboard shortcuts, and cleanup.
function useJsonDocument(state: FormatterState, tree: Ref<HTMLDivElement | null>, lineDigits: Ref<number>, isActive: () => boolean) {
  const searchInput = ref<HTMLInputElement | null>(null)
  const formattedItems: SearchItem<HTMLElement>[] = []
  let engine: SearchEngine<HTMLElement> | null = null

  // Selects a match, expands its ancestors, and scrolls it into view, wrapping at either end.
  function selectSearchMatch(index: number) {
    if (!state.matches.length) {
      state.selectedMatchIndex = -1

      return
    }

    state.selectedMatchIndex = (index + state.matches.length) % state.matches.length
    let container = state.matches[state.selectedMatchIndex].row.closest<HTMLElement>('.json-container')

    while (container) {
      state.collapsedPaths.delete(container.dataset.jsonNode ?? '')
      container = container.parentElement?.closest<HTMLElement>('.json-container') ?? null
    }

    nextTick(function () {
      tree.value?.querySelector<HTMLElement>('[data-json-match="' + state.selectedMatchIndex + '"]')?.scrollIntoView({block: 'center'})
    })
  }

  // Converts engine results into row highlight ranges and selects the first match.
  function updateSearchResults(snapshot: EngineSearchState<HTMLElement>) {
    state.query = snapshot.query
    const matches: SearchMatch[] = []
    const rangesByRow = new Map<string, SearchMatch[]>()

    for (const result of snapshot.results) {
      const rowRanges: SearchMatch[] = []

      for (const [start, end] of result.matches[0]?.ranges ?? []) {
        const range = {start: start, end: end, index: matches.length, row: result.item.data}
        matches.push(range)
        rowRanges.push(range)
      }

      rangesByRow.set(result.item.id, rowRanges)
    }

    for (const rowId of state.rangesByRow.keys()) {
      if (!rangesByRow.has(rowId)) state.rangesByRow.delete(rowId)
    }

    for (const [rowId, nextRanges] of rangesByRow) {
      const previousRanges = state.rangesByRow.get(rowId)

      if (previousRanges?.length === nextRanges.length && previousRanges.every(function (range, index) {
        return range.start === nextRanges[index].start && range.end === nextRanges[index].end && range.index === nextRanges[index].index
      })) continue

      state.rangesByRow.set(rowId, nextRanges)
    }

    state.matches = matches
    selectSearchMatch(0)
  }

  // Moves the selection forward or backward through the search matches.
  function moveSearchMatch(direction: number) {
    selectSearchMatch(state.selectedMatchIndex + direction)
  }

  // Uses Enter or Shift+Enter in the search input to navigate matches.
  function handleSearchKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.key !== 'Enter') {
      return
    }

    event.preventDefault()
    moveSearchMatch(event.shiftKey ? -1 : 1)
  }

  // Tracks whether Cmd or Ctrl is held for copying tokens in the active document.
  function updateCopyModifier(event: KeyboardEvent) {
    state.copyModifierHeld = isActive() && (event.metaKey || event.ctrlKey)
  }

  // Clears copy highlighting when the window loses focus.
  function resetCopyHover() {
    state.copyModifierHeld = false
    state.hoveredTokenId = null
  }

  // Handles Cmd/Ctrl+F, Escape, and copy modifier tracking for the active document.
  function handleDocumentKeydown(event: KeyboardEvent) {
    updateCopyModifier(event)

    if (!isActive() || event.defaultPrevented || event.isComposing) {
      return
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
      const input = searchInput.value
      if (!input) return
      event.preventDefault()
      input.focus()
      input.select()
    }

    if (event.key === 'Escape') engine?.clearQuery()
  }

  onMounted(function () {
    if (tree.value) {
      tree.value.querySelectorAll<HTMLElement>('[data-json-row]').forEach(function (row, index) {
        row.dataset.jsonLine = String(index + 1)
        const text = Array.from(row.querySelectorAll('[data-json-token]')).map(function (token) {
          return token.textContent ?? ''
        }).join('')

        formattedItems.push({id: row.dataset.jsonRow!, fields: {text: text}, data: row})
      })
      lineDigits.value = String(formattedItems.length).length
      searchInput.value = tree.value.closest('main')?.querySelector<HTMLInputElement>('[data-json-search]') ?? null
    }

    document.addEventListener('keydown', handleDocumentKeydown)
    document.addEventListener('keyup', updateCopyModifier)
    window.addEventListener('blur', resetCopyHover)
  })

  onMounted(function () {
    if (!searchInput.value) return

    engine = createSearch({
      element: searchInput.value,
      config: {
        sources: [{id: 'json', label: 'JSON', type: 'static', items: formattedItems}],
        fields: [{name: 'text'}],
        matchMode: 'literal',
        resultOrder: 'source',
        diacriticSensitiveEnabled: true,
        batchSize: Math.max(1, formattedItems.length),
        onChange: updateSearchResults,
        onError(error) {
          console.error('Could not search JSON:', error)
        },
      },
    })
  })

  onBeforeUnmount(function () {
    engine?.destroy()
    engine = null
    document.removeEventListener('keydown', handleDocumentKeydown)
    document.removeEventListener('keyup', updateCopyModifier)
    window.removeEventListener('blur', resetCopyHover)
  })

  return {
    moveSearchMatch: moveSearchMatch,
    handleSearchKeydown: handleSearchKeydown,
  }
}

// endregion

// region --- JSON Export ------------------------------------------------------------------------------------------------------------------

// Names exports using the current domain and local date.
function createExportFilename() {
  const hostname = window.location.hostname.replace(/^www\./, '')
  const domain = (hostname.split('.')[0] || 'json').replace(/[^a-z0-9-]/gi, '-')
  const date = new Date()
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return domain + '-' + year + '-' + month + '-' + day + '.json'
}

// Downloads a JSON blob and releases its temporary object URL afterward.
function exportJson(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = createExportFilename()
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()

  window.setTimeout(function () {
    URL.revokeObjectURL(url)
  }, 1000)
}

// Formats a byte count as a localized KB or MB label.
function formatByteSize(bytes: number) {
  const megabytes = bytes >= 1024 * 1024
  const divisor = megabytes ? 1024 * 1024 : 1024
  const maximumFractionDigits = bytes < 1024 ? 3 : 2

  return (bytes / divisor).toLocaleString(undefined, {maximumFractionDigits: maximumFractionDigits}) + (megabytes ? ' MB' : ' KB')
}

// Prepares the full document's export, character count, and size statistics.
function createDocumentExport(value: unknown, sourceText: string | null) {
  const source = sourceText ?? JSON.stringify(value, null, 4) ?? 'null'
  const blob = new Blob([source], {type: 'application/json'})
  const transferred = ref('Unavailable')
  let characters = 0

  for (let index = 0; index < source.length; index++) {
    const codePoint = source.codePointAt(index)

    if (codePoint !== undefined && codePoint > 0xffff) {
      index++
    }

    characters++
  }

  // Reads downloaded bytes from navigation timing, identifying cached responses when possible.
  function updateTransferredSize() {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined

    if (!navigation || navigation.responseEnd === 0) return

    if (navigation.transferSize > 0) {
      transferred.value = formatByteSize(navigation.transferSize)
    } else if (navigation.decodedBodySize > 0) {
      transferred.value = 'Cached'
    }
  }

  onMounted(function () {
    updateTransferredSize()

    if (document.readyState !== 'complete') {
      window.addEventListener('load', updateTransferredSize, {once: true})
    }
  })

  onBeforeUnmount(function () {
    window.removeEventListener('load', updateTransferredSize)
  })

  // Exports the original document text preserved in the prepared blob.
  function exportJson() {
    exportJson(blob)
  }

  return {
    size: formatByteSize(blob.size),
    get transferred() {
      return transferred.value
    },
    characters: characters.toLocaleString(),
    exportJson: exportJson,
  }
}

// endregion

// region --- Formatter Context ------------------------------------------------------------------------------------------------------------
const tree = ref<HTMLDivElement | null>(null)
const lineDigits = ref(1)
const inheritedState = props.nested ? inject<FormatterState | null>('json-formatter', null) : null
const state = inheritedState ?? reactive<FormatterState>({
  query: '',
  selectedMatchIndex: -1,
  matches: [],
  rangesByRow: new Map(),
  collapsedPaths: new Set(),
  copyModifierHeld: false,
  hoveredTokenId: null,
  copiedTokenId: null,
})
const inheritedClipboard = props.nested ? inject<ReturnType<typeof useClipboard> | null>('json-clipboard', null) : null
const clipboard = inheritedClipboard ?? useClipboard({legacy: true})
const copied = clipboard.copied
const focusedNode = inject<ShallowRef<FocusSelection | null> | null>('json-focus', null) ?? shallowRef<FocusSelection | null>(null)

if (!props.nested) {
  provide('json-formatter', state)
  provide('json-clipboard', clipboard)
  provide('json-focus', focusedNode)
}

const documentController = props.nested ? null : useJsonDocument(state, tree, lineDigits, function () {
  return props.focused || focusedNode.value === null
})
const documentExport = !props.nested && !props.focused ? createDocumentExport(props.value, props.sourceText) : null

// endregion

// region --- JSON Structure ---------------------------------------------------------------------------------------------------------------
const isArray = Array.isArray(props.value)
const isContainer = props.value !== null && typeof props.value === 'object'
const entries: { key: string | null; value: unknown }[] = []

if (props.nested && isArray) {
  for (const value of props.value) {
    entries.push({key: null, value: value})
  }
} else if (props.nested && isContainer) {
  for (const [key, value] of Object.entries(props.value)) {
    entries.push({key: key, value: value})
  }
}

const hasCollapsibleChildren = entries.some(function (entry) {
  if (entry.value === null || typeof entry.value !== 'object') {
    return false
  }

  if (Array.isArray(entry.value)) {
    return entry.value.length > 0
  }

  return Object.keys(entry.value).length > 0
})
const openingBracket = isArray ? '[' : '{'
const closingBracket = isArray ? ']' : '}'

// endregion

// region --- Token Rows -------------------------------------------------------------------------------------------------------------------
const tokens: { opening: Token[]; value: Token[]; closing: Token[] } = {
  opening: [],
  value: [],
  closing: [],
}

if (props.nested && entries.length) {
  tokens.opening = createJsonTokens(props.nodeKey, 'opening-bracket', openingBracket)
  tokens.closing = createJsonTokens(null, 'closing-bracket', closingBracket, props.comma)
} else if (props.nested) {
  let valueType: string
  let valueText: string
  let copyText: string | undefined

  if (isContainer) {
    valueType = 'brackets'
    valueText = openingBracket + closingBracket
  } else if (props.value === null) {
    valueType = 'null'
    valueText = 'null'
    copyText = 'null'
  } else {
    valueType = typeof props.value
    valueText = JSON.stringify(props.value) ?? String(props.value)
    copyText = String(props.value)
  }

  tokens.value = createJsonTokens(props.nodeKey, valueType, valueText, props.comma, copyText)
}

const rows = computed(function () {
  return {
    opening: createHighlightedTokens(tokens.opening, props.path + '-open', state),
    value: createHighlightedTokens(tokens.value, props.path + '-value', state),
    closing: createHighlightedTokens(tokens.closing, props.path + '-close', state),
  }
})

// endregion

// region --- Collapsing -------------------------------------------------------------------------------------------------------------------

// Toggles this object or array between its expanded and collapsed views.
function toggleCollapsed() {
  if (state.collapsedPaths.has(props.path)) state.collapsedPaths.delete(props.path)
  else state.collapsedPaths.add(props.path)
}

// Collapses or expands every descendant container without changing this node's state.
function setChildrenCollapsed(collapsed: boolean) {

  // Visits nonempty containers recursively and updates their collapse state by path.
  function visitContainer(value: unknown, path: string) {
    if (value === null || typeof value !== 'object') return
    const children = Array.isArray(value) ? value : Object.values(value)
    if (!children.length) return

    if (collapsed) state.collapsedPaths.add(path)
    else state.collapsedPaths.delete(path)

    children.forEach(function (child, index) {
      visitContainer(child, path + '-' + index)
    })
  }

  entries.forEach(function (entry, index) {
    visitContainer(entry.value, props.path + '-' + index)
  })
}

// endregion

// region --- Focus ------------------------------------------------------------------------------------------------------------------------

// Opens this node in the focus dialog, resetting the dialog view for each selection.
function focusNode() {
  state.copyModifierHeld = false
  state.hoveredTokenId = null
  focusedNode.value = {
    value: props.value,
    revision: (focusedNode.value?.revision ?? 0) + 1,
  }
}

// Clears the focused selection when the dialog closes.
function setFocusOpen(open: boolean) {
  if (!open) focusedNode.value = null
}

// Exports only the focused node and its descendants as indented JSON.
function exportFocusedJson() {
  if (!focusedNode.value) return

  const source = JSON.stringify(focusedNode.value.value, null, 4)
  exportJson(new Blob([source], {type: 'application/json'}))
}

// endregion

// region --- Clipboard --------------------------------------------------------------------------------------------------------------------

// Copies this entire node as indented JSON from the context menu.
async function copyNodeValue() {
  state.copiedTokenId = null

  try {
    await clipboard.copy(JSON.stringify(props.value, null, 4))
  } catch (error) {
    console.error('Could not copy JSON value:', error)
  }
}

// Tracks the hovered copyable token and whether Cmd or Ctrl is held.
function hoverToken(event: MouseEvent, id: string, value?: string) {
  state.copyModifierHeld = event.metaKey || event.ctrlKey
  state.hoveredTokenId = value === undefined ? null : id
}

// Copies a key or value on Cmd/Ctrl+click, preventing link navigation and row toggling.
async function copyToken(event: MouseEvent, id: string, value?: string) {
  if (!(event.metaKey || event.ctrlKey) || value === undefined) {
    return
  }

  event.preventDefault()
  event.stopPropagation()

  try {
    await clipboard.copy(value)
    state.copiedTokenId = id
  } catch (error) {
    console.error('Could not copy JSON token:', error)
  }
}

// endregion
</script>

<template>
  <main v-if="documentController" :class="[
      'flex box-border min-h-0 min-w-0 overflow-hidden',
      focused ? 'flex-1' : 'relative h-dvh p-4 isolate ambient-background',
  ]">

    <!-- JSON -->
    <Card class="p-4 h-full min-h-0 min-w-0 flex-1 overflow-hidden">
      <CardHeader class="sr-only">

        <!-- JSON -->
        <CardTitle>JSON</CardTitle>
      </CardHeader>

      <CardContent class="flex min-h-0 flex-1 flex-col gap-4 p-0">
        <div class="flex w-full shrink-0 items-center gap-2">

          <!-- Searchbar -->
          <InputGroup size="sm" class="min-w-0 flex-1">
            <InputGroupInput :id="focused ? 'json-focus-search' : 'json-search'" type="search" :model-value="state.query" placeholder="Search JSON" data-json-search @keydown="documentController.handleSearchKeydown"/>

            <InputGroupAddon align="inline-end">
              <InputGroupText class="whitespace-nowrap text-xs text-foreground-subtle">{{ state.matches.length ? state.matches.length + (state.matches.length === 1 ? ' match' : ' matches') : 'No matches' }}</InputGroupText>
            </InputGroupAddon>
          </InputGroup>

          <!-- Previous match -->
          <Button type="button" variant="secondary" size="icon-sm" class="shrink-0" @click="documentController.moveSearchMatch(-1)">
            <ChevronUp/>
          </Button>

          <!-- Next match -->
          <Button type="button" variant="secondary" size="icon-sm" class="shrink-0" @click="documentController.moveSearchMatch(1)">
            <ChevronDown/>
          </Button>

        </div>

        <div ref="tree" data-json-document :style="{'--json-line-width': lineDigits + 'ch'}"
             class="relative block [--json-indent:4ch] [--json-content-offset:2ch] [overflow-wrap:anywhere] whitespace-pre-wrap min-h-0 flex-1 overflow-auto ps-[calc(var(--json-line-width)_+_2ch)]">
          <JsonFormatter :value="value" nested/>
        </div>
      </CardContent>
    </Card>

    <!-- Document statistics -->
    <Card v-if="documentExport" class="absolute bottom-6 right-6 z-10 gap-0 p-4 max-w-56 w-full">
      <CardHeader class="sr-only">

        <!-- Document statistics -->
        <CardTitle>Document statistics</CardTitle>
      </CardHeader>

      <CardContent class="grid grid-cols-[auto_auto] gap-x-4 gap-y-2 p-0 text-xs">
        <div class="text-foreground-subtle">Size</div>
        <div class="text-right">{{ documentExport.size }}</div>
        <div class="text-foreground-subtle">Transferred</div>
        <div class="text-right">{{ documentExport.transferred }}</div>
        <div class="text-foreground-subtle">Characters</div>
        <div class="text-right">{{ documentExport.characters }}</div>
      </CardContent>

      <CardFooter class="p-0 pt-4">

        <!-- Export JSON -->
        <Button type="button" variant="secondary" size="default" class="w-full" @click="documentExport.exportJson">
          <Download/>
          Export JSON
        </Button>
      </CardFooter>
    </Card>
  </main>

  <div v-else-if="entries.length" class="json-container block space-y-1" :data-json-node="path">

    <!-- Collapsible actions -->
    <ContextMenu>

      <!-- Toggle row -->
      <ContextMenuTrigger as-child>
        <div
            class="group/json flex cursor-pointer items-center rounded-full transition-colors duration-100 gap-[calc(var(--json-content-offset)_-_1ch)] pe-[1ch] hover:text-foreground! hover:[&_*]:text-foreground! [&_*]:transition-colors [&_*]:duration-100"
            :data-json-row="path + '-open'" @click="toggleCollapsed">

          <!-- Toggle (Chevron/Triangle) -->
          <div class="inline-block w-[1ch] shrink-0 -translate-y-[1.25px] select-none text-foreground-subtle">
            {{ state.collapsedPaths.has(path) ? '▸' : '▾' }}
          </div>

          <div class="whitespace-pre">
            <div
                v-for="(token, index) in rows.opening"
                :key="index"
                data-json-token
                :class="[
                    'inline',
                    'json-' + token.type,
                    { 'text-foreground-subtle': ['opening-bracket', 'closing-bracket', 'colon', 'comma'].includes(token.type), 'transition-shadow duration-100': token.copy !== undefined },
                    copied && state.copiedTokenId === token.id ? 'cursor-pointer bg-accent/20 text-accent! ring-2 ring-accent rounded-[0.25ch]' : state.copyModifierHeld && state.hoveredTokenId === token.id ? 'cursor-pointer bg-accent/10 text-accent! ring-2 ring-accent rounded-[0.25ch]' : '',
                ]"
                @mousemove="hoverToken($event, token.id, token.copy)"
                @mouseleave="state.hoveredTokenId = null"
                @click="copyToken($event, token.id, token.copy)">
              <div
                  v-for="(part, partIndex) in token.parts"
                  :key="partIndex"
                  :class="[
                      'inline',
                      { 'bg-accent/10 text-accent rounded-[0.25ch]': part.match !== null, 'outline-[0.125ch] outline-solid outline-accent': part.match !== null && part.match === state.selectedMatchIndex },
                  ]"
                  :data-json-match="part.match">
                {{ part.text }}
              </div>
            </div>
            <div v-show="state.collapsedPaths.has(path)" class="inline text-foreground-subtle">
              …
              <div class="json-closing-bracket inline text-foreground-subtle">{{ closingBracket }}</div>
              <div v-if="comma" class="json-comma inline text-foreground-subtle">,</div>
            </div>
          </div>

          <div class="inline-flex shrink-0 items-center align-middle select-none">
            <div class="text-foreground-subtle text-xs px-[1ch] rounded-[1ch]">
              {{ entries.length }} {{ entries.length === 1 ? 'item' : 'items' }}
            </div>
          </div>

          <div class="min-w-0 flex-1 pe-[1ch]">

            <!-- Separator -->
            <Separator class="block border border-border-faint bg-transparent transition-colors duration-100 group-hover/json:border-border"/>
          </div>
        </div>
      </ContextMenuTrigger>

      <ContextMenuContent>

        <!-- Focus -->
        <ContextMenuItem @select="focusNode">
          <Focus/>
          Focus
        </ContextMenuItem>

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
        <ContextMenuItem @select="copyNodeValue">
          <Copy/>
          Copy to Clipboard
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>

    <div v-show="!state.collapsedPaths.has(path)" class="grid grid-cols-[calc(var(--json-content-offset)_+_0.5ch)_0_minmax(0,1fr)]">

      <!-- Separator -->
      <Separator as="div" orientation="vertical" class="col-start-2 row-start-1 -translate-x-1/2 border border-border-faint bg-transparent"/>
      <div class="col-span-full col-start-1 row-start-1 block space-y-1 ps-[var(--json-indent)]">
        <JsonFormatter v-for="(entry, index) in entries" :key="index" :value="entry.value" :node-key="entry.key" :comma="index < entries.length - 1" :path="path + '-' + index" nested/>
      </div>
    </div>

    <div v-show="!state.collapsedPaths.has(path)" class="block ps-[var(--json-content-offset)]" :data-json-row="path + '-close'">
      <div
          v-for="(token, index) in rows.closing"
          :key="index"
          data-json-token
          :class="[
              'inline',
              'text-foreground-muted',
              'json-' + token.type,
          ]">
        <div
            v-for="(part, partIndex) in token.parts"
            :key="partIndex"
            :class="[
                'inline',
                { 'bg-accent/10 text-accent rounded-[0.25ch]': part.match !== null, 'outline-[0.125ch] outline-solid outline-accent': part.match !== null && part.match === state.selectedMatchIndex },
            ]"
            :data-json-match="part.match">
          {{ part.text }}
        </div>
      </div>
    </div>
  </div>

  <div v-else class="block ps-[var(--json-content-offset)]" :data-json-row="path + '-value'">
    <component
        v-for="(token, index) in rows.value"
        :is="token.href ? 'a' : 'div'"
        :key="index"
        :href="state.copyModifierHeld ? undefined : token.href"
        data-json-token
        :class="[
            'inline',
            'json-' + token.type,
            { 'hover:underline': token.href && !state.copyModifierHeld },
            { 'text-foreground-muted': ['opening-bracket', 'closing-bracket', 'colon', 'comma'].includes(token.type), 'transition-shadow duration-100': token.copy !== undefined },
            copied && state.copiedTokenId === token.id ? 'cursor-pointer bg-accent/20 text-accent! ring-2 ring-accent rounded-[0.25ch]' : state.copyModifierHeld && state.hoveredTokenId === token.id ? 'cursor-pointer bg-accent/10 text-accent! ring-2 ring-accent rounded-[0.25ch]' : '',
        ]"
        @mousemove="hoverToken($event, token.id, token.copy)"
        @mouseleave="state.hoveredTokenId = null"
        @click="copyToken($event, token.id, token.copy)"
        @auxclick="copyToken($event, token.id, token.copy)">
      <div
          v-for="(part, partIndex) in token.parts"
          :key="partIndex"
          :class="[
              'inline',
              { 'bg-accent/10 text-accent rounded-[0.25ch]': part.match !== null, 'outline-[0.125ch] outline-solid outline-accent': part.match !== null && part.match === state.selectedMatchIndex },
          ]"
          :data-json-match="part.match">
        {{ part.text }}
      </div>
    </component>
    <div v-if="isArray" class="inline-flex shrink-0 items-center align-middle select-none">

      <!-- 0 items -->
      <Badge as="div" class="text-foreground-subtle text-xs px-[1ch] rounded-[1ch]" variant="secondary" size="xs">
        0 items
      </Badge>
    </div>
  </div>

  <!-- Focus -->
  <Dialog
    v-if="!nested && !focused"
    :open="focusedNode !== null"
    :dismissible="true"
    :processing="false"
    @update:open="setFocusOpen">
    <DialogContent :show-close-button="false" class="flex h-[80dvh] min-h-0 max-w-7xl flex-col overflow-hidden sm:max-w-5xl">
      <DialogHeader class="sr-only">

        <!-- Focus -->
        <DialogTitle>Focus</DialogTitle>

        <!-- Selected JSON object or array -->
        <DialogDescription>Selected JSON object or array</DialogDescription>
      </DialogHeader>

      <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
        <JsonFormatter v-if="focusedNode" :key="focusedNode.revision" :value="focusedNode.value" focused/>
      </div>

      <DialogFooter class="shrink-0 flex-row justify-between sm:justify-between">

        <!-- Export JSON -->
        <Button type="button" variant="secondary" size="default" @click="exportFocusedJson">
          <Download/>
          Export JSON
        </Button>

        <!-- Close -->
        <DialogClose as-child>

          <!-- Close -->
          <Button type="button" variant="outline" size="default">
            Close
          </Button>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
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
