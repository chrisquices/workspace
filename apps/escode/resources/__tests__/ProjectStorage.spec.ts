import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ProjectStorage, type SavedProject } from '../lib/project-storage'

// Controlled IndexedDB boundary: transactions commit only when the test completes them.
function database(value?: unknown) {
  const transactions: Array<{
    mode: IDBTransactionMode | undefined
    result: { result: unknown }
    put: ReturnType<typeof vi.fn<(value: unknown, key: string) => void>>
    oncomplete?: () => void
    onabort?: () => void
    onerror?: () => void
    error: Error | null
    objectStore: () => unknown
  }> = []
  const db = {
    transaction: vi.fn<(_name: string, mode?: IDBTransactionMode) => unknown>((_name, mode) => {
      const result = { result: value }
      const put = vi.fn<(value: unknown, key: string) => void>()
      const transaction = {
        mode,
        result,
        put,
        error: null as Error | null,
        objectStore: () => ({
          get: (key: string) => {
            result.result = value instanceof Map ? value.get(key) : value
            return result
          },
          put,
        }),
      }
      transactions.push(transaction)
      return transaction
    }),
    close: vi.fn<() => void>(),
  }
  const request = { result: db, onsuccess: undefined as (() => void) | undefined }
  const open = vi.fn<() => typeof request>(() => {
    queueMicrotask(() => request.onsuccess?.())
    return request
  })
  const storage = new ProjectStorage(() => ({ open }) as unknown as IDBFactory)
  return { storage, transactions, open }
}

const saved = (): SavedProject => ({
  version: 1,
  selectedPath: 'generated.bin',
  files: [
    { path: 'main.py', content: new TextEncoder().encode('print("edited")') },
    { path: 'generated.bin', content: new Uint8Array([0, 255, 128, 10]) },
  ],
})

describe('local project storage', () => {
  it('restores the complete binary snapshot and selected file without restoring deleted demo files', async () => {
    const { storage, transactions } = database(saved())
    const loading = storage.load()
    await flushPromises()
    transactions[0]!.oncomplete!()
    expect(await loading).toEqual(saved())
  })

  it('distinguishes missing storage from an intentionally empty project and repairs stale selection', async () => {
    for (const [stored, expected] of [
      [undefined, undefined],
      [
        { version: 1, files: [], selectedPath: 'missing.py' },
        { version: 1, files: [], selectedPath: '' },
      ],
      [
        { ...saved(), selectedPath: 'deleted.py' },
        { ...saved(), selectedPath: 'main.py' },
      ],
    ]) {
      const { storage, transactions } = database(stored)
      const loading = storage.load()
      await flushPromises()
      transactions[0]!.oncomplete!()
      expect(await loading).toEqual(expected)
    }
  })

  it.each([
    { version: 2, files: [] },
    { version: 1, files: [{ path: '../escape.py', content: new Uint8Array() }] },
    { version: 1, files: [{ path: 'main.py', content: 'not bytes' }] },
    { version: 1, files: [null] },
    {
      version: 1,
      files: [
        { path: 'same', content: new Uint8Array() },
        { path: 'same/a', content: new Uint8Array() },
      ],
    },
  ])('rejects invalid saved data without writing replacement files: %j', async (stored) => {
    const { storage, transactions } = database(stored)
    const loading = storage.load()
    const rejected = loading.catch((error: unknown) => error)
    await flushPromises()
    transactions[0]!.oncomplete!()
    expect(await rejected).toBeInstanceOf(Error)
    expect(transactions[0]!.put).not.toHaveBeenCalled()
  })

  it('creates ordered independent snapshots and reports saved only after the transaction commits', async () => {
    const { storage, transactions } = database()
    const project = saved()
    const first = storage.save(project)
    project.files[1]!.content[1] = 42
    project.files.shift()
    const second = storage.save(project)
    const completed = vi.fn<() => void>()
    void second.then(completed)
    // A new editor's load is queued after the writes, using the same database.
    const restored = storage.load()
    await flushPromises()
    expect(transactions.map((transaction) => transaction.mode)).toEqual([
      'readwrite',
      'readwrite',
      'readonly',
    ])
    expect(transactions[0]!.put).toHaveBeenCalledWith(saved(), 'current')
    expect(transactions[1]!.put).toHaveBeenCalledWith(
      {
        version: 1,
        selectedPath: 'generated.bin',
        files: [{ path: 'generated.bin', content: new Uint8Array([0, 42, 128, 10]) }],
      },
      'current',
    )
    expect(completed).not.toHaveBeenCalled()
    transactions[0]!.oncomplete!()
    await first
    expect(completed).not.toHaveBeenCalled()
    transactions[1]!.oncomplete!()
    await second
    transactions[2]!.result.result = transactions[1]!.put.mock.calls[0]![0]
    transactions[2]!.oncomplete!()
    expect((await restored)!.files).toEqual(project.files)
  })

  it('rejects failed reads and aborted writes, and lets a subsequent save succeed', async () => {
    const { storage, transactions } = database(saved())
    const load = storage.load()
    const readFailure = load.catch((error: unknown) => error)
    await flushPromises()
    transactions[0]!.error = new Error('unavailable')
    transactions[0]!.onabort!()
    expect(await readFailure).toMatchObject({ message: 'unavailable' })
    const save = storage.save(saved())
    const writeFailure = save.catch((error: unknown) => error)
    await flushPromises()
    transactions[1]!.error = new Error('quota')
    transactions[1]!.onabort!()
    expect(await writeFailure).toMatchObject({ message: 'quota' })
    const retry = storage.save(saved())
    await flushPromises()
    transactions[2]!.oncomplete!()
    await expect(retry).resolves.toBeUndefined()
  })

  it('retries opening after storage access fails', async () => {
    const factory = vi.fn<() => IDBFactory>().mockImplementation(() => {
      throw new Error('denied')
    })
    const storage = new ProjectStorage(factory)
    await expect(storage.load()).rejects.toThrow('denied')
    await expect(storage.load()).rejects.toThrow('denied')
    expect(factory).toHaveBeenCalledTimes(2)
  })
})

