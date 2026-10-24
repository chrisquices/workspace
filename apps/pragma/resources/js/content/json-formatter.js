import {createApp} from 'vue'
import sharedTheme from 'workspace-packages/ui/theme.css?inline'
import JsonFormatter, {parseJson} from '@js/features/json-formatter/JsonFormatter.vue'
import formatterStyles from '@js/features/json-formatter/JsonFormatter.vue?vue&type=style&index=0&inline&lang.css'

function formatDocument() {
  if (!document.body || document.body.dataset.jsonFormatter) return

  const source = document.body.textContent?.trim() ?? ''
  const isJson = /^(application|text)\/json$|\+json$/.test(document.contentType.toLowerCase())
  if (!isJson && !source.startsWith('{') && !source.startsWith('[')) return

  const parsed = parseJson(source)
  if (parsed === null) return

  const styles = document.createElement('style')

  styles.textContent = `${sharedTheme}\n${formatterStyles}`
  document.documentElement.dataset.theme = 'pragma'
  document.head.append(styles)
  document.body.dataset.jsonFormatter = 'formatted'
  createApp(JsonFormatter, {value: parsed.value}).mount(document.body)
}

formatDocument()
