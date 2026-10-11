import type { CapsulePreview, HttpRequest, HttpResponse, ProjectFile } from './types'
import { defaultEnvironment } from './environments'
import type {
  CapsuleInput,
  CapsuleOutput,
  CapsuleProgress,
  CapsuleRequest,
  CapsuleResponse,
  CapsuleRun,
  RunResult,
} from './types'

export type {
  CapsuleInput,
  CapsuleOutput,
  CapsuleProgress,
  ProjectFile,
  CapsuleRun,
  RunResult,
} from './types'

export type CapsuleWorker = Pick<
  Worker,
  'postMessage' | 'terminate' | 'onmessage' | 'onerror' | 'onmessageerror'
>
type Completion = Extract<CapsuleResponse, { type: 'ready' | 'result' }>

export class Capsule {
  private worker?: CapsuleWorker
  private createWorker: () => CapsuleWorker
  private nextId = 0
  private disposed = false
  private shutdownTimer?: ReturnType<typeof setTimeout>
  private stopping = false
  private nextInputId = 0
  private inputOpen = false
  private nextRequestId = 0
  private requests = new Map<
    number,
    {
      resolve: (response?: HttpResponse) => void
      reject: (error: Error) => void
      timer: ReturnType<typeof setTimeout>
    }
  >()
  private inputWrite?: { id: number; resolve: () => void; reject: (error: Error) => void }
  private pending?: {
    id: number
    resolve: (result: Completion) => void
    reject: (error: Error) => void
    output: (event: CapsuleOutput) => void
    progress: (event: CapsuleProgress) => void
    input: (send: CapsuleInput | null) => void
    preview: (event: CapsulePreview) => void
  }

  constructor(
    readonly environmentId = defaultEnvironment.id,
    createWorker = () =>
      new Worker(new URL('./runtime.worker.ts', import.meta.url), {
        type: 'module',
      }) as CapsuleWorker,
  ) {
    this.createWorker = createWorker
  }

  async initialize(progress: (event: CapsuleProgress) => void = () => {}): Promise<number> {
    const response = await this.request(
      { id: ++this.nextId, type: 'initialize', environmentId: this.environmentId },
      undefined,
      progress,
    )
    if (response.type !== 'ready') throw new Error('Unexpected program response.')
    return response.initializationMs
  }

  async run(
    project: CapsuleRun,
    output: (event: CapsuleOutput) => void = () => {},
    input: (send: CapsuleInput | null) => void = () => {},
    preview: (event: CapsulePreview) => void = () => {},
  ): Promise<RunResult> {
    const response = await this.request(
      { id: ++this.nextId, type: 'run', environmentId: this.environmentId, project },
      output,
      undefined,
      input,
      preview,
    )
    if (response.type !== 'result') throw new Error('Unexpected program response.')
    return response.result
  }

  execute(
    action: string,
    files: ProjectFile[],
    output?: (event: CapsuleOutput) => void,
    input?: (send: CapsuleInput | null) => void,
    preview?: (event: CapsulePreview) => void,
  ) {
    return this.run({ files, entrypoint: '', action }, output, input, preview)
  }

  async sync(files: ProjectFile[]): Promise<void> {
    await this.auxiliary({ type: 'sync', files })
  }

  async fetchPreview(port: number, request: HttpRequest): Promise<HttpResponse> {
    const response = await this.auxiliary({ type: 'http', port, request })
    if (!response) throw new Error('The preview returned an empty response.')
    return response
  }

