export function parseJson(source: string): {value: unknown} | null {
  try {
    return {value: JSON.parse(source)}
  } catch {
    return null
  }
}

export function formatJson(source: string): string | null {
  const parsed = parseJson(source)

  return parsed === null ? null : JSON.stringify(parsed.value, null, 2)
}
