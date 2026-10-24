import {ChevronDown} from '@lucide/vue'
import {h, render, type Component} from 'vue'
import {Badge} from 'workspace-packages/ui/badge'
import {Separator} from 'workspace-packages/ui/separator'

type Match = HTMLSpanElement[]

function jsonSpan(part: string, ...children: (Node | string)[]) {
  const element = document.createElement('span')

  element.className = `json-${part}`
  element.append(...children)

  if (['collapsible', 'key-value', 'array-item', 'closing-bracket'].includes(part)) {
    element.dataset.jsonRow = ''
  }

  return element
}

function token(type: string, text: string) {
  const element = jsonSpan(type, text)

  element.dataset.jsonToken = ''

  return element
}

function component(part: string, view: Component, props = {}, text?: string) {
  const element = jsonSpan(part)

  render(h(view, {...props, class: `json-${part}-content`}, text === undefined ? undefined : function () {
    return text
  }), element)

  return element
}

function appendKey(element: HTMLElement, key: string | null) {
  if (key !== null) {
    element.append(token('key', JSON.stringify(key)), token('colon', ':'), token('spacer', ' '))
  }
}

function itemCount(count: number) {
  return component('item-count', Badge, {as: 'span', variant: 'secondary', size: 'xs'}, `${count} ${count === 1 ? 'item' : 'items'}`)
}

function renderValue(value: unknown, key: string | null = null, comma = false): HTMLSpanElement {
  const isArray = Array.isArray(value)
  const isObject = value !== null && typeof value === 'object'
  const entries: [string | null, unknown][] = isArray ? value.map(function (item): [null, unknown] {
    return [null, item]
  }) : isObject ? Object.entries(value) : []
  const [open, close] = isArray ? ['[', ']'] : ['{', '}']

  if (!isObject || entries.length === 0) {
    const row = jsonSpan(key === null ? 'array-item' : 'key-value')
    const type = isObject ? 'punctuation' : value === null ? 'null' : typeof value
    const text = isObject ? open + close : JSON.stringify(value) ?? String(value)

    appendKey(row, key)
    row.append(jsonSpan('value', token(type, text)))
    if (comma) row.append(token('comma', ','))
    if (isArray) row.append(itemCount(0))

    return row
  }

  const container = jsonSpan('container')
  const opening = jsonSpan('opening-bracket')
  const preview = jsonSpan('collapsed-preview', `… ${close}${comma ? ',' : ''}`)
  const children = jsonSpan('children')
  const closing = jsonSpan('closing-bracket', token('punctuation', close))

  appendKey(opening, key)
  opening.append(token('punctuation', open), preview)
  container.append(jsonSpan('collapsible',
    component('toggle', ChevronDown),
    opening,
    itemCount(entries.length),
    component('separator', Separator, {as: 'span'}),
  ))

  entries.forEach(function ([childKey, childValue], index) {
    children.append(renderValue(childValue, childKey, index < entries.length - 1))
  })

  if (comma) closing.append(token('comma', ','))
  container.append(children, closing)

  return container
}

export function parseJson(source: string): {value: unknown} | null {
  try {
    return {value: JSON.parse(source)}
  } catch {
    return null
  }
}

export function renderJson(value: unknown) {
  const output = jsonSpan('document', renderValue(value))

  output.addEventListener('click', function (event) {
    const toggle = (event.target as Element).closest('.json-collapsible')

    toggle?.parentElement?.classList.toggle('json-collapsed')
  })

  return output
}

export function searchJson(root: HTMLElement, query: string): Match[] {
  root.querySelectorAll('.json-search-match').forEach(function (match) {
    match.replaceWith(document.createTextNode(match.textContent ?? ''))
  })

  const matches: Match[] = []
  const text = query.trim()
  if (text === '') return matches

  const expression = new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')

  root.querySelectorAll('[data-json-row]').forEach(function (row) {
    const tokens = Array.from(row.querySelectorAll('[data-json-token]'))
    const source = tokens.map(function (element) {
      return element.textContent ?? ''
    }).join('')
    const ranges = Array.from(source.matchAll(expression), function (match) {
      return {start: match.index, end: match.index + match[0].length, highlights: [] as Match}
    })
    let offset = 0

    tokens.forEach(function (element) {
      const value = element.textContent ?? ''
      const parts: (Node | string)[] = []
      let cursor = 0

      ranges.forEach(function (range) {
        const start = Math.max(0, range.start - offset)
        const end = Math.min(value.length, range.end - offset)
        if (start >= end) return

        const highlight = jsonSpan('search-match', value.slice(start, end))

        parts.push(value.slice(cursor, start), highlight)
        range.highlights.push(highlight)
        cursor = end
      })

      if (parts.length) element.replaceChildren(...parts, value.slice(cursor))
      offset += value.length
    })

    ranges.forEach(function (range) {
      matches.push(range.highlights)
    })
  })

  return matches
}

export function selectJsonMatch(matches: Match[], index: number) {
  if (matches.length === 0) return -1

  const selected = (index + matches.length) % matches.length

  matches.forEach(function (match, matchIndex) {
    match.forEach(function (element) {
      element.classList.toggle('json-search-current', matchIndex === selected)
    })
  })

  const target = matches[selected][0]
  let container = target.closest('.json-container')

  while (container) {
    container.classList.remove('json-collapsed')
    container = container.parentElement?.closest('.json-container') ?? null
  }

  target.scrollIntoView({block: 'center'})

  return selected
}