  private auxiliary(
    message:
      | { type: 'sync'; files: ProjectFile[] }
      | { type: 'http'; port: number; request: HttpRequest },
  ): Promise<HttpResponse | undefined> {
    const pending = this.pending
    if (!pending || this.stopping || this.disposed)
      return Promise.reject(new Error('The program has stopped.'))
    return new Promise((resolve, reject) => {
      const requestId = ++this.nextRequestId
      const timer = setTimeout(() => {
        this.requests.delete(requestId)
        reject(new Error('The program did not respond. Try stopping and starting it again.'))
      }, 30_000)
      this.requests.set(requestId, { resolve, reject, timer })
      try {
        this.worker!.postMessage({ ...message, id: pending.id, requestId } satisfies CapsuleRequest)
      } catch (error) {
        clearTimeout(timer)
        this.requests.delete(requestId)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  stop() {
    if (!this.pending || this.stopping) return
    this.stopping = true
    const error = new Error('Execution stopped. Files from the interrupted run were not saved.')
    this.closeInput(error)
    this.shutdownTimer = setTimeout(() => this.reset(error), 250)
    try {
      this.worker?.postMessage({ id: this.pending.id, type: 'stop' } satisfies CapsuleRequest)
    } catch {
      this.reset(error)
    }
  }

  dispose() {
    this.disposed = true
    const error = new Error('Environment session closed.')
    this.closeInput(error)
    this.pending?.reject(error)
    this.pending = undefined
    clearTimeout(this.shutdownTimer)
    if (!this.worker) return
    this.shutdownTimer = setTimeout(() => this.reset(error), 250)
    try {
      this.worker.postMessage({ id: ++this.nextId, type: 'dispose' } satisfies CapsuleRequest)
    } catch {
      this.reset(error)
    }
  }

  private request(
    message: CapsuleRequest,
    output: (event: CapsuleOutput) => void = () => {},
    progress: (event: CapsuleProgress) => void = () => {},
    input: (send: CapsuleInput | null) => void = () => {},
    preview: (event: CapsulePreview) => void = () => {},
  ): Promise<Completion> {
    if (this.disposed) return Promise.reject(new Error('Environment session closed.'))
    if (this.pending) return Promise.reject(new Error('A program is already running.'))
    return new Promise((resolve, reject) => {
      this.pending = { id: message.id, resolve, reject, output, progress, input, preview }
      try {
        if (!this.worker) {
          this.worker = this.createWorker()
          this.worker.onmessage = ({ data }: MessageEvent<CapsuleResponse>) => {
            if (data.type === 'closed' || data.type === 'fatal') {
              this.reset(
                new Error(data.type === 'fatal' ? data.error : 'Environment session closed.'),
              )
              return
            }
            const pending = this.pending
            if (!pending || data.id !== pending.id) return
            if (data.type === 'preview') {
              if (!this.stopping) pending.preview(data.preview)
            } else if (data.type === 'reply') {
              const request = this.requests.get(data.requestId)
              if (!request) return
              clearTimeout(request.timer)
              this.requests.delete(data.requestId)
              if (data.error) request.reject(new Error(data.error))
              else request.resolve(data.response)
            } else if (data.type === 'input-ready') {
              if (this.stopping) return
              this.inputOpen = data.available
              pending.input(data.available ? (line) => this.writeInput(pending.id, line) : null)
            } else if (data.type === 'input-result') {
              if (this.inputWrite?.id !== data.inputId) return
              const write = this.inputWrite
              this.inputWrite = undefined
              if (data.error) write.reject(new Error(data.error))
              else write.resolve()
            } else if (data.type === 'progress') {
              if (!this.stopping) pending.progress(data.progress)
            } else if (data.type === 'output') {
              pending.output(data.output)
            } else {
              clearTimeout(this.shutdownTimer)
              const stopped = this.stopping
              this.stopping = false
              this.closeInput(new Error('The program has finished.'))
              this.pending = undefined
              if (stopped)
                pending.reject(
                  new Error('Execution stopped. Files from the interrupted run were not saved.'),
                )
              else if (data.type === 'error') pending.reject(new Error(data.error))
              else pending.resolve(data)
            }
          }
          this.worker.onerror = () =>
            this.reset(
              new Error(
                'The environment could not start or stopped unexpectedly. Try running again.',
              ),
            )
          this.worker.onmessageerror = () =>
            this.reset(new Error('Could not read the program response.'))
        }
        this.worker.postMessage(message)
      } catch (error) {
        this.reset(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  private writeInput(id: number, line: string): Promise<void> {
    if (this.disposed || this.stopping || this.pending?.id !== id || !this.inputOpen)
      return Promise.reject(new Error('This program is no longer accepting input.'))
    if (this.inputWrite)
      return Promise.reject(new Error('Please wait for your previous answer to be sent.'))
    return new Promise((resolve, reject) => {
      const inputId = ++this.nextInputId
      this.inputWrite = { id: inputId, resolve, reject }
      try {
        this.worker!.postMessage({ id, type: 'input', inputId, line } satisfies CapsuleRequest)
      } catch {
        this.inputWrite = undefined
        reject(new Error('Your answer could not be sent. Try again.'))
      }
    })
  }

  private closeInput(error: Error) {
    this.pending?.preview(null)
    for (const request of this.requests.values()) {
      clearTimeout(request.timer)
      request.reject(error)
    }
    this.requests.clear()
    this.inputOpen = false
    this.pending?.input(null)
    this.inputWrite?.reject(error)
    this.inputWrite = undefined
  }

  private reset(error: Error) {
    clearTimeout(this.shutdownTimer)
    this.stopping = false
    this.closeInput(error)
    if (this.worker) {
      this.worker.onmessage = null
      this.worker.onerror = null
      this.worker.onmessageerror = null
      this.worker.terminate()
      this.worker = undefined
    }
    this.pending?.reject(error)
    this.pending = undefined
  }
}
