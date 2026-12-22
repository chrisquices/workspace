export interface UploadProgressInput {
    loaded: number
    total?: number
}

export interface UploadProgress {
    readonly loaded: number
    readonly total: number | null
    readonly ratio: number | null
    readonly elapsedSeconds: number
    readonly elapsedMinutes: number
    readonly elapsedHours: number
    readonly elapsedFormatted: string
    readonly remainingSeconds: number | null
    readonly remainingMinutes: number | null
    readonly remainingHours: number | null
    readonly remainingFormatted: string | null
    readonly bytesPerSecond: number | null
    readonly speedFormatted: string | null
}

export interface UploadFileEntry {
    readonly kind: "file"
    readonly path: string
    readonly file: File
}

export interface UploadDirectoryEntry {
    readonly kind: "directory"
    readonly path: string
}

export type UploadEntry = UploadFileEntry | UploadDirectoryEntry;

export type UploadInput = File | UploadEntry;

export type UploadHandle = FileSystemFileHandle | FileSystemDirectoryHandle;

export interface UploadParent<TResult = unknown> {
    readonly id: string
    readonly path: string
    readonly result: TResult
}

export interface UploadContext<TResult = unknown> {
    readonly id: string
    readonly attempt: number
    readonly parent: UploadParent<TResult> | null
    readonly signal: AbortSignal
    readonly reportProgress: (progress: UploadProgressInput) => void
}

/** Resolve after server acceptance; honor cancellation and settle after aborting. */
export type UploadTransport<TResult = unknown> = (entry: UploadEntry, context: UploadContext<TResult>) => Promise<TResult>;

export interface UploadErrorMetadata {
    readonly itemId?: string
    readonly attempt?: number
    readonly path?: string
    readonly entry?: UploadEntry
    readonly cause: unknown
}

export interface UploadError {
    readonly id: string
    readonly message: string
    readonly metadata: UploadErrorMetadata | null
}

interface UploadItemFields {
    readonly id: string
    readonly entry: UploadEntry
    readonly parentId: string | null
    readonly attempt: number
    readonly progress: UploadProgress
    readonly statusFormatted: string
}

export type UploadItem<TResult = unknown> = UploadItemFields & (
    | { readonly status: "queued" | "uploading" | "cancelled" }
    | { readonly status: "blocked", readonly blockedBy: string }
    | { readonly status: "succeeded", readonly result: TResult }
    | { readonly status: "failed", readonly error: UploadError }
);

export interface UploadRejection {
    readonly path: string
    readonly entry: UploadEntry | null
    readonly error: UploadError
}

export interface UploadAddResult {

    /** IDs for accepted inputs, in input order. Implicit ancestors are available in state.items. */
    readonly accepted: readonly string[]
    readonly rejected: readonly UploadRejection[]
}

export interface UploadFileConfig {

    /** Filename extensions, exact MIME types, and MIME wildcards such as image/*. */
    accept?: readonly string[]
    exclude?: readonly string[]
    minSize?: number
    maxSize?: number
}

export interface UploadQueueConfig {
    enabled: boolean
    concurrency: number
}

export interface UploadEvents<TResult = unknown> {
    onChange?: (state: UploadState<TResult>) => void
    onError?: (error: UploadError) => void
}

export interface UploadConfig<TResult = unknown> {
    queue?: Partial<UploadQueueConfig>
    files?: UploadFileConfig
    events?: UploadEvents<TResult>
}

export interface UploadReactiveConfig<TResult = unknown> {
    get queue(): UploadQueueConfig
    set queue(value: Partial<UploadQueueConfig>)
    get files(): UploadFileConfig
    set files(value: UploadFileConfig)
    get events(): UploadEvents<TResult>
    set events(value: UploadEvents<TResult>)
}

export interface UploadConfigSnapshot {
    readonly queue: Readonly<UploadQueueConfig>
    readonly files: Readonly<UploadFileConfig>
}

export type UploadQueueStatus = "idle" | "processing" | "finishing" | "paused" | "needs-attention" | "completed";

export interface UploadState<TResult = unknown> {
    readonly config: UploadConfigSnapshot
    readonly items: readonly UploadItem<TResult>[]
    readonly status: UploadQueueStatus
    readonly statusFormatted: string
    readonly statusSummaryFormatted: string

    /** File-content totals and timing for the retained queue. */
    readonly progress: UploadProgress

    /** Unsettled transport calls, including cancelled or removed uploads. */
    readonly activeCount: number
    readonly destroyed: boolean
}

export interface UploadOptions<TResult = unknown> {
    transport: UploadTransport<TResult>
    config: UploadConfig<TResult>
}

export interface UploadEngine<TResult = unknown> {
    readonly config: UploadReactiveConfig<TResult>
    getState(): UploadState<TResult>
    subscribe(listener: (state: UploadState<TResult>) => void): () => void
    addFiles(files: File | FileList | readonly File[], destination: string): UploadAddResult
    addEntries(entries: UploadInput | readonly UploadInput[], destination: string): UploadAddResult
    addHandles(handles: UploadHandle | readonly UploadHandle[], destination: string): Promise<UploadAddResult>
    start(): void
    cancel(id: string): boolean
    retry(id: string): boolean
    remove(id: string): boolean
    clear(): void
    destroy(): void
}

export interface UploadConfigFields<TResult = unknown> extends UploadQueueConfig, UploadFileConfig, UploadEvents<TResult> {}
