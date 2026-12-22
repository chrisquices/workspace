import type { Component } from "vue";

export interface UploadFile {
    id: string
    name: string
    size: number
    sizeFormatted: string
    thumbnailUrl?: string
    icon: Component
    state: "queued" | "uploading" | "completed" | "failed"
    progress?: number
    error?: string
}
