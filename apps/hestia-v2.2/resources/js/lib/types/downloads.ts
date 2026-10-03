export type Download = {
    uid: string;
    source: string;
    url: string;
    title: string | null;
    filename: string | null;
    downloadedItems: number;
    totalItems: number;
    status: 'queued' | 'downloading' | 'completed' | 'failed' | 'cancelled';
    thumbUrl: string | null;
    downloadUrl: string | null;
    createdAt: string;
};
