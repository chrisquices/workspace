export interface ViewerFile {
    uid: string
    name: string
    type?: "image" | "video" | "audio" | "file"
    thumbnailUrl?: string | null
    metadata?: Record<string, string | number>
    tags?: readonly string[]
}

export interface ViewerFileSlot {
    file: ViewerFile
    index: number
}
