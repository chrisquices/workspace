export type Token = { type: string; text: string; copy?: string; href?: string }

export type SearchMatch = { start: number; end: number; index: number; row: HTMLElement }

export type FocusSelection = { value: unknown; revision: number }

export type FormatterState = {
  query: string
  selectedMatchIndex: number
  matches: SearchMatch[]
  rangesByRow: Map<string, SearchMatch[]>
  collapsedPaths: Set<string>
  copyModifierHeld: boolean
  hoveredTokenId: string | null
  copiedTokenId: string | null
}
