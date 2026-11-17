export type GenerationStatus = "pending" | "queued" | "processing" | "succeeded" | "failed";

export interface GenerationEstimate {
    currency: string
    minPriceUsd: string
    minPriceUsdFormatted: string
    maxPriceUsd: string
    maxPriceUsdFormatted: string
}

export interface GenerationEstimateInput {
    prompt: string
    size: string
    quality: string
    referenceImageCount: number
}

export interface Generation {
    uuid: string
    providerGenerationId: string | null
    prompt: string
    size: string
    quality: "low" | "medium" | "high"
    status: GenerationStatus
    referenceImages: string[]
    estimatedCost: string
    actualCost: string | null
    providerCost: string | null
    inputTextTokens: number | null
    inputImageTokens: number | null
    outputTokens: number | null
    reasoningTokens: number | null
    imageUrl: string | null
    imageUrlExpiresAt: string | null
    imageExpired: boolean
    errorCode: string | null
    errorMessage: string | null
    createdAt: string | null
    createdAtFormatted: string
    completedAt: string | null
    startedAt: string | null
}

export interface GenerationFilters {
    search: string
    sortBy: "prompt" | "created_at"
    sortDirection: "asc" | "desc"
}
