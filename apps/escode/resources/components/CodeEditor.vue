<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import type { editor } from 'monaco-editor'

const container = useTemplateRef<HTMLDivElement>('container')
let instance: editor.IStandaloneCodeEditor | undefined
let disposed = false

const props = withDefaults(
  defineProps<{
    modelValue: string
    language?: string
    readOnly?: boolean
    visible?: boolean
    options?: editor.IStandaloneEditorConstructionOptions
    prepareLanguage?: () => Promise<unknown>
  }>(),
  {
    language: 'plaintext',
    readOnly: false,
    visible: true,
    prepareLanguage: () => Promise.resolve(),
  },
)
const emit = defineEmits<{ 'update:modelValue': [value: string]; ready: []; failed: [] }>()

watch(
  () => props.visible,
  (visible) => {
    if (visible) instance?.layout()
  },
  { flush: 'post' },
)

watch(
  () => props.modelValue,
  (value) => {
    if (instance && instance.getValue() !== value) instance.setValue(value)
  },
)
watch(
  () => props.options,
  (options) => {
    if (options) instance?.updateOptions(options)
  },
  { deep: true },
)

watch(
  () => props.readOnly,
  (readOnly) => instance?.updateOptions({ readOnly }),
)
watch(
  () => props.language,
  async (language) => {
    const { editor } = await import('@/lib/monaco')
    const model = instance?.getModel()
    if (model) editor.setModelLanguage(model, language)
  },
)

onMounted(async () => {
  try {
    const [{ editor }] = await Promise.all([import('@/lib/monaco'), props.prepareLanguage()])

    if (disposed || !container.value) return

    editor.defineTheme('escode', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#00000000',
        'editorGutter.background': '#00000000',
        'minimap.background': '#00000000',
        'scrollbarSlider.background': '#ffffff24',
        'scrollbarSlider.hoverBackground': '#ffffff40',
        'scrollbarSlider.activeBackground': '#ffffff59',
      },
    })

    instance = editor.create(container.value, {
      value: props.modelValue,
      language: props.language,
      readOnly: props.readOnly,
      theme: 'escode',
      lineNumbersMinChars: 1,
      minimap: { enabled: false },
      scrollbar: {
        verticalScrollbarSize: 10,
        horizontalScrollbarSize: 10,
        verticalSliderSize: 6,
        horizontalSliderSize: 6,
        useShadows: false,
      },
      automaticLayout: true,
      ...props.options,
    })
    instance.onDidChangeModelContent(() => {
      if (instance && instance.getValue() !== props.modelValue) {
        emit('update:modelValue', instance.getValue())
      }
    })
    emit('ready')
  } catch {
    if (!disposed) emit('failed')
  }
})

onBeforeUnmount(() => {
  disposed = true
  const model = instance?.getModel()
  instance?.dispose()
  model?.dispose()
})
</script>

<template>
  <div ref="container" class="h-full w-full min-h-0 min-w-0" />
</template>

<style scoped>
:deep(.monaco-scrollable-element > .scrollbar > .slider) {
  border-radius: 999px;
}
</style>
