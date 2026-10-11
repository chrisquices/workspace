import type { CapsuleEnvironment, EnvironmentCommand } from './environment'
import type {
  Wasmer,
  Sandbox,
  Package,
  Process,
  ReadableBytes,
  NetworkPolicy,
} from '@wasmer/sdk/browser'
import type { CapsuleOutput, CapsuleProgress, ProjectFile, CapsuleRun, RunResult } from './types'
import { validateFiles, validateProject } from './project'
import { browserNetwork, browserHttp } from './network'
import type { HttpRequest, HttpResponse, CapsulePreview } from './types'
import { createBrowserClient } from './wasmer'

export type { CapsuleOutput, ProjectFile, CapsuleRun, RunResult } from './types'

interface Operation {
  controller: AbortController
  process?: Process
  killing?: Promise<void>
  runId?: number
  inputOpen?: boolean
  writing?: boolean
  editable?: boolean
  sync?: Promise<void>
  stopPorts?: () => void
  ports?: Set<number>
  preview?: (event: CapsulePreview) => void
}

export class WasmerRuntime {
  private client?: Wasmer
  private sandbox?: Sandbox
  private packages = new Map<string, Package>()
  private active?: Operation
  private completion?: Promise<unknown>
  private disposed = false
  private createClient: () => Promise<Wasmer>

  constructor(
    private environment: CapsuleEnvironment,
    createClient = createBrowserClient,
    private services: {
      network: (environment: CapsuleEnvironment) => NetworkPolicy
      http: (sandbox: Sandbox, port: number, request: HttpRequest) => Promise<HttpResponse>
      watchPorts?: (
        sandbox: Sandbox,
        listener: (port: number) => void,
        closed: (port: number) => void,
      ) => () => void
    } = { network: browserNetwork, http: browserHttp },
  ) {
    this.createClient = createClient
  }

  initialize(progress: (event: CapsuleProgress) => void = () => {}): Promise<number> {
    return this.operate((operation) => this.ready(operation, progress))
  }

  run(
    project: CapsuleRun,
    output: (event: CapsuleOutput) => void = () => {},
    inputReady: (available: boolean) => void = () => {},
    runId = 0,
    preview: (event: CapsulePreview) => void = () => {},
  ): Promise<RunResult> {
    return this.operate(async (operation) => {
      operation.runId = runId
      const action = project.action ? this.environment.actions?.[project.action] : undefined
      if (project.action && !action) throw new Error('This project action is not available.')
      if (action) this.validateSourceFiles(project.files)
      else validateProject(project, this.environment)
      if (action?.needsNetwork && this.services.network(this.environment).mode === 'http')
        throw new Error(
          'Package downloads are not configured for this deployment. Contact your instructor.',
        )
      operation.editable = action?.editable
      operation.preview = preview
      const signal = operation.controller.signal
      const initializationMs = await this.ready(operation)
      const sandbox = this.sandbox!
      const started = performance.now()
      await this.syncFiles(project.files, signal)
      if (action?.preview) {
        operation.ports = new Set()
        const found = (port: number) => {
          if (signal.aborted) return
          operation.ports!.add(port)
          preview({ port })
        }
        const closed = (port: number) => {
          operation.ports!.delete(port)
          if (!operation.ports!.size) preview(null)
        }
        operation.stopPorts = this.services.watchPorts
          ? this.services.watchPorts(sandbox, found, closed)
          : sandbox.ports.onListen(found, { onClose: closed })
      }
      const process = await this.command(
        action?.command ??
          this.environment.run({
            entrypoint: `/workspace/${project.entrypoint}`,
            workspace: '/workspace',
          }),
      ).spawn({ stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' })
      operation.process = process
      if (signal.aborted) await this.stop()
      operation.inputOpen = !signal.aborted && process.stdin !== null
      inputReady(operation.inputOpen)
      let stderr = ''
      const results = await Promise.allSettled([
        process.wait().finally(() => {
          operation.inputOpen = false
          inputReady(false)
        }),
        this.drain(process.stdout, 'stdout', output, signal),
        this.drain(
          process.stderr,
          'stderr',
          (event) => {
            stderr = (stderr + event.text).slice(-100_000)
            output(event)
          },
          signal,
        ),
      ])
      signal.throwIfAborted()
      const failed = results.find((result) => result.status === 'rejected')
      if (failed?.status === 'rejected') throw failed.reason
      const result = results[0]
      if (result.status !== 'fulfilled') throw new Error('The program did not complete.')
      const error = result.value.ok
        ? undefined
        : stderr || `The program exited with status ${result.value.exitCode}.`
      if (error && !stderr) output({ stream: 'stderr', text: `${error}\n` })
      await operation.sync
      const files = await this.readFiles(sandbox, '/workspace')
      signal.throwIfAborted()
      return { files, error, initializationMs, executionMs: performance.now() - started }
    })
  }

  private isTransient(path: string) {
    return path.split('/').some((part) => this.environment.transientDirectories?.includes(part))
  }

  private validateSourceFiles(files: ProjectFile[]) {
    validateFiles(files)
    if (files.some((file) => this.isTransient(file.path)))
      throw new Error('Dependency and build directories are managed separately from project files.')
  }

  private async syncFiles(files: ProjectFile[], signal: AbortSignal) {
    this.validateSourceFiles(files)
    const sandbox = this.sandbox!
    const desired = new Map(files.map((file) => [file.path, file.content]))
    const existing = await this.readFiles(sandbox, '/workspace')
    for (const file of existing) {
      if (!desired.has(file.path)) await sandbox.fs.remove(`/workspace/${file.path}`)
      signal.throwIfAborted()
    }
    await this.pruneEmptyDirectories('/workspace', signal)
    const previous = new Map(existing.map((file) => [file.path, file.content]))
    for (const file of files) {
      signal.throwIfAborted()
      const old = previous.get(file.path)
      if (old?.length === file.content.length && old.every((byte, i) => byte === file.content[i]))
        continue
      const path = `/workspace/${file.path}`
      await sandbox.fs.mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true })
      await sandbox.fs.writeFile(path, file.content)
    }
  }

