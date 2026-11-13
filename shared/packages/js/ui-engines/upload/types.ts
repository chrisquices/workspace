export interface UploadProgressInput {
    loaded: number
    total?: number
}

export interface UploadProgress {
    readonly loaded: number
    readonly total: number | null
    readonly ratio: number | null
}

export interface UploadContext {
    readonly id: string
    readonly attempt: number
    readonly signal: AbortSignal
    readonly reportProgress: (progress: UploadProgressInput) => void
}

/** Resolve after server acceptance; honor cancellation and settle after aborting. */
export type UploadTransport<TResult = unknown> = (file: File, context: UploadContext) => Promise<TResult>;

export interface UploadErrorMetadata {
    readonly itemId?: string
    readonly attempt?: number
    readonly cause: unknown
}

export interface UploadError {
    readonly id: string
    readonly message: string
    readonly metadata: UploadErrorMetadata | null
}

interface UploadItemFields {
    readonly id: string
    readonly file: File
    readonly attempt: number
    readonly progress: UploadProgress
}

export type UploadItem<TResult = unknown> = UploadItemFields & (
    | { readonly status: "queued" | "uploading" | "cancelled" }
    | { readonly status: "succeeded", readonly result: TResult }
    | { readonly status: "failed", readonly error: UploadError }
);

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
    events?: UploadEvents<TResult>
}

export interface UploadReactiveConfig<TResult = unknown> {
    get queue(): UploadQueueConfig
    set queue(value: Partial<UploadQueueConfig>)
    get events(): UploadEvents<TResult>
    set events(value: UploadEvents<TResult>)
}

export interface UploadConfigSnapshot {
    readonly queue: Readonly<UploadQueueConfig>
}

export interface UploadState<TResult = unknown> {
    readonly config: UploadConfigSnapshot
    readonly items: readonly UploadItem<TResult>[]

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
    addFiles(files: File | FileList | readonly File[]): string[]
    start(): void
    cancel(id: string): boolean
    retry(id: string): boolean
    remove(id: string): boolean
    clear(): void
    destroy(): void
}

export interface UploadConfigFields<TResult = unknown> extends UploadQueueConfig, UploadEvents<TResult> {}
