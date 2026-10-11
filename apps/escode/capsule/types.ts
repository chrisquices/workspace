export interface ProjectFile {
  path: string
  content: Uint8Array
}

export interface CapsuleRun {
  files: ProjectFile[]
  entrypoint: string
  action?: string
}

export interface CapsuleOutput {
  stream: 'stdout' | 'stderr'
  text: string
}

export type CapsuleInput = (line: string) => Promise<void>

export type CapsuleProgress =
  | { phase: 'preparing' | 'starting' }
  | {
      phase: 'downloading'
      downloadedBytes: number
      totalBytes: number | null
      percent: number | null
    }

export interface RunResult {
  files: ProjectFile[]
  error?: string
  initializationMs: number
  executionMs: number
}

export type CapsuleRequest =
  | { id: number; type: 'initialize'; environmentId: string }
  | { id: number; type: 'run'; environmentId: string; project: CapsuleRun }
  | { id: number; type: 'stop' }
  | { id: number; type: 'dispose' }
  | { id: number; type: 'sync'; requestId: number; files: ProjectFile[] }
  | { id: number; type: 'http'; requestId: number; port: number; request: HttpRequest }
  | { id: number; type: 'input'; inputId: number; line: string }

export type CapsuleResponse =
  | { id: number; type: 'ready'; initializationMs: number }
  | { id: number; type: 'progress'; progress: CapsuleProgress }
  | { id: number; type: 'output'; output: CapsuleOutput }
  | { id: number; type: 'result'; result: RunResult }
  | { id: number; type: 'error'; error: string }
  | { id: number; type: 'fatal'; error: string }
  | { id: number; type: 'closed' }
  | { id: number; type: 'preview'; preview: CapsulePreview }
  | { id: number; type: 'reply'; requestId: number; response?: HttpResponse; error?: string }
  | { id: number; type: 'input-ready'; available: boolean }
  | { id: number; type: 'input-result'; inputId: number; error?: string }

export interface HttpRequest {
  method: string
  path: string
  headers: [string, string][]
  body: Uint8Array
}
export interface HttpResponse {
  status: number
  statusText: string
  headers: [string, string][]
  body: Uint8Array
}
export type CapsulePreview = { port: number } | { error: string } | null
