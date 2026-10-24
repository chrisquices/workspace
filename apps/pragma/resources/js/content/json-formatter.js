import {createApp, h, nextTick, ref} from 'vue'
import {parseJson} from '@js/features/json-formatter/format-json'
import {renderJson} from '@js/features/json-formatter/render-json'
import {
  Card,
} from 'workspace-packages/ui/card'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from 'workspace-packages/ui/input-group'
import sharedTheme from 'workspace-packages/ui/theme.css?inline'
import formatterStyles from '@js/features/json-formatter/json-formatter.css?inline'

function isJsonContentType(contentType) {
  return contentType === 'application/json'
    || contentType === 'text/json'
    || contentType.endsWith('+json')
}

function looksLikeJson(source) {
  return source.startsWith('{') || source.startsWith('[')
}

const searchableTokenSelector = '.json-token-key, .json-token-string, .json-token-number, .json-token-boolean, .json-token-null, .json-token-punctuation'
const searchableRowSelector = '.json-entry, .json-container-summary, .json-container-closing, .json-document'

function clearSearchMatches(root) {
  root.querySelectorAll('mark.json-search-match').forEach(function (match) {
    match.replaceWith(document.createTextNode(match.textContent ?? ''))
  })

  root.normalize()
}

function findSearchableText(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes = []
  let source = ''
  let previousRow = null

  while (walker.nextNode()) {
    const node = walker.currentNode

    if (node.parentElement?.matches(searchableTokenSelector)) {
      const row = node.parentElement.closest(searchableRowSelector)

      if (source !== '' && row !== previousRow) {
        source += '\n'
      }

      const start = source.length

      source += node.nodeValue ?? ''
      nodes.push({node, start, end: source.length})
      previousRow = row
    }
  }

  return {source, nodes}
}

function highlightSearchMatches(root, expression) {
  const {source, nodes} = findSearchableText(root)
  const ranges = Array.from(source.matchAll(expression), function (match) {
    return {
      start: match.index,
      end: match.index + match[0].length,
      highlights: [],
    }
  })
  let rangeIndex = 0

  nodes.forEach(function ({node, start, end}) {
    while (rangeIndex < ranges.length && ranges[rangeIndex].end <= start) {
      rangeIndex += 1
    }

    const text = node.nodeValue ?? ''
    const fragment = document.createDocumentFragment()
    let cursor = 0
    let nodeMatchCount = 0
    let currentRange = rangeIndex

    while (currentRange < ranges.length && ranges[currentRange].start < end) {
      const range = ranges[currentRange]
      const matchStart = Math.max(range.start, start) - start
      const matchEnd = Math.min(range.end, end) - start

      if (matchEnd > matchStart) {
        fragment.append(text.slice(cursor, matchStart))

        const highlight = document.createElement('mark')

        highlight.className = 'json-search-match rounded-[2px] bg-accent/10 text-accent'
        highlight.textContent = text.slice(matchStart, matchEnd)
        fragment.append(highlight)
        range.highlights.push(highlight)
        cursor = matchEnd
        nodeMatchCount += 1
      }

      currentRange += 1
    }

    if (nodeMatchCount > 0) {
      fragment.append(text.slice(cursor))
      node.replaceWith(fragment)
    }
  })

  return ranges.map(function (range) {
    return range.highlights
  })
}

function expandSearchMatch(match) {
  let container = match.closest('details')

  while (container) {
    container.open = true
    container = container.parentElement?.closest('details') ?? null
  }
}

function selectSearchMatch(matches, index) {
  if (matches.length === 0) {
    return -1
  }

  const selectedIndex = (index + matches.length) % matches.length

  matches.forEach(function (match, matchIndex) {
    const isCurrent = matchIndex === selectedIndex

    match.forEach(function (highlight) {
      highlight.classList.toggle('ring-2', isCurrent)
      highlight.classList.toggle('ring-accent', isCurrent)
    })
  })

  const selectedMatch = matches[selectedIndex][0]

  expandSearchMatch(selectedMatch)
  selectedMatch.scrollIntoView({block: 'center'})

  return selectedIndex
}