  private async pruneEmptyDirectories(path: string, signal: AbortSignal): Promise<void> {
    const sandbox = this.sandbox!
    for (const entry of await sandbox.fs.readDir(path)) {
      signal.throwIfAborted()
      const child = `${path}/${entry.name}`
      if (entry.kind !== 'directory' || this.isTransient(child.slice('/workspace/'.length)))
        continue
      await this.pruneEmptyDirectories(child, signal)
      if (!(await sandbox.fs.readDir(child)).length) await sandbox.fs.remove(child)
    }
  }

  sync(runId: number, files: ProjectFile[]): Promise<void> {
    const operation = this.active
    if (
      !operation ||
      operation.runId !== runId ||
      !operation.editable ||
      operation.controller.signal.aborted
    )
      return Promise.reject(new Error('This server is no longer accepting edits.'))
    const pending = (operation.sync ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        operation.controller.signal.throwIfAborted()
        await this.syncFiles(files, operation.controller.signal)
      })
    operation.sync = pending
    return pending
  }

  async http(runId: number, port: number, request: HttpRequest): Promise<HttpResponse> {
    const operation = this.active
    if (
      !operation ||
      operation.runId !== runId ||
      !operation.ports?.has(port) ||
      operation.controller.signal.aborted ||
      !this.sandbox
    )
      throw new Error('The preview server has stopped.')
    return this.services.http(this.sandbox, port, request)
  }

  async sendInput(runId: number, line: string): Promise<void> {
    const operation = this.active
    if (
      !operation ||
      operation.runId !== runId ||
      !operation.inputOpen ||
      operation.controller.signal.aborted ||
      !operation.process?.stdin
    ) {
      throw new Error('This program is no longer accepting input.')
    }
    if (operation.writing) throw new Error('Please wait for your previous answer to be sent.')
    if (line.includes('\n') || line.includes('\r')) throw new Error('Enter one line at a time.')
    operation.writing = true
    try {
      await operation.process.stdin.write(`${line}\n`)
    } catch {
      throw new Error('Your answer could not be sent. The program may have finished.')
    } finally {
      operation.writing = false
    }
  }

  async stop(): Promise<void> {
    const operation = this.active
    if (!operation) return
    operation.controller.abort(
      new Error('Execution stopped. Files from the interrupted run were not saved.'),
    )
    if (operation.process) {
      operation.killing ??= operation.process.kill()
      await operation.killing
    }
  }

  async dispose(): Promise<void> {
    this.disposed = true
    try {
      await this.stop()
      await this.completion?.catch(() => {})
    } finally {
      await this.release()
    }
  }

  private operate<T>(execute: (operation: Operation) => Promise<T>): Promise<T> {
    if (this.disposed) return Promise.reject(new Error('Environment session closed.'))
    if (this.active) return Promise.reject(new Error('A program is already running.'))
    const operation: Operation = { controller: new AbortController() }
    this.active = operation
    const completion = (async () => {
      try {
        return await execute(operation)
      } catch (error) {
        // A stopped process can reuse the session. Runtime failures require a fresh client.
        if (!operation.controller.signal.aborted) await this.release().catch(() => {})
        throw error
      } finally {
        operation.stopPorts?.()
        operation.preview?.(null)
        this.active = undefined
      }
    })()
    this.completion = completion
    return completion
  }

  private async ready(
    operation: Operation,
    progress: (event: CapsuleProgress) => void = () => {},
  ): Promise<number> {
    const signal = operation.controller.signal
    signal.throwIfAborted()
    if (this.sandbox) return 0
    const started = performance.now()
    try {
      progress({ phase: 'preparing' })
      this.client ??= await this.createClient()
      signal.throwIfAborted()
      for (const [key, source] of Object.entries(this.environment.packages)) {
        const loaded = await this.client.packages.load(source, {
          signal,
          onProgress: (event) => {
            if (signal.aborted) return
            if (event.phase === 'downloading') progress({ phase: 'downloading', ...event.download })
            else progress({ phase: 'preparing' })
          },
        })
        signal.throwIfAborted()
        this.packages.set(key, loaded)
      }
      signal.throwIfAborted()
      progress({ phase: 'starting' })
      this.sandbox = await this.client.sandboxes.create({
        packages: [...this.packages.values()],
        network: this.services.network(this.environment),
        signal,
      })
      signal.throwIfAborted()
      const check = await this.command(this.environment.warmup).spawn({
        stdin: 'closed',
        stdout: 'discard',
        stderr: 'capture',
        timeoutMs: 30_000,
      })
      operation.process = check
      if (signal.aborted) await this.stop()
      const result = await check.wait()
      signal.throwIfAborted()
      if (!result.ok) throw new Error('The environment could not start. Please try again.')
      operation.process = undefined
      return performance.now() - started
    } catch (error) {
      await this.release().catch(() => {})
      throw error
    }
  }

  private command(command: EnvironmentCommand) {
    const loaded = this.packages.get(command.package)
    if (!loaded || !this.sandbox) throw new Error('The environment is not ready. Try again.')
    return this.sandbox.command(loaded.command(command.command), [...command.args], {
      cwd: command.cwd,
      env: command.env,
    })
  }

  private async drain(
    stream: ReadableBytes | null,
    name: CapsuleOutput['stream'],
    output: (event: CapsuleOutput) => void,
    signal: AbortSignal,
  ) {
    if (!stream) return
    const decoder = new TextDecoder()
    for await (const bytes of stream) {
      const text = decoder.decode(bytes, { stream: true })
      if (text && !signal.aborted) output({ stream: name, text })
    }
    const text = decoder.decode()
    if (text && !signal.aborted) output({ stream: name, text })
  }

  private async readFiles(sandbox: Sandbox, path: string): Promise<ProjectFile[]> {
    const files: ProjectFile[] = []
    for (const entry of await sandbox.fs.readDir(path)) {
      const child = `${path}/${entry.name}`
      if (this.isTransient(child.slice('/workspace/'.length))) continue
      if (entry.kind === 'directory') files.push(...(await this.readFiles(sandbox, child)))
      else
        files.push({
          path: child.slice('/workspace/'.length),
          content: await sandbox.fs.readFile(child),
        })
    }
    return files
  }

  private async release() {
    const client = this.client
    const sandbox = this.sandbox
    this.client = undefined
    this.sandbox = undefined
    this.packages.clear()
    try {
      await sandbox?.close()
    } finally {
      await client?.close()
    }
  }
}

