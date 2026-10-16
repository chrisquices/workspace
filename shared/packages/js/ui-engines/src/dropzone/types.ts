export interface DropzoneFile {
    file: File
    thumbnail: string | null
    videoPreview: string | null
}

export interface DropzoneState {
    files: DropzoneFile[]
    count: number
    totalSize: number
    draggingOver: boolean
    disabled: boolean
}

export interface DropzoneError<TId extends string = string> {
    id: TId
    message: string
    metadata: {
        files: File[]
    } | null
}

export interface DropzoneAddResult {
    accepted: File[]
    errors: DropzoneError[]
}

export interface DropzoneConfig {
    onChange?: (state: DropzoneState) => void
    onError?: (error: DropzoneError) => void
    accept?: string[]
    exclude?: string[]
    minSize?: number
    maxSize?: number
    maxFiles?: number
    maxTotalSize?: number
    multiple?: boolean
    openOnClick?: boolean
    disabled?: boolean
    dedupe?: boolean
    videoPreview?: boolean
    generateImageThumbnail?: boolean
    generateVideoThumbnail?: boolean
    generateAudioThumbnail?: boolean
}

export interface DropzoneOptions {
    element: HTMLElement
    config: DropzoneConfig
}

export interface DropzoneEngine {
    getState(): DropzoneState
    subscribe(listener: (state: DropzoneState) => void): () => void
    addFiles(files: File | FileList | File[]): DropzoneAddResult
    removeFile(file: File): boolean
    clearFiles(): void
    replaceFile(oldFile: File, newFile: File): boolean
    getFileSize(file: File): {size: number; sizeFormatted: string}
    openFilePicker(): void
    createThumbnail(file: File): Promise<string | null>
    createVideoPreview(file: File): string | null
    setDisabled(value: boolean): void
    destroy(): void
}
