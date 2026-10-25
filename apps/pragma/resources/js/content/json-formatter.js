import {createApp} from 'vue'
import sharedTheme from 'workspace-packages/ui/theme.css?inline'
import JsonFormatter from '@js/features/json-formatter/JsonFormatter.vue'
import formatterStyles from '@js/features/json-formatter/JsonFormatter.vue?vue&type=style&index=0&inline&lang.css'

function formatDocument() {
  if (!document.body || document.body.dataset.jsonFormatter) {
    return
  }

  const contentType = document.contentType.toLowerCase()
  const isJson = /^(application|text)\/json$|\+json$/.test(contentType)
  if (!isJson && contentType !== 'text/plain') return

  const source = document.body.querySelector('pre')?.textContent ?? document.body.textContent ?? ''
  const trimmedSource = source.trimStart()

  if (!isJson && !trimmedSource.startsWith('{') && !trimmedSource.startsWith('[')) {
    return
  }

  let value

  try {
    value = JSON.parse(source)
  } catch {
    return
  }

  const styles = document.createElement('style')

  styles.textContent = `${sharedTheme}\n${formatterStyles}`
  document.documentElement.dataset.theme = 'pragma'
  document.head.append(styles)
  document.body.dataset.jsonFormatter = 'formatted'
  document.body.classList.add('text-xs')
  createApp(JsonFormatter, {value: value, sourceText: source}).mount(document.body)
}

formatDocument()