export async function handleRuntimeRequest(
  runtime: WasmerRuntime,
  request: import('./types').CapsuleRequest,
  send: (message: import('./types').CapsuleResponse) => void,
) {
  const { id } = request
  try {
    if (request.type === 'sync' || request.type === 'http') {
      try {
        const response =
          request.type === 'sync'
            ? await runtime.sync(id, request.files)
            : await runtime.http(id, request.port, request.request)
        send({ id, type: 'reply', requestId: request.requestId, ...(response ? { response } : {}) })
      } catch (error) {
        send({
          id,
          type: 'reply',
          requestId: request.requestId,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    } else if (request.type === 'input') {
      try {
        await runtime.sendInput(id, request.line)
        send({ id, type: 'input-result', inputId: request.inputId })
      } catch (error) {
        send({
          id,
          type: 'input-result',
          inputId: request.inputId,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    } else if (request.type === 'stop') await runtime.stop()
    else if (request.type === 'dispose') {
      await runtime.dispose()
      send({ id, type: 'closed' })
    } else if (request.type === 'initialize') {
      const initializationMs = await runtime.initialize((progress) =>
        send({ id, type: 'progress', progress }),
      )
      send({ id, type: 'ready', initializationMs })
    } else {
      const result = await runtime.run(
        request.project,
        (output) => send({ id, type: 'output', output }),
        (available) => send({ id, type: 'input-ready', available }),
        id,
        (preview) => send({ id, type: 'preview', preview }),
      )
      send({ id, type: 'result', result })
    }
  } catch (error) {
    send({
      id,
      type: request.type === 'stop' || request.type === 'dispose' ? 'fatal' : 'error',
      error: error instanceof Error ? error.message : String(error),
    })
  }
}
