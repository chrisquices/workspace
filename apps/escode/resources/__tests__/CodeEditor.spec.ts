import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CodeEditor from '../components/CodeEditor.vue'

const monaco = vi.hoisted(() => ({
  create: vi.fn<(...args: unknown[]) => unknown>(),
  defineTheme: vi.fn<(...args: unknown[]) => void>(),
}))
vi.mock('../lib/monaco', () => ({ editor: monaco }))

function instance() {
  return {
    onDidChangeModelContent: vi.fn<() => void>(),
    layout: vi.fn<() => void>(),
    dispose: vi.fn<() => void>(),
    getModel: () => ({ dispose: vi.fn<() => void>() }),
  }
}

describe('Editor asset preparation', () => {
  it('creates Monaco while hidden, reports readiness and lays it out when revealed', async () => {
    const editor = instance()
    monaco.create.mockReturnValueOnce(editor)
    const wrapper = mount(CodeEditor, { props: { modelValue: 'print(1)', visible: false } })
    await flushPromises()

    expect(wrapper.emitted('ready')).toHaveLength(1)
    expect(editor.layout).not.toHaveBeenCalled()
    await wrapper.setProps({ visible: true })
    expect(editor.layout).toHaveBeenCalledOnce()
    wrapper.unmount()
    expect(editor.dispose).toHaveBeenCalledOnce()
  })

  it('reports creation failure so the loading screen can offer retry', async () => {
    monaco.create.mockImplementationOnce(() => {
      throw new Error('Editor could not load')
    })
    const wrapper = mount(CodeEditor, { props: { modelValue: '' } })
    await flushPromises()

    expect(wrapper.emitted('failed')).toHaveLength(1)
    expect(wrapper.emitted('ready')).toBeUndefined()
    wrapper.unmount()
  })

  it('does not create an editor or report readiness after unmount during asset loading', async () => {
    const calls = monaco.create.mock.calls.length
    const wrapper = mount(CodeEditor, { props: { modelValue: '' } })
    wrapper.unmount()
    await flushPromises()

    expect(monaco.create.mock.calls).toHaveLength(calls)
    expect(wrapper.emitted('ready')).toBeUndefined()
    expect(wrapper.emitted('failed')).toBeUndefined()
  })
})

it('waits for the configured language assets before creating and revealing Monaco', async () => {
  let finish!: () => void
  const prepareLanguage = vi.fn<() => Promise<void>>(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const calls = monaco.create.mock.calls.length
  const wrapper = mount(CodeEditor, {
    props: { modelValue: '1 + 2', language: 'javascript', prepareLanguage },
  })
  await flushPromises()
  expect(prepareLanguage).toHaveBeenCalledOnce()
  expect(monaco.create.mock.calls).toHaveLength(calls)
  expect(wrapper.emitted('ready')).toBeUndefined()
  monaco.create.mockReturnValueOnce(instance())
  finish()
  await flushPromises()
  expect(wrapper.emitted('ready')).toHaveLength(1)
  expect(monaco.create.mock.lastCall![1]).toMatchObject({ language: 'javascript' })
  wrapper.unmount()
})

it('reports failed language preparation without creating a partially ready editor', async () => {
  const prepareLanguage = vi
    .fn<() => Promise<void>>()
    .mockRejectedValue(new Error('Language assets failed'))
  const calls = monaco.create.mock.calls.length
  const wrapper = mount(CodeEditor, { props: { modelValue: '', prepareLanguage } })
  await flushPromises()
  expect(wrapper.emitted('failed')).toHaveLength(1)
  expect(monaco.create.mock.calls).toHaveLength(calls)
  wrapper.unmount()
})

it('applies display preferences without recreating the editor or losing its model', async () => {
  const editor = { ...instance(), updateOptions: vi.fn<(options: unknown) => void>() }
  monaco.create.mockReturnValueOnce(editor)
  const wrapper = mount(CodeEditor, {
    props: { modelValue: 'const lesson = 1', options: { fontSize: 18, wordWrap: 'on' } },
  })
  await flushPromises()
  expect(monaco.create.mock.lastCall![1]).toMatchObject({
    value: 'const lesson = 1',
    fontSize: 18,
    wordWrap: 'on',
  })
  const calls = monaco.create.mock.calls.length
  await wrapper.setProps({ options: { fontSize: 20, wordWrap: 'off' } })
  expect(editor.updateOptions).toHaveBeenCalledWith({ fontSize: 20, wordWrap: 'off' })
  expect(monaco.create.mock.calls).toHaveLength(calls)
  wrapper.unmount()
})
