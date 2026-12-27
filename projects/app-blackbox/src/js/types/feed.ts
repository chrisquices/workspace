import type { feedSites } from "@services/feed-service";

export interface FeedAccount {
    id: string
    site: keyof typeof feedSites
    domain: string
    username: string
    url: string
    status: string
}

export interface FeedItem {
    id: string
    site: keyof typeof feedSites
    creator: string
    posted_at?: string
    thumbnail: Blob
    preview: string
    url: string
}

export interface FeedStatus {
    running?: boolean
    status?: string
    nextRunAt?: number
}
