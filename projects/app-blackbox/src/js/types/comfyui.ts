export interface Frame {
    id: string
    file: File
    step: number
    preview: string
}

export interface TimelineGrab {
    pointer: number
    x: number
    id: string
    index: number
    steps: number[]
}

export interface Reference {
    name: string
    tick: number
    thumbnail: string
}

export interface HistoryRun {
    id: string
    prompt: string
    created: number
    duration: number
    quality: number
    thumbnail?: string
    references?: Reference[]
    status: string
    clips: { submitting?: boolean }[]
    error?: string
    expiresAt?: number
}

export interface GenerationRequest {
    id?: string
}
