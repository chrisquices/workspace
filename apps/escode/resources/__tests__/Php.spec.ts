// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { Wasmer } from '@wasmer/sdk/node'
import { Capsule, type CapsuleWorker, type ProjectFile } from '../../capsule'
import { createRequestHandler } from '../../capsule/worker-handler'
import { php } from '../../capsule/environments/php'
import { createProject } from '../../capsule/environment'
import type { CapsuleRequest, CapsuleResponse } from '../../capsule/types'

function file(path: string, content: string): ProjectFile {
  return { path, content: new TextEncoder().encode(content) }
}
function read(files: ProjectFile[], path: string) {
  const saved = files.find((file) => file.path === path)
  expect(saved).toBeDefined()
  return new TextDecoder().decode(saved!.content)
}
function connected() {
  const create = vi.fn<() => Promise<Wasmer>>(
    async () =>
      new Wasmer({
        parallelism: 2,
        cache: { directory: process.env.ESCODE_WASMER_CACHE ?? 'node_modules/.cache/wasmer' },
      }),
  )
  const handle = createRequestHandler(create)
  const worker: CapsuleWorker = {
    postMessage: (request: CapsuleRequest) => {
      void handle(structuredClone(request), (data) =>
        worker.onmessage?.call(worker as Worker, { data } as MessageEvent<CapsuleResponse>),
      )
    },
    terminate: () => {
      void handle({ id: -1, type: 'dispose' }, () => {})
    },
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  return { capsule: new Capsule(php.id, () => worker), create }
}

it('runs the PHP starter, reads a supplied file and creates a generated file through Capsule', async () => {
  const { capsule, create } = connected()
  const output: string[] = []
  try {
    const first = await capsule.run(
      { entrypoint: 'main.php', files: createProject(php) },
      (event) => output.push(event.text),
    )
    expect(first.error).toBeUndefined()
    expect(output.join('')).toBe('Hello from Escode!\n')
    expect(read(first.files, 'generated.txt')).toBe('HELLO FROM ESCODE!\n')
    const version = await capsule.run({
      entrypoint: 'main.php',
      files: [
        file('main.php', '<?php file_put_contents("version.txt", PHP_VERSION . " " . PHP_SAPI);'),
      ],
    })
    console.info('Wasmer PHP binary:', read(version.files, 'version.txt'))
    expect(read(version.files, 'version.txt')).toBe('8.3.21 cli')
    expect(version.initializationMs).toBe(0)
    expect(create).toHaveBeenCalledOnce()
  } finally {
    capsule.dispose()
  }
}, 60_000)

it('reloads edited includes, returns binary writes and deletions on PHP errors, and recovers for the next run', async () => {
  const { capsule } = connected()
  const output: string[] = []
  try {
    const first = await capsule.run(
      {
        entrypoint: 'scripts/main.php',
        files: [
          file(
            'scripts/main.php',
            `<?php
require __DIR__ . '/helper.php';
echo $value;
unlink('removed.txt');
mkdir('nested');
file_put_contents('nested/raw.bin', pack('C*', 0, 255, 128));
throw new RuntimeException('expected failure');`,
          ),
          file('scripts/helper.php', '<?php $value = "old";'),
          file('removed.txt', 'remove me'),
        ],
      },
      (event) => output.push(`${event.stream}:${event.text}`),
    )
    expect(first.error).toContain('RuntimeException: expected failure')
    expect(output.join('')).toContain('stdout:old')
    expect(output.join('')).toContain('stderr:')
    expect(first.files.map((file) => file.path)).not.toContain('removed.txt')
    expect(first.files.find((file) => file.path === 'nested/raw.bin')?.content).toEqual(
      new Uint8Array([0, 255, 128]),
    )
    const nextOutput: string[] = []
    const second = await capsule.run(
      {
        entrypoint: 'scripts/main.php',
        files: [
          file(
            'scripts/main.php',
            '<?php require __DIR__ . "/helper.php"; echo $value, " edited";',
          ),
          file('scripts/helper.php', '<?php $value = "new";'),
        ],
      },
      (event) => nextOutput.push(event.text),
    )
    expect(second.error).toBeUndefined()
    expect(nextOutput.join('')).toBe('new edited')
    expect(second.initializationMs).toBe(0)
    const syntax = await capsule.run({
      entrypoint: 'main.php',
      files: [file('main.php', '<?php $broken = ;')],
    })
    expect(syntax.error).toContain('Parse error')
  } finally {
    capsule.dispose()
  }
}, 30_000)

it('streams PHP prompts and accepts empty and Unicode lines through fgets(STDIN)', async () => {
  const { capsule } = connected()
  const answers = ['', 'Olá 🐘']
  const writes: Promise<void>[] = []
  let send: import('../../capsule').CapsuleInput | null = null
  let stale!: import('../../capsule').CapsuleInput
  let output = ''
  let index = 0
  function answer() {
    if (send && index < answers.length && output.includes(`Question ${index}: `))
      writes.push(send(answers[index++]!))
  }
  try {
    const result = await capsule.run(
      {
        entrypoint: 'main.php',
        files: [
          file(
            'main.php',
            `<?php
$answers = [];
for ($i = 0; $i < 2; $i++) {
    echo "Question $i: ";
    $answers[] = rtrim(fgets(STDIN), "\\r\\n");
    fwrite(STDERR, "accepted $i\\n");
}
file_put_contents('answers.txt', implode('|', $answers));
echo "done\\n";`,
          ),
        ],
      },
      (event) => {
        output += event.text
        answer()
      },
      (input) => {
        send = input
        if (input) stale = input
        answer()
      },
    )
    await Promise.all(writes)
    expect(result.error).toBeUndefined()
    expect(read(result.files, 'answers.txt')).toBe('|Olá 🐘')
    expect(output).toContain('accepted 1')
    expect(output).toContain('done\n')
    expect(send).toBeNull()
    await expect(stale('late')).rejects.toThrow('no longer accepting')
  } finally {
    capsule.dispose()
  }
}, 30_000)

it('stops PHP while waiting for input and can run again', async () => {
  const { capsule } = connected()
  let ready!: () => void
  const started = new Promise<void>((resolve) => {
    ready = resolve
  })
  let stale!: import('../../capsule').CapsuleInput
  try {
    const run = capsule.run(
      { entrypoint: 'main.php', files: [file('main.php', '<?php echo "Answer: "; fgets(STDIN);')] },
      () => ready(),
      (input) => {
        if (input) stale = input
      },
    )
    const rejected = run.catch((error: unknown) => error)
    await Promise.race([started, run])
    capsule.stop()
    expect(await rejected).toMatchObject({ message: expect.stringContaining('Execution stopped') })
    await expect(stale('late')).rejects.toThrow('no longer accepting')
    const next = await capsule.run({
      entrypoint: 'main.php',
      files: [file('main.php', '<?php echo "again";')],
    })
    expect(next.error).toBeUndefined()
  } finally {
    capsule.dispose()
  }
}, 30_000)
