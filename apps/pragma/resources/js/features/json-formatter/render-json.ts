import {ChevronDown} from '@lucide/vue'
import {h, render} from 'vue'
import {Badge} from 'workspace-packages/ui/badge'
import {Separator} from 'workspace-packages/ui/separator'

function appendToken(parent: HTMLElement, value: string, className: string) {
  const token = document.createElement('span')

  token.className = className
  token.textContent = value
  parent.append(token)
}

function appendArrayCount(parent: HTMLElement, count: number) {
  const badge = document.createElement('span')

  badge.className = 'inline-flex shrink-0 items-center align-middle select-none'
  render(h(Badge, {
    variant: 'secondary',
    size: 'xs',
  }, function renderItemCount() {
    return `${count} ${count === 1 ? 'item' : 'items'}`
  }), badge)
  parent.append(badge)
}

function appendContainer(
  parent: HTMLElement,
  value: object | unknown[],
  openingToken: string,
  closingToken: string,
  trailingComma: boolean,
) {
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  const separator = document.createElement('span')
  const toggleIcon = document.createElement('span')
  const collapsedPreview = document.createElement('span')
  const children = document.createElement('div')
  const closing = document.createElement('div')
  const entries = Array.isArray(value) ? value.map((item) => [null, item] as const) : Object.entries(value)

  details.className = 'json-container'
  details.open = true
  summary.className = 'json-container-summary group/json-toggle -ms-(--json-indent) ps-(--json-indent) transition-colors gap-[1ch] duration-100 hover:bg-foreground/3 rounded-full'
  separator.className = 'min-w-0 flex-1 pr-[1ch]'
  toggleIcon.className = 'json-container-toggle start-0 flex items-center text-foreground w-[1ch]'
  collapsedPreview.className = 'json-collapsed-preview'
  children.className = 'json-container-children ms-(--json-indent)'
  closing.className = 'json-container-closing ps-(--json-indent)'

  render(h(ChevronDown, {
    'aria-hidden': 'true',
    class: 'json-container-chevron pointer-events-none size-4 shrink-0',
    focusable: 'false',
  }), toggleIcon)
  summary.append(toggleIcon)
  appendToken(summary, openingToken, 'json-token-punctuation')
  collapsedPreview.textContent = `… ${closingToken}${trailingComma ? ',' : ''}`
  summary.append(collapsedPreview)

  if (Array.isArray(value)) {
    appendArrayCount(summary, value.length)
  }

  render(h(Separator, {
    as: 'span',
    class: 'block border border-border-faint bg-transparent transition-colors duration-100 group-hover/json-toggle:border-border',
  }), separator)
  summary.append(separator)

  entries.forEach(([key, item], index) => {
    const entry = document.createElement('div')

    entry.className = 'json-entry'

    if (key !== null) {
      entry.classList.add('ps-(--json-indent)')
      appendToken(entry, JSON.stringify(key), 'json-token-key')
      appendToken(entry, ': ', 'json-token-punctuation')
    }

    appendValue(entry, item, index < entries.length - 1)

    children.append(entry)
  })

  appendToken(closing, closingToken, 'json-token-punctuation')

  if (trailingComma) {
    appendToken(closing, ',', 'json-token-punctuation')
  }

  details.append(summary, children, closing)
  parent.append(details)
}

function appendValue(parent: HTMLElement, value: unknown, trailingComma = false) {
  if (value === null) {
    appendToken(parent, 'null', 'json-token-null')
  } else if (Array.isArray(value)) {
    if (value.length > 0) {
      appendContainer(parent, value, '[', ']', trailingComma)

      return
    }

    appendToken(parent, `[]${trailingComma ? ',' : ''}`, 'json-token-punctuation')
    appendArrayCount(parent, 0)

    return
  } else if (typeof value === 'object') {
    if (Object.keys(value).length > 0) {
      appendContainer(parent, value, '{', '}', trailingComma)

      return
    }

    appendToken(parent, '{}', 'json-token-punctuation')
  } else if (typeof value === 'string') {
    appendToken(parent, JSON.stringify(value), 'json-token-string')
  } else if (typeof value === 'number') {
    appendToken(parent, String(value), 'json-token-number')
  } else {
    appendToken(parent, String(value), 'json-token-boolean')
  }

  if (trailingComma) {
    appendToken(parent, ',', 'json-token-punctuation')
  }
}

export function renderJson(value: unknown): HTMLElement {
  const output = document.createElement('div')

  output.className = 'json-document [--json-indent:2ch]'
  appendValue(output, value)

  return output
}