function createSearchToolbar(root) {
  const toolbar = document.createElement('div')
  let matches = []
  let selectedIndex = -1

  toolbar.className = 'json-search-toolbar shrink-0 w-full'

  const app = createApp({
    setup() {
      const query = ref('')
      const count = ref('No matches')

      function updateSearch() {
        const searchQuery = query.value.trim()

        clearSearchMatches(root)
        matches = []
        selectedIndex = -1

        if (searchQuery !== '') {
          const expression = new RegExp(searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')

          matches = highlightSearchMatches(root, expression)
        }

        count.value = matches.length === 0
          ? 'No matches'
          : `${matches.length} match${matches.length === 1 ? '' : 'es'}`
        selectedIndex = selectSearchMatch(matches, 0)
      }

      function navigateSearch(direction) {
        selectedIndex = selectSearchMatch(matches, selectedIndex + direction)
      }

      function closeSearch() {
        query.value = ''
        updateSearch()
        toolbar.querySelector('input')?.blur()
      }

      function openSearch() {
        nextTick(function () {
          const input = toolbar.querySelector('input')

          input?.focus()
          input?.select()
        })
      }

      document.addEventListener('keydown', function (event) {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
          event.preventDefault()
          openSearch()
        }

        if (event.key === 'Escape') {
          closeSearch()
        }
      })

      return function renderSearchToolbar() {
        return h(InputGroup, {class: 'w-full'}, {
          default: function renderInputGroup() {
            return [
              h(InputGroupInput, {
                'aria-label': 'Search JSON',
                class: 'bg-input',
                modelValue: query.value,
                placeholder: 'Search JSON',
                type: 'search',
                'onKeydown': function handleSearchKeydown(event) {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    navigateSearch(event.shiftKey ? -1 : 1)
                  }
                },
                'onUpdate:modelValue': function handleSearchInput(value) {
                  query.value = String(value)
                  updateSearch()
                },
              }),
              h(InputGroupAddon, {align: 'inline-end'}, {
                default: function renderSearchActions() {
                  return [
                    h(InputGroupText, {class: 'whitespace-nowrap'}, function renderSearchCount() {
                      return count.value
                    }),
                    h(InputGroupButton, {
                      'aria-label': 'Previous match',
                      size: 'icon-xs',
                      type: 'button',
                      onClick: function handlePreviousMatch() {
                        navigateSearch(-1)
                      },
                    }, function renderPreviousButton() {
                      return '↑'
                    }),
                    h(InputGroupButton, {
                      'aria-label': 'Next match',
                      size: 'icon-xs',
                      type: 'button',
                      onClick: function handleNextMatch() {
                        navigateSearch(1)
                      },
                    }, function renderNextButton() {
                      return '↓'
                    }),
                    h(InputGroupButton, {
                      'aria-label': 'Close search',
                      size: 'icon-xs',
                      type: 'button',
                      onClick: closeSearch,
                    }, function renderCloseButton() {
                      return '×'
                    }),
                  ]
                },
              }),
            ]
          },
        })
      }
    },
  })

  app.mount(toolbar)

  return toolbar
}

function createJsonCard(content, searchToolbar) {
  const host = document.createElement('div')

  host.className = 'contents'
  content.classList.add('min-h-0', 'flex-1', 'overflow-auto')

  const app = createApp({
    render() {
      return h(Card, {
        class: 'min-h-0 max-h-full w-full flex-1 overflow-hidden p-4',
      })
    },
  })

  app.mount(host)
  host.querySelector('[data-slot="card"]')?.append(searchToolbar, content)

  return host
}

function addDocumentStyles() {
  document.documentElement.dataset.theme = 'pragma'

  const style = document.createElement('style')

  style.textContent = `
    html,
    body {
      min-height: 100%;
      margin: 0;
      background: var(--background);
      color: var(--foreground);
    }

    body {
      box-sizing: border-box;
      padding: 1rem;
      font-family: var(--font-mono) !important;
      overflow-wrap: anywhere;
    }
  `

  style.textContent = `${sharedTheme}${style.textContent}${formatterStyles}`
  document.head.append(style)
}

function renderFormattedJson(value) {
  const output = renderJson(value)
  const searchToolbar = createSearchToolbar(output)
  const jsonCard = createJsonCard(output, searchToolbar)

  document.body.replaceChildren(jsonCard)
  document.body.classList.add('flex', 'h-screen', 'flex-col', 'gap-4', 'overflow-hidden', 'text-sm')
  document.body.dataset.jsonFormatter = 'formatted'
  addDocumentStyles()
}

function formatDocument() {
  if (!document.body || document.body.dataset.jsonFormatter === 'formatted') {
    return
  }

  const source = document.body.textContent?.trim() ?? ''
  const contentType = document.contentType.toLowerCase()

  if (!isJsonContentType(contentType) && !looksLikeJson(source)) {
    return
  }

  const parsedJson = parseJson(source)

  if (parsedJson !== null) {
    renderFormattedJson(parsedJson.value)
  }
}

formatDocument()
