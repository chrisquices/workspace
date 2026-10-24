import {createApp} from 'vue'
import sharedTheme from 'workspace-packages/ui/theme.css?inline'
import JsonFormatter from '@js/features/json-formatter/JsonFormatter.vue'
import {parseJson} from '@js/features/json-formatter/json-formatter'
import formatterStyles from '@js/features/json-formatter/json-formatter.css?inline'

function formatDocument() {
  if (!document.body || document.body.dataset.jsonFormatter) return

  const source = document.body.textContent?.trim() ?? ''
  const isJson = /^(application|text)\/json$|\+json$/.test(document.contentType.toLowerCase())
  if (!isJson && !source.startsWith('{') && !source.startsWith('[')) return

  const parsed = parseJson(source)
  if (parsed === null) return

  const host = document.createElement('span')
  const styles = document.createElement('style')

  host.className = 'json-host'
  styles.textContent = `${sharedTheme}\n${formatterStyles}`
  document.documentElement.dataset.theme = 'pragma'
  document.head.append(styles)
  document.body.replaceChildren(host)
  document.body.dataset.jsonFormatter = 'formatted'
  createApp(JsonFormatter, {value: parsed.value}).mount(host)
}

formatDocument()