it('keeps legacy Python and PHP records separate and commits the selected environment with its workspace', async () => {
  const legacy = saved()
  const records = new Map<string, unknown>([['current', legacy]])
  const { storage, transactions } = database(records)
  const preference = storage.loadActiveEnvironment()
  await flushPromises()
  transactions[0]!.oncomplete!()
  expect(await preference).toBeUndefined()
  const python = storage.load('current')
  await flushPromises()
  transactions[1]!.oncomplete!()
  expect(await python).toEqual(legacy)
  const missing = storage.load('environment:php')
  await flushPromises()
  transactions[2]!.oncomplete!()
  expect(await missing).toBeUndefined()

  const php: SavedProject = {
    version: 1,
    selectedPath: 'raw.bin',
    files: [
      { path: 'main.php', content: new TextEncoder().encode('<?php echo "edited";') },
      { path: 'raw.bin', content: new Uint8Array([0, 255, 128]) },
    ],
  }
  const saving = storage.save(php, 'environment:php', 'php')
  await flushPromises()
  const transaction = transactions[3]!
  expect(transaction.put.mock.calls).toEqual([
    [php, 'environment:php'],
    ['php', 'active-environment'],
  ])
  for (const [value, key] of transaction.put.mock.calls) records.set(key, value)
  transaction.oncomplete!()
  await saving
  expect(records.get('current')).toEqual(legacy)
  const restored = storage.load('environment:php')
  const active = storage.loadActiveEnvironment()
  await flushPromises()
  transactions[4]!.oncomplete!()
  transactions[5]!.oncomplete!()
  expect(await restored).toEqual(php)
  expect(await active).toBe('php')

  const selection = storage.activate('python')
  await flushPromises()
  expect(transactions[6]!.put.mock.calls).toEqual([['python', 'active-environment']])
  transactions[6]!.oncomplete!()
  await selection
})
