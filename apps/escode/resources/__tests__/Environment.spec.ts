import { describe, expect, it, vi } from 'vitest'
import type { Wasmer } from '@wasmer/sdk/browser'
import { Capsule, type CapsuleWorker, type CapsuleOutput } from '../../capsule'
import {
  canRun,
  createProject,
  editorLanguage,
  type CapsuleEnvironment,
} from '../../capsule/environment'
import { getEnvironment } from '../../capsule/environments'
import { createRequestHandler } from '../../capsule/worker-handler'
import type { CapsuleRequest, CapsuleResponse } from '../../capsule/types'

const profile: CapsuleEnvironment = {
  id: 'expression-test',
  workspaceKey: 'test-workspace',
  name: 'Expression',
  packages: { runner: 'test/evaluator@=2.4.0', tooling: 'test/checker@=1.0.0' },
  run: ({ entrypoint, workspace }) => ({
    package: 'runner',
    command: 'evaluate',
    args: ['--source', entrypoint, '--quiet'],
    cwd: workspace,
    env: { MODE: 'interactive', PROJECT_ROOT: workspace },
  }),
  warmup: {
    package: 'tooling',
    command: 'probe',
    args: ['--check'],
    cwd: '/',
    env: { MODE: 'check' },
  },
  fileTypes: [
    { extension: '.expr', language: 'javascript', runnable: true },
    { extension: '.data', language: 'json', runnable: false },
  ],
  prepareEditor: async () => {},
  template: { selectedPath: 'start.expr', files: [{ path: 'start.expr', content: '1 + 2' }] },
}

function sdk() {
  const files = new Map<string, Uint8Array>()
  const load = vi.fn<(source: string) => Promise<unknown>>(async (source) => ({
    command: (name: string) => ({ source, name }),
  }))
  const command = vi.fn<(...args: unknown[]) => unknown>(() => ({
    spawn: async () => ({
      stdin: null,
      stdout: (async function* () {
        yield new TextEncoder().encode('configured result\n')
      })(),
      stderr: null,
      wait: async () => ({ ok: true, exitCode: 0 }),
    }),
  }))
  const close = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
  const sandbox = {
    command,
    close,
    fs: {
      readDir: async () =>
        [...files.keys()].map((path) => ({ name: path.slice('/workspace/'.length), kind: 'file' })),
      remove: async (path: string) => {
        files.delete(path)
      },
      mkdir: async () => {},
      writeFile: async (path: string, bytes: Uint8Array) => {
        files.set(path, bytes.slice())
      },
      readFile: async (path: string) => files.get(path),
    },
  }
  const create = vi.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue(sandbox)
  const client = { packages: { load }, sandboxes: { create }, close } as unknown as Wasmer
  return { client, load, create, command }
}

function connected(client: Wasmer, environment: CapsuleEnvironment) {
  const resolve = vi.fn<(id: string) => CapsuleEnvironment>((id) => {
    if (id !== environment.id) throw new Error('Unknown test environment')
    return environment
  })
  const handle = createRequestHandler(async () => client, resolve)
  const messages: CapsuleRequest[] = []
  const worker: CapsuleWorker = {
    postMessage: (request: CapsuleRequest) => {
      const cloned = structuredClone(request)
      messages.push(cloned)
      void handle(cloned, (data) =>
        worker.onmessage?.call(worker as Worker, { data } as MessageEvent<CapsuleResponse>),
      )
    },
    terminate: () => {},
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  return { capsule: new Capsule(environment.id, () => worker), messages, resolve, handle }
}

describe('shared environment execution', () => {
  it('uses configured packages, warm-up, command, arguments and variables through the same Capsule bridge', async () => {
    const { client, load, create, command } = sdk()
    const { capsule, messages, resolve } = connected(client, profile)
    const output: CapsuleOutput[] = []
    try {
      await capsule.initialize()
      const project = { entrypoint: 'start.expr', files: createProject(profile) }
      const first = await capsule.run(project, (event) => output.push(event))
      const second = await capsule.run({ ...project, files: first.files })
      expect(load.mock.calls.map(([source]) => source)).toEqual([
        'test/evaluator@=2.4.0',
        'test/checker@=1.0.0',
      ])
      expect(command.mock.calls).toEqual([
        [
          { source: 'test/checker@=1.0.0', name: 'probe' },
          ['--check'],
          { cwd: '/', env: { MODE: 'check' } },
        ],
        ...Array.from({ length: 2 }, () => [
          { source: 'test/evaluator@=2.4.0', name: 'evaluate' },
          ['--source', '/workspace/start.expr', '--quiet'],
          { cwd: '/workspace', env: { MODE: 'interactive', PROJECT_ROOT: '/workspace' } },
        ]),
      ])
      expect(first.files).toEqual(project.files)
      expect(first.error).toBeUndefined()
      expect(output).toEqual([{ stream: 'stdout', text: 'configured result\n' }])
      expect(second.initializationMs).toBe(0)
      expect(create).toHaveBeenCalledOnce()
      expect(resolve).toHaveBeenCalledExactlyOnceWith('expression-test')
      expect(messages[0]).toEqual({ id: 1, type: 'initialize', environmentId: 'expression-test' })
      expect(messages[1]).toMatchObject({ type: 'run', environmentId: 'expression-test' })
    } finally {
      capsule.dispose()
    }
  })

  it('rejects unsupported entrypoints before loading packages and allows configured extensions', async () => {
    const { client, load } = sdk()
    const { capsule } = connected(client, profile)
    try {
      await expect(
        capsule.run({
          entrypoint: 'main.py',
          files: [{ path: 'main.py', content: new Uint8Array() }],
        }),
      ).rejects.toThrow('Select a runnable Expression file')
      expect(load).not.toHaveBeenCalled()
      expect(canRun(profile, 'start.expr')).toBe(true)
      expect(canRun(profile, 'settings.data')).toBe(false)
      expect(editorLanguage(profile, 'settings.data')).toBe('json')
      expect(editorLanguage(profile, 'notes.txt')).toBe('plaintext')
    } finally {
      capsule.dispose()
    }
  })

  it('rejects unknown environments and changes to a live session without replacing it', async () => {
    const { client, create } = sdk()
    const production = createRequestHandler(async () => client)
    const errors: CapsuleResponse[] = []
    await production({ id: 1, type: 'initialize', environmentId: 'not-enabled' }, (message) =>
      errors.push(message),
    )
    expect(errors).toEqual([{ id: 1, type: 'error', error: 'This environment is not available.' }])
    expect(create).not.toHaveBeenCalled()
    expect(() => getEnvironment('expression-test')).toThrow('not available')

    const { capsule, handle } = connected(client, profile)
    try {
      await capsule.initialize()
      await handle({ id: 99, type: 'initialize', environmentId: 'another' }, (message) =>
        errors.push(message),
      )
      expect(errors[1]).toEqual({
        id: 99,
        type: 'error',
        error: 'Start a new session to change environments.',
      })
      await expect(capsule.initialize()).resolves.toBe(0)
      expect(create).toHaveBeenCalledOnce()
    } finally {
      capsule.dispose()
    }
  })
})
