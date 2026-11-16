// @vitest-environment node
import { expect, it } from 'vitest'
import { createProject } from '../../capsule/environment'
import { javascript } from '../../capsule/environments/javascript'
import { file, text, javascriptRuntime } from './javascript-runtime'

it('runs embedded JavaScript, installs declared packages over WISP and retains dependencies between runs', async () => {
  const runtime = await javascriptRuntime()
  const { capsule } = runtime
  try {
    const output: string[] = []
    await capsule.initialize()
    const first = await capsule.run(
      {
        entrypoint: 'main.cjs',
        files: [...createProject(javascript), file('folder/old.txt', 'old')],
      },
      (event) => output.push(event.text),
    )
    expect(first.error).toBeUndefined()
    expect(output.join('')).toBe('Hello from Escode!\n')
    expect(text(first.files, 'generated.txt')).toBe('HELLO FROM ESCODE!\n')
    const installed = await capsule.execute('install', first.files, (event) =>
      output.push(event.text),
    )
    expect(installed.error).toBeUndefined()
    expect(installed.files.some((file) => file.path.startsWith('node_modules/'))).toBe(false)
    expect(text(installed.files, 'pnpm-lock.yaml')).toContain('is-number')
    const script = file(
      'main.cjs',
      `const fs = require('node:fs'); console.log(require('is-number')(42)); fs.writeFileSync('version.txt', process.version); console.log(typeof document, typeof localStorage);`,
    )
    output.length = 0
    const imported = await capsule.run(
      {
        entrypoint: script.path,
        files: [...installed.files.filter((file) => file.path !== script.path), script],
      },
      (event) => output.push(event.text),
    )
    expect(imported.error).toBeUndefined()
    expect(output.join('')).toBe('true\nundefined undefined\n')
    expect(text(imported.files, 'version.txt')).toBe('v24.13.2')
    expect(imported.initializationMs).toBe(0)
    const error = await capsule.run({
      entrypoint: 'broken.mjs',
      files: [file('broken.mjs', 'const = ;')],
    })
    expect(error.error).toContain('SyntaxError')
    output.length = 0
    const edited = await capsule.run(
      {
        entrypoint: 'main.mjs',
        files: [
          file('main.mjs', 'import value from "./helper.mjs"; console.log(value);'),
          file('helper.mjs', 'export default "edited ñ 🐍";'),
          file('folder', 'replaced directory'),
        ],
      },
      (event) => output.push(event.text),
    )
    expect(edited.error).toBeUndefined()
    expect(output.join('')).toBe('edited ñ 🐍\n')
  } finally {
    await runtime.close()
  }
}, 180_000)

it('previews real guest HTTP, applies source edits while serving and closes access on stop', async () => {
  const runtime = await javascriptRuntime()
  const { capsule } = runtime
  try {
    let listening!: (port: number) => void
    const ready = new Promise<number>((resolve) => {
      listening = resolve
    })
    const files = createProject(javascript)
    const execution = capsule.execute('serve', files, undefined, undefined, (event) => {
      if (event && 'port' in event) listening(event.port)
    })
    const completion = execution.catch((error) => error as Error)
    const port = await Promise.race([
      ready,
      completion.then((result) => {
        throw result instanceof Error ? result : new Error(result.error ?? 'Server exited')
      }),
    ])
    const request = {
      method: 'GET',
      path: '/',
      headers: [] as [string, string][],
      body: new Uint8Array(),
    }
    const response = await capsule.fetchPreview(port, request)
    expect(response.status).toBe(200)
    expect(new TextDecoder().decode(response.body)).toContain('Hello from JavaScript')
    await capsule.sync([
      ...files.filter((file) => file.path !== 'index.html'),
      file('index.html', '<h1>Edited live ñ</h1>'),
    ])
    expect(new TextDecoder().decode((await capsule.fetchPreview(port, request)).body)).toBe(
      '<h1>Edited live ñ</h1>',
    )
    await expect(capsule.sync([file('../escape', '')])).rejects.toThrow('Invalid project path')
    await expect(capsule.fetchPreview(port + 1, request)).rejects.toThrow('stopped')
    capsule.stop()
    expect(await completion).toBeInstanceOf(Error)
    await expect(capsule.fetchPreview(port, request)).rejects.toThrow('stopped')
    const again = await capsule.run({
      entrypoint: 'main.cjs',
      files: [file('main.cjs', 'console.log("fresh")')],
    })
    expect(again.error).toBeUndefined()
    let restarted!: () => void
    const restartReady = new Promise<void>((resolve) => {
      restarted = resolve
    })
    let exposed!: () => void
    const restartExposed = new Promise<void>((resolve) => {
      exposed = resolve
    })
    let restartOutput = ''
    const restart = capsule.execute(
      'serve',
      files,
      (event) => {
        restartOutput += event.text
        if (restartOutput.includes('Server ready on port 3000')) restarted()
      },
      undefined,
      (event) => {
        if (event && 'port' in event) exposed()
      },
    )
    const restartCompletion = restart.catch((error) => error as Error)
    await Promise.race([
      Promise.all([restartReady, restartExposed]),
      restartCompletion.then((result) => {
        throw new Error(
          result instanceof Error ? result.message : (result.error ?? 'Server exited'),
        )
      }),
    ])
    expect(new TextDecoder().decode((await capsule.fetchPreview(port, request)).body)).toContain(
      'Hello from JavaScript',
    )
    capsule.stop()
    expect(await restartCompletion).toBeInstanceOf(Error)
  } finally {
    await runtime.close()
  }
}, 120_000)

it('streams prompts and accepts empty and Unicode JavaScript input', async () => {
  const runtime = await javascriptRuntime()
  try {
    let input!: (line: string) => Promise<void>
    let prompted!: () => void
    const ready = new Promise<void>((resolve) => {
      prompted = resolve
    })
    const output: string[] = []
    const execution = runtime.capsule.run(
      {
        entrypoint: 'main.cjs',
        files: [
          file(
            'main.cjs',
            `const readline = require('node:readline'); const lines = readline.createInterface({input:process.stdin}); console.log('Answer:'); (async () => { const answers=[]; for await (const line of lines) { answers.push(line); if(answers.length===2) break; } console.log(JSON.stringify(answers)); lines.close(); process.stdin.pause(); process.exit(0); })();`,
          ),
        ],
      },
      (event) => {
        output.push(event.text)
        if (output.join('').includes('Answer:')) prompted()
      },
      (send) => {
        if (send) input = send
      },
    )
    await Promise.race([
      ready,
      execution.then((result) => {
        throw new Error(result.error ?? 'Exited before prompt')
      }),
    ])
    await input('')
    await input('你好 ñ 🐍')
    expect((await execution).error).toBeUndefined()
    expect(output.join('')).toContain('["","你好 ñ 🐍"]')
  } finally {
    await runtime.close()
  }
}, 60_000)
