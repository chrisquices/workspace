export type Downloads = {
    uid: string;
    source: string;
    url: string;
    title: string | null;
    filename: string | null;
    downloadedItems: number;
    totalItems: number;
    status: 'failed' | 'queued' | 'caching' | 'downloading' | 'completed' | 'cancelled';
    thumbUrl: string | null;
    createdAt: string;
};
