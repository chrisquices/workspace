import assert from 'node:assert/strict'
import {test} from 'node:test'
import {useStoredSetting} from '../resources/js/composables/useStoredSetting'

function memoryRepository(initial?: string | boolean) {
  let stored: unknown = initial
  const writes: unknown[] = []

  return {
    writes,
    async get() {
      return stored
    },
    async update(_key: string, value: string | boolean) {
      writes.push(value)
      stored = value
    },
  }
}

test('loading defaults never overwrites storage', async () => {
  const repository = memoryRepository()
  const setting = useStoredSetting({key: 'toggle', defaultValue: true}, repository)
  await setting.get()
  assert.equal(setting.value, true)
  assert.equal(setting.ready, true)
  assert.deepEqual(repository.writes, [])
})

test('false and cleared prompts survive a fresh instance', async () => {
  for (const [defaultValue, savedValue] of [[true, false], ['default prompt', '']] as const) {
    const repository = memoryRepository()
    const setting = useStoredSetting({key: 'setting', defaultValue}, repository)
    await setting.get()
    await setting.set(savedValue)
    const reopened = useStoredSetting({key: 'setting', defaultValue}, repository)
    await reopened.get()
    assert.equal(reopened.value, savedValue)
  }
})

test('every edit dispatches its save immediately', async () => {
  const repository = memoryRepository()
  const setting = useStoredSetting({key: 'prompt', defaultValue: ''}, repository)
  await setting.get()
  const first = setting.set('a')
  const second = setting.set('a full prompt\nwith a second line')
  assert.deepEqual(repository.writes, ['a', 'a full prompt\nwith a second line'])
  await Promise.all([first, second])
  const reopened = useStoredSetting({key: 'prompt', defaultValue: ''}, repository)
  await reopened.get()
  assert.equal(reopened.value, 'a full prompt\nwith a second line')
})

test('failed hydration blocks writes until the saved value can be restored', async () => {
  const repository = memoryRepository('saved prompt')
  const get = repository.get
  repository.get = async () => {
    throw new Error('Unavailable')
  }
  const setting = useStoredSetting({key: 'prompt', defaultValue: ''}, repository)
  await setting.get()
  await setting.set('must not overwrite')
  assert.equal(setting.ready, false)
  assert.ok(setting.error)
  assert.deepEqual(repository.writes, [])
  repository.get = get
  await setting.get()
  assert.equal(setting.value, 'saved prompt')
  assert.equal(setting.error, '')
})

test('failed saves preserve the draft for retry', async () => {
  const repository = memoryRepository('saved prompt')
  const update = repository.update
  repository.update = async () => {
    throw new Error('Unavailable')
  }
  const setting = useStoredSetting({key: 'prompt', defaultValue: ''}, repository)
  await setting.get()
  await setting.set('unsaved draft')
  assert.equal(setting.value, 'unsaved draft')
  assert.ok(setting.error)
  repository.update = update
  await setting.set(setting.value)
  assert.equal(await repository.get(), 'unsaved draft')
  assert.equal(setting.error, '')
})

test('a late failure from an earlier edit does not replace the latest saved state', async () => {
  const repository = memoryRepository()
  let rejectFirst!: (reason: Error) => void
  const update = repository.update
  repository.update = (_key, value) => value === 'first'
    ? new Promise<void>((_resolve, reject) => {
      rejectFirst = reject
    })
    : update(_key, value)
  const setting = useStoredSetting({key: 'prompt', defaultValue: ''}, repository)
  await setting.get()
  const first = setting.set('first')
  await setting.set('latest')
  rejectFirst(new Error('Earlier write failed'))
  await first
  assert.equal(setting.value, 'latest')
  assert.equal(setting.error, '')
  assert.equal(setting.saving, false)
})

test('the extension saves and restores through chrome.storage.local', async (context) => {
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, 'chrome')
  const stored: Record<string, unknown> = {}
  const writes: Record<string, unknown>[] = []
  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {storage: {local: {
      async get(key: string) {
        return {[key]: stored[key]}
      },
      async set(values: Record<string, unknown>) {
        writes.push(values)
        Object.assign(stored, values)
      },
    }}},
  })
  context.after(() => {
    if (previousChrome) {
      Object.defineProperty(globalThis, 'chrome', previousChrome)
    } else {
      Reflect.deleteProperty(globalThis, 'chrome')
    }
  })
  const setting = useStoredSetting({key: 'extension-toggle', defaultValue: true})
  await setting.get()
  await setting.set(false)
  assert.deepEqual(writes, [{'extension-toggle': false}])
  const reopened = useStoredSetting({key: 'extension-toggle', defaultValue: true})
  await reopened.get()
  assert.equal(reopened.value, false)
})
