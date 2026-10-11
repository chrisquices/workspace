// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker as NodeWorker } from 'node:worker_threads'
import { build } from 'vite'
import { describe, it, expect, vi } from 'vitest'
import { Wasmer } from '@wasmer/sdk/node'
import { createRequestHandler } from '../../capsule/worker-handler'
import { defaultEnvironment } from '../../capsule/environments'
import { Capsule, type CapsuleWorker, type ProjectFile, type CapsuleOutput } from '../../capsule'
import type { CapsuleRequest, CapsuleResponse } from '../../capsule/types'

function file(path: string, text: string): ProjectFile {
  return { path, content: new TextEncoder().encode(text) }
}

function text(files: ProjectFile[], path: string) {
  const result = files.find((item) => item.path === path)
  expect(result, `Expected project file ${path}`).toBeDefined()
  return new TextDecoder().decode(result!.content)
}

function createClient() {
  return Promise.resolve(
    new Wasmer({
      parallelism: 2,
      cache: { directory: process.env.ESCODE_WASMER_CACHE ?? 'node_modules/.cache/wasmer' },
    }),
  )
}

function connectedCapsule(create: () => Promise<Wasmer>, messages: CapsuleResponse[] = []) {
  const handleRequest = createRequestHandler(create)
  const worker: CapsuleWorker = {
    postMessage(request: CapsuleRequest) {
      void handleRequest(structuredClone(request), (data) => {
        messages.push(data)
        worker.onmessage?.call(
          worker as Worker,
          { data: structuredClone(data) } as MessageEvent<CapsuleResponse>,
        )
      })
    },
    terminate() {
      void handleRequest({ id: -1, type: 'dispose' }, () => {})
    },
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  return new Capsule(defaultEnvironment.id, () => worker)
}

describe('Python file execution', () => {
  it('reads, streams and writes through Capsule, reusing the Wasmer session for repeated Python processes', async () => {
    const load = vi.fn<typeof createClient>(createClient)
    const capsule = connectedCapsule(load)
    const output: CapsuleOutput[] = []
    const project = {
      entrypoint: 'main.py',
      files: [
        file(
          'main.py',
          'from pathlib import Path\nimport sys\nPath("version.txt").write_text(sys.version)\ntext = Path("data/input.txt").read_text()\nprint(text, end="")\nPath("generated.txt").write_text(text.upper())',
        ),
        file('data/input.txt', 'Hello, ñ and 🐍!\n'),
      ],
    }

    const first = await capsule.run(project, (event) => output.push(event))
    const repeated = []
    for (let index = 0; index < 3; index++) {
      repeated.push(await capsule.run({ ...project, files: first.files }))
    }

    expect(first.error).toBeUndefined()
    expect(
      output
        .filter((event) => event.stream === 'stdout')
        .map((event) => event.text)
        .join(''),
    ).toBe('Hello, ñ and 🐍!\n')
    expect(text(first.files, 'generated.txt')).toBe('HELLO, Ñ AND 🐍!\n')
    expect(first.initializationMs).toBeGreaterThan(0)
    expect(repeated.map((result) => result.initializationMs)).toEqual([0, 0, 0])
    expect(repeated.map((result) => text(result.files, 'generated.txt'))).toEqual(
      Array(3).fill('HELLO, Ñ AND 🐍!\n'),
    )
    expect(load).toHaveBeenCalledTimes(1)
    console.info('Capsule / Wasmer Node (ms)', {
      pythonVersion: text(first.files, 'version.txt'),
      coldInitialization: first.initializationMs,
      firstExecution: first.executionMs,
      repeatedExecutions: repeated.map((result) => result.executionMs),
    })
    await capsule.dispose()
  }, 30_000)

  it('returns writes and deletions even on errors, preserves bytes, and reloads edited imports', async () => {
    const capsule = connectedCapsule(createClient)
    const output: CapsuleOutput[] = []
    const first = await capsule.run(
      {
        entrypoint: 'scripts/main.py',
        files: [
          file(
            'scripts/main.py',
            `import helper, sys
from pathlib import Path
print(helper.value, end="", flush=True)
print("problem", file=sys.stderr)
Path("removed.txt").unlink()
Path("nested").mkdir()
Path("nested/raw.bin").write_bytes(bytes([0, 255, 128]))
raise ValueError("expected failure")`,
          ),
          file('scripts/helper.py', 'value = "old"'),
          file('removed.txt', 'remove me'),
        ],
      },
      (event) => output.push(event),
    )

    expect(first.error).toContain('ValueError: expected failure')
    expect(
      output
        .filter((event) => event.stream === 'stdout')
        .map((event) => event.text)
        .join(''),
    ).toBe('old')
    expect(
      output
        .filter((event) => event.stream === 'stderr')
        .map((event) => event.text)
        .join(''),
    ).toContain('problem\n')
    expect(
      output
        .filter((event) => event.stream === 'stderr')
        .map((event) => event.text)
        .join(''),
    ).toContain('scripts/main.py')
    expect(first.files.map((item) => item.path)).not.toContain('removed.txt')
    expect(first.files.find((item) => item.path === 'nested/raw.bin')?.content).toEqual(
      new Uint8Array([0, 255, 128]),
    )

    const nextOutput: string[] = []
    const second = await capsule.run(
      {
        entrypoint: 'scripts/main.py',
        files: [
          file('scripts/main.py', 'import helper\nprint(helper.value)'),
          file('scripts/helper.py', 'value = "new"'),
        ],
      },
      ({ text }) => nextOutput.push(text),
    )

    expect(second.error).toBeUndefined()
    expect(nextOutput.join('')).toBe('new\n')
    expect(second.files.map((item) => item.path).sort()).toEqual([
      'scripts/helper.py',
      'scripts/main.py',
    ])
    await capsule.dispose()
  }, 30_000)

  it.each([
    '../outside.py',
    '/outside.py',
    'a/../outside.py',
    'a\\outside.py',
    'a//outside.py',
    './outside.py',
    'bad\0.py',
  ])('rejects unsafe project path %s before loading Python', async (path) => {
    const load = vi.fn<typeof createClient>(createClient)
    const capsule = connectedCapsule(load)

    await expect(capsule.run({ entrypoint: path, files: [file(path, '')] })).rejects.toThrow(
      'Invalid project path',
    )
    expect(load).not.toHaveBeenCalled()
    await capsule.dispose()
  })

  it.each([
    {
      entrypoint: 'main.py',
      files: [file('main.py', ''), file('main.py', '')],
      error: 'Invalid project path',
    },
    {
      entrypoint: 'a/main.py',
      files: [file('a', ''), file('a/main.py', '')],
      error: 'File conflicts with directory',
    },
    { entrypoint: 'missing.py', files: [], error: 'Select a runnable Python file' },
    {
      entrypoint: 'input.txt',
      files: [file('input.txt', '')],
      error: 'Select a runnable Python file',
    },
  ])('rejects invalid project $entrypoint', async ({ entrypoint, files, error }) => {
    const capsule = connectedCapsule(createClient)
    await expect(capsule.run({ entrypoint, files })).rejects.toThrow(error)
    await capsule.dispose()
  })
})

describe('Capsule lifecycle', () => {
  it('streams before completion, rejects overlapping runs, and kills a running process without reloading Python', async () => {
    const load = vi.fn<typeof createClient>(createClient)
    const capsule = connectedCapsule(load)
    let ready!: () => void
    const started = new Promise<void>((resolve) => {
      ready = resolve
    })
    let seen = ''
    const pending = capsule.run(
      {
        entrypoint: 'main.py',
        files: [
          file('main.py', 'import time\nprint("ready", flush=True)\nwhile True: time.sleep(0.01)'),
        ],
      },
      ({ text }) => {
        seen += text
        if (seen.includes('ready')) ready()
      },
    )
    await started

    await expect(capsule.run({ entrypoint: 'main.py', files: [] })).rejects.toThrow(
      'already running',
    )
    await capsule.stop()
    await expect(pending).rejects.toThrow('Execution stopped')
    const result = await capsule.run({
      entrypoint: 'main.py',
      files: [file('main.py', 'print("again")')],
    })

    expect(result.error).toBeUndefined()
    expect(result.initializationMs).toBe(0)
    expect(load).toHaveBeenCalledOnce()
    await capsule.dispose()
    await expect(capsule.initialize()).rejects.toThrow('session closed')
  }, 30_000)

  it('releases failed startup resources and allows a retry', async () => {
    const client = await createClient()
    const close = vi.spyOn(client, 'close')
    vi.spyOn(client.packages, 'load').mockRejectedValueOnce(new Error('Download failed'))
    const create = vi.fn<typeof createClient>(createClient).mockResolvedValueOnce(client)
    const capsule = connectedCapsule(create)

    await expect(capsule.initialize()).rejects.toThrow('Download failed')
    expect(close).toHaveBeenCalledOnce()
    await expect(capsule.initialize()).resolves.toBeGreaterThan(0)
    await capsule.dispose()
  }, 30_000)
})

it.each([
  {
    environmentId: 'javascript',
    entrypoint: 'main.cjs',
    stuck: 'console.log("ready"); while (true) {}',
    fresh: 'console.log("fresh")',
  },
  {
    environmentId: 'python',
    entrypoint: 'main.py',
    stuck: 'print("ready", flush=True)\nwhile True: pass',
    fresh: 'print("fresh")',
  },
  {
    environmentId: 'php',
    entrypoint: 'main.php',
    stuck: '<?php echo "ready"; while (true) {}',
    fresh: '<?php echo "fresh\\n";',
  },
])(
  'force-stops CPU-bound $environmentId in its worker and starts a fresh session',
  async ({ environmentId, entrypoint, stuck, fresh }) => {
    const directory = await mkdtemp(join(tmpdir(), 'escode-wasmer-test-'))
    const workers: NodeWorker[] = []
    try {
      await build({
        configFile: false,
        logLevel: 'silent',
        build: {
          outDir: directory,
          lib: {
            entry: 'capsule/worker-handler.ts',
            formats: ['es'],
            fileName: () => 'runtime.mjs',
          },
        },
      })
      const runtimeUrl = pathToFileURL(join(directory, 'runtime.mjs')).href
      const sdkUrl = import.meta.resolve('@wasmer/sdk/node')
      const cache = process.env.ESCODE_WASMER_CACHE ?? 'node_modules/.cache/wasmer'
      const capsule = new Capsule(environmentId, () => {
        const node = new NodeWorker(
          `
        const { parentPort } = require('node:worker_threads');
        (async () => {
          const { Wasmer } = await import(${JSON.stringify(sdkUrl)});
          const { createRequestHandler } = await import(${JSON.stringify(runtimeUrl)});
          const handleRequest = createRequestHandler(() => Promise.resolve(new Wasmer({ parallelism: 2, cache: { directory: ${JSON.stringify(cache)} } })), undefined, { network: () => ({ mode: 'disabled' }), http: async () => { throw new Error('No preview in this test'); } });
          parentPort.on('message', request => { void handleRequest(request, data => parentPort.postMessage(data)); });
        })().catch(error => { throw error; });
      `,
          { eval: true },
        )
        workers.push(node)
        const adapter: CapsuleWorker = {
          postMessage: (message: CapsuleRequest) => node.postMessage(message),
          terminate: () => {
            void node.terminate()
          },
          onmessage: null,
          onerror: null,
          onmessageerror: null,
        }
        node.on('message', (data) =>
          adapter.onmessage?.call(adapter as Worker, { data } as MessageEvent<CapsuleResponse>),
        )
        node.on('error', (error) =>
          adapter.onerror?.call(adapter as Worker, { message: error.message } as ErrorEvent),
        )
        return adapter
      })
      let ready!: () => void
      const started = new Promise<void>((resolve) => {
        ready = resolve
      })
      const pending = capsule.run(
        {
          entrypoint,
          files: [file(entrypoint, stuck)],
        },
        () => ready(),
      )
      await Promise.race([
        started,
        pending.then(() => {
          throw new Error('Program exited before ready')
        }),
      ])
      capsule.stop()
      await expect(pending).rejects.toThrow('Execution stopped')

      const output: string[] = []
      const result = await capsule.run({ entrypoint, files: [file(entrypoint, fresh)] }, (event) =>
        output.push(event.text),
      )
      expect(result.error).toBeUndefined()
      expect(output.join('')).toBe('fresh\n')
      expect(workers).toHaveLength(2)
      capsule.dispose()
    } finally {
      await Promise.all(workers.map((worker) => worker.terminate()))
      await rm(directory, { recursive: true, force: true })
    }
  },
  30_000,
)

it('rejects worker failures and creates a new worker for retry', async () => {
  const first: CapsuleWorker = {
    postMessage: vi.fn<() => void>(),
    terminate: vi.fn<() => void>(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  const second: CapsuleWorker = {
    postMessage: vi.fn<() => void>(),
    terminate: vi.fn<() => void>(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  const create = vi.fn<() => CapsuleWorker>().mockReturnValueOnce(first).mockReturnValueOnce(second)
  const capsule = new Capsule(defaultEnvironment.id, create)
  const failed = capsule.initialize()
  first.onerror?.call(first as Worker, {} as ErrorEvent)
  await expect(failed).rejects.toThrow('could not start')
  expect(first.terminate).toHaveBeenCalledOnce()

  const retry = capsule.initialize()
  second.onmessage?.call(
    second as Worker,
    { data: { id: 2, type: 'ready', initializationMs: 10 } } as MessageEvent<CapsuleResponse>,
  )
  await expect(retry).resolves.toBe(10)
  capsule.dispose()
  second.onmessage?.call(
    second as Worker,
    { data: { id: 3, type: 'closed' } } as MessageEvent<CapsuleResponse>,
  )
  expect(second.terminate).toHaveBeenCalledOnce()
})

it('warms Python without touching project files and reuses the prepared session', async () => {
  const client = await createClient()
  const sandbox = await client.sandboxes.create({
    packages: ['python/python@=3.13.20'],
    files: {
      'main.py': 'raise AssertionError("student code must not run")',
      'input.bin': new Uint8Array([0, 255, 128]),
    },
  })
  const createSandbox = vi.spyOn(client.sandboxes, 'create').mockResolvedValueOnce(sandbox)
  const load = client.packages.load.bind(client.packages)
  vi.spyOn(client.packages, 'load').mockImplementationOnce((source, options) => {
    options?.onProgress?.({
      phase: 'downloading',
      download: { downloadedBytes: 40, totalBytes: 100, percent: 40 },
      packages: [],
    })
    options?.onProgress?.({
      phase: 'downloading',
      download: { downloadedBytes: 50, totalBytes: null, percent: null },
      packages: [],
    })
    return load(source, options)
  })
  const messages: CapsuleResponse[] = []
  const capsule = connectedCapsule(async () => client, messages)
  const progress: import('../../capsule').CapsuleProgress[] = []
  try {
    await capsule.initialize((event) => progress.push(event))

    expect(progress).toContainEqual({
      phase: 'downloading',
      downloadedBytes: 40,
      totalBytes: 100,
      percent: 40,
    })
    expect(progress).toContainEqual({
      phase: 'downloading',
      downloadedBytes: 50,
      totalBytes: null,
      percent: null,
    })
    expect(progress[progress.length - 1]).toEqual({ phase: 'starting' })
    expect(messages.filter((message) => message.type === 'output')).toEqual([])
    expect(await sandbox.fs.readText('/workspace/main.py')).toBe(
      'raise AssertionError("student code must not run")',
    )
    expect(await sandbox.fs.readFile('/workspace/input.bin')).toEqual(new Uint8Array([0, 255, 128]))
    expect((await sandbox.fs.readDir('/workspace')).map((file) => file.name).sort()).toEqual([
      'input.bin',
      'main.py',
    ])
    await expect(capsule.initialize()).resolves.toBe(0)
    const result = await capsule.run({
      entrypoint: 'main.py',
      files: [file('main.py', 'print("prepared")')],
    })
    expect(result.error).toBeUndefined()
    expect(result.initializationMs).toBe(0)
    expect(createSandbox).toHaveBeenCalledOnce()
  } finally {
    capsule.dispose()
    await client.close()
  }
}, 30_000)

it('rejects a failed Python warm-up without forwarding its output and retries with a fresh session', async () => {
  const client = await createClient()
  const sandbox = await client.sandboxes.create({ packages: ['python/python@=3.13.20'] })
  vi.spyOn(client.sandboxes, 'create').mockResolvedValueOnce(sandbox)
  const command = sandbox.command.bind(sandbox)
  vi.spyOn(sandbox, 'command').mockImplementationOnce(() =>
    command('python', [
      '-c',
      'print("internal output"); raise RuntimeError("startup check failed")',
    ]),
  )
  const close = vi.spyOn(client, 'close')
  const messages: CapsuleResponse[] = []
  const capsule = connectedCapsule(
    vi.fn<typeof createClient>(createClient).mockResolvedValueOnce(client),
    messages,
  )
  try {
    await expect(capsule.initialize()).rejects.toThrow('The environment could not start')
    expect(messages.filter((message) => message.type === 'output')).toEqual([])
    expect(close).toHaveBeenCalledOnce()
    await expect(capsule.initialize()).resolves.toBeGreaterThan(0)
  } finally {
    capsule.dispose()
  }
}, 30_000)

it('rejects initialization races and ignores progress from a cancelled attempt', async () => {
  const postMessage = vi.fn<(message: CapsuleRequest) => void>()
  const worker: CapsuleWorker = {
    postMessage,
    terminate: vi.fn<() => void>(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  const capsule = new Capsule(defaultEnvironment.id, () => worker)
  const progress = vi.fn<(event: import('../../capsule').CapsuleProgress) => void>()
  const deliver = (data: CapsuleResponse) =>
    worker.onmessage?.call(worker as Worker, { data } as MessageEvent<CapsuleResponse>)
  const pending = capsule.initialize(progress)
  await expect(capsule.initialize()).rejects.toThrow('already running')
  await expect(capsule.run({ entrypoint: 'main.py', files: [] })).rejects.toThrow('already running')
  expect(postMessage).toHaveBeenCalledOnce()
  capsule.stop()
  deliver({ id: 1, type: 'progress', progress: { phase: 'starting' } })
  deliver({ id: 1, type: 'error', error: 'cancelled' })
  await expect(pending).rejects.toThrow('Execution stopped')
  const retry = capsule.initialize(progress)
  deliver({ id: 1, type: 'progress', progress: { phase: 'starting' } })
  deliver({ id: 1, type: 'ready', initializationMs: 100 })
  expect(progress).not.toHaveBeenCalled()
  deliver({ id: 4, type: 'progress', progress: { phase: 'preparing' } })
  deliver({ id: 4, type: 'ready', initializationMs: 50 })
  await expect(retry).resolves.toBe(50)
  expect(progress).toHaveBeenCalledExactlyOnceWith({ phase: 'preparing' })
  capsule.dispose()
  deliver({ id: 5, type: 'closed' })
})

it('answers multiple Python prompts with empty and Unicode lines and rejects stale input between runs', async () => {
  const capsule = connectedCapsule(createClient)
  const answers = ['Ana 🐍', '', 'sí']
  const writes: Promise<void>[] = []
  let send: import('../../capsule').CapsuleInput | null = null
  let stale!: import('../../capsule').CapsuleInput
  let output = ''
  let prompt = 0
  const answerPrompt = () => {
    if (send && prompt < answers.length && output.includes(`Question ${prompt}: `)) {
      const line = answers[prompt++]!
      writes.push(send(line))
    }
  }
  try {
    const result = await capsule.run(
      {
        entrypoint: 'main.py',
        files: [
          file(
            'main.py',
            `import sys
from pathlib import Path
answers = []
for i in range(3):
    answers.append(input(f"Question {i}: "))
    print(f"accepted {i}", file=sys.stderr)
Path("answers.txt").write_text("|".join(answers))
print(repr(answers))`,
          ),
        ],
      },
      (event) => {
        output += event.text
        answerPrompt()
      },
      (input) => {
        send = input
        if (input) stale = input
        answerPrompt()
      },
    )
    await Promise.all(writes)
    expect(result.error).toBeUndefined()
    expect(text(result.files, 'answers.txt')).toBe('Ana 🐍||sí')
    expect(output).toContain("['Ana 🐍', '', 'sí']")
    expect(output).toContain('accepted 2')
    expect(send).toBeNull()
    await expect(stale('late')).rejects.toThrow('no longer accepting')

    let nextSend!: import('../../capsule').CapsuleInput
    let ready!: () => void
    const started = new Promise<void>((resolve) => {
      ready = resolve
    })
    const next = capsule.run(
      { entrypoint: 'main.py', files: [file('main.py', 'print(input("Again: "))')] },
      () => ready(),
      (input) => {
        if (input) nextSend = input
      },
    )
    await started
    await expect(stale('wrong run')).rejects.toThrow('no longer accepting')
    await nextSend('fresh')
    expect((await next).error).toBeUndefined()
  } finally {
    capsule.dispose()
  }
}, 30_000)

it('stops and disposes Python while it waits for input, and reuses the stopped session safely', async () => {
  const load = vi.fn<typeof createClient>(createClient)
  const capsule = connectedCapsule(load)
  try {
    for (const action of ['stop', 'dispose'] as const) {
      let send!: import('../../capsule').CapsuleInput
      let ready!: () => void
      const started = new Promise<void>((resolve) => {
        ready = resolve
      })
      const run = capsule.run(
        { entrypoint: 'main.py', files: [file('main.py', 'input("Answer: ")')] },
        () => ready(),
        (input) => {
          if (input) send = input
        },
      )
      const rejected = run.catch((error: unknown) => error)
      await started
      capsule[action]()
      await expect(send('late')).rejects.toThrow('no longer accepting')
      expect(await rejected).toMatchObject({
        message: expect.stringContaining(
          action === 'stop' ? 'Execution stopped' : 'session closed',
        ),
      })
    }
    expect(load).toHaveBeenCalledOnce()
  } finally {
    capsule.dispose()
  }
}, 30_000)

it('settles pending input on exit or Stop and ignores obsolete acknowledgements', async () => {
  const posted: CapsuleRequest[] = []
  const worker: CapsuleWorker = {
    postMessage: (message: CapsuleRequest) => {
      posted.push(message)
    },
    terminate: vi.fn<() => void>(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  const capsule = new Capsule(defaultEnvironment.id, () => worker)
  const deliver = (data: CapsuleResponse) =>
    worker.onmessage?.call(worker as Worker, { data } as MessageEvent<CapsuleResponse>)
  let send!: import('../../capsule').CapsuleInput
  const first = capsule.run({ entrypoint: 'main.py', files: [] }, undefined, (input) => {
    if (input) send = input
  })
  deliver({ id: 1, type: 'input-ready', available: true })
  const answer = send('first')
  await expect(send('duplicate')).rejects.toThrow('previous answer')
  deliver({ id: 1, type: 'input-ready', available: false })
  await expect(send('closed')).rejects.toThrow('no longer accepting')
  deliver({ id: 1, type: 'result', result: { files: [], initializationMs: 0, executionMs: 0 } })
  await expect(answer).rejects.toThrow('finished')
  await first
  const next = capsule.run({ entrypoint: 'main.py', files: [] }, undefined, (input) => {
    if (input) send = input
  })
  deliver({ id: 2, type: 'input-ready', available: true })
  const secondAnswer = send('second')
  deliver({ id: 1, type: 'input-result', inputId: 1 })
  capsule.stop()
  await expect(secondAnswer).rejects.toThrow('Execution stopped')
  deliver({ id: 2, type: 'error', error: 'stopped' })
  await expect(next).rejects.toThrow('Execution stopped')
  expect(posted.filter((message) => message.type === 'input')).toEqual([
    { id: 1, type: 'input', inputId: 1, line: 'first' },
    { id: 2, type: 'input', inputId: 2, line: 'second' },
  ])
  capsule.dispose()
  deliver({ id: 3, type: 'closed' })
})
