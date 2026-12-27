export interface StoredFile {
    id: string
    file: File
    createdAt: number
}

export interface LibraryFile extends StoredFile {
    url: string
    previewUrl?: string
    previewFailed: boolean
}
