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
    accept?: string[]
    exclude?: string[]
    minSize?: number
    maxSize?: number
    maxFiles?: number
    maxTotalSize?: number
    multipleEnabled?: boolean
    openOnClickEnabled?: boolean
    disabled?: boolean
    dedupeEnabled?: boolean
    videoPreviewEnabled?: boolean
    imageThumbnailsEnabled?: boolean
    videoThumbnailsEnabled?: boolean
    audioThumbnailsEnabled?: boolean
    onChange?: (state: DropzoneState) => void
    onError?: (error: DropzoneError) => void
    onFoldersAdded?: (paths: string[][]) => void
}

export interface DropzoneReactiveConfig extends Required<Omit<DropzoneConfig, 'accept' | 'exclude' | 'minSize' | 'maxSize' | 'maxFiles' | 'maxTotalSize' | 'onChange' | 'onError' | 'onFoldersAdded'>> {
    accept: DropzoneConfig['accept']
    exclude: DropzoneConfig['exclude']
    minSize: DropzoneConfig['minSize']
    maxSize: DropzoneConfig['maxSize']
    maxFiles: DropzoneConfig['maxFiles']
    maxTotalSize: DropzoneConfig['maxTotalSize']
    onChange: DropzoneConfig['onChange']
    onError: DropzoneConfig['onError']
    onFoldersAdded: DropzoneConfig['onFoldersAdded']
}

export interface DropzoneOptions {
    element: HTMLElement
    config: DropzoneConfig
}

export interface DropzoneEngine {
    readonly config: DropzoneReactiveConfig
    getState(): DropzoneState
    subscribe(listener: (state: DropzoneState) => void): () => void
    addFiles(files: File | FileList | File[]): DropzoneAddResult
    removeFile(file: File): boolean
    clearFiles(): void
    replaceFile(oldFile: File, newFile: File): boolean
    getFileSize(file: File): {size: number; sizeFormatted: string}
    getFolderPath(file: File): string[]
    openFilePicker(): void
    openFolderPicker(): void
    createThumbnail(file: File): Promise<string | null>
    createVideoPreview(file: File): string | null
    destroy(): void
}
